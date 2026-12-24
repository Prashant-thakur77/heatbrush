import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { broken } from "../src/core/broken";
import { nameFor, send, service } from "../src/cli/send";
import { fixture } from "./util";

const good = readFileSync(new URL("../samples/ready/shine-snowflake.gcode", import.meta.url), "utf8");
const parcel = { name: "snowflake.gcode", text: good };

const HEAD_4 = "GET /printer/objects/query?filament_motion_sensor%20e3_filament";
/** Answers like the printer's file service, and keeps what it was sent. */
interface Fake { address: string; asked: string[]; files: Map<string, string>; fields: Map<string, string>; keys: (string | undefined)[] }
let server: Server | undefined;
afterEach(() => { server?.closeAllConnections(); server?.close(); server = undefined; });
const bodyOf = async (r: IncomingMessage) => { const all: Buffer[] = []; for await (const c of r) all.push(c as Buffer); return Buffer.concat(all); };
async function printer(o: { have?: string[]; upload?: { status: number; body: unknown }; info?: unknown; silent?: boolean; key?: string; loaded?: boolean } = {}): Promise<Fake> {
  const f: Fake = { address: "", asked: [], files: new Map(), fields: new Map(), keys: [] };
  server = createServer(async (q, a) => {
    f.asked.push(`${q.method} ${q.url}`); f.keys.push(q.headers["x-api-key"] as string | undefined);
    const say = (status: number, body: unknown) => { a.writeHead(status, { "content-type": "application/json" }); a.end(JSON.stringify(body)); };
    const body = await bodyOf(q);
    if (o.silent) return;
    if (o.key && q.headers["x-api-key"] !== o.key) return say(401, { error: { code: 401, message: "Unauthorized" } });
    if (q.url === "/server/info") return say(200, o.info ?? { result: { moonraker_version: "v0.9.3", klippy_state: "ready" } });
    if (q.url === HEAD_4.slice(4) && o.loaded !== undefined) return say(200, { result: { eventtime: 1, status: { "filament_motion_sensor e3_filament": { filament_detected: o.loaded, enabled: true } } } });
    if (q.url === "/server/files/list?root=gcodes") return say(200, { result: (o.have ?? []).map((path) => ({ path, size: 1, modified: 1 })) });
    if (q.method === "POST" && q.url === "/server/files/upload") {
      const form = await new Response(new Uint8Array(body), { headers: { "content-type": q.headers["content-type"]! } }).formData();
      for (const [k, v] of form) if (typeof v === "string") f.fields.set(k, v); else f.files.set(v.name, await v.text());
      return say(o.upload?.status ?? 201, o.upload?.body ?? { item: { path: [...f.files.keys()][0], root: "gcodes" }, print_started: false, print_queued: false, action: "create_file" });
    }
    say(404, { error: { code: 404, message: "Not Found" } });
  });
  await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
  f.address = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  return f;
}

describe("send", () => {
  it("copies a safe file to the printer, byte for byte, and never asks it to print", async () => {
    const p = await printer(), got = await send(parcel, p.address);
    expect(p.files.get("snowflake.gcode")).toBe(good);
    expect(got).toEqual({ path: "snowflake.gcode", bytes: Buffer.byteLength(good) });
    expect(p.fields.get("print")).toBe("false");
    expect(p.fields.get("root")).toBe("gcodes");
    expect(p.fields.get("checksum")).toBe(createHash("sha256").update(good).digest("hex"));
    expect(p.asked).toEqual(["GET /server/info", HEAD_4, "GET /server/files/list?root=gcodes", "POST /server/files/upload"]);
  });
  it("asks the printer if head 4 is empty, and sends nothing while it is loaded", async () => {
    const p = await printer({ loaded: true });
    await expect(send(parcel, p.address)).rejects.toThrow("filament in head 4");
    expect(p.files.size).toBe(0);
    server!.closeAllConnections(); server!.close();
    expect(await send(parcel, (await printer({ loaded: false })).address)).toMatchObject({ empty: true });
    // The rehearsal never heats head 4, so it may stay loaded.
    server!.closeAllConnections(); server!.close();
    expect((await send({ name: "rehearsal.gcode", text: readFileSync(new URL("../samples/rehearsal/rehearsal.gcode", import.meta.url), "utf8") }, (await printer({ loaded: true })).address)).path).toBe("rehearsal.gcode");
  });
  it.each(broken(good).map((b) => [b.name, b.text] as const))("sends nothing when the file is broken: %s", async (_, text) => {
    const p = await printer(), sliced = fixture("pla-plaque-70");
    await expect(send({ ...parcel, text, sliced }, p.address)).rejects.toThrow("nothing was sent");
    expect(p.asked).toEqual([]);
  });
  it("sends nothing when the file has no brush step", async () => {
    const p = await printer();
    await expect(send({ name: "a.gcode", text: fixture("plaque-70") }, p.address)).rejects.toThrow("no brush step");
    expect(p.asked).toEqual([]);
  });
  it("leaves a file with the same name alone, unless told to replace it", async () => {
    const p = await printer({ have: ["snowflake.gcode"] });
    await expect(send(parcel, p.address)).rejects.toThrow("already has a file");
    expect(p.files.size).toBe(0);
    await send(parcel, p.address, { replace: true });
    expect(p.files.size).toBe(1);
  });
  it("explains a file that is being printed", async () => {
    const p = await printer({ upload: { status: 403, body: { error: { code: 403, message: "File is loaded, upload not permitted" } } } });
    await expect(send(parcel, p.address)).rejects.toThrow("has this file open");
  });
  it("passes on the printer's own words for other errors", async () => {
    const p = await printer({ upload: { status: 500, body: { error: { code: 500, message: "Unable to save file" } } } });
    await expect(send(parcel, p.address)).rejects.toThrow("Unable to save file");
  });
  it("raises the alarm if the printer starts by itself", async () => {
    const p = await printer({ upload: { status: 201, body: { item: { path: "snowflake.gcode" }, print_started: true } } });
    await expect(send(parcel, p.address)).rejects.toThrow("Stop it on the screen");
  });
  it("wants a clear yes from the printer", async () => {
    const p = await printer({ upload: { status: 201, body: {} } });
    await expect(send(parcel, p.address)).rejects.toThrow("did not confirm");
  });
  it("does not send a file to something that is not a printer", async () => {
    const p = await printer({ info: { hello: "I am a router" } });
    await expect(send(parcel, p.address)).rejects.toThrow("not a printer's file service");
    expect(p.asked).toEqual(["GET /server/info"]);
  });
  it("uses a key when the printer asks for one", async () => {
    const p = await printer({ key: "secret" });
    await expect(send(parcel, p.address)).rejects.toThrow("HEATBRUSH_KEY");
    await send(parcel, p.address, { key: "secret" });
    expect(p.files.size).toBe(1);
  });
  it("gives up on a printer that is off or silent", async () => {
    const p = await printer({ silent: true });
    await expect(send(parcel, p.address, { timeout: 200 })).rejects.toThrow("did not answer in time");
    server!.closeAllConnections(); await new Promise((r) => server!.close(r));
    await expect(send(parcel, p.address)).rejects.toThrow("No answer from");
  });
});

describe("addresses and names", () => {
  it.each([["192.168.1.20", "http://192.168.1.20:7125/"], ["U1.local", "http://u1.local:7125/"], ["192.168.1.20:80", "http://192.168.1.20/"], ["http://192.168.1.20", "http://192.168.1.20/"], ["https://printer.lan:8443/", "https://printer.lan:8443/"], ["[fe80::1]", "http://[fe80::1]:7125/"]])("%s", (a, b) => expect(service(a).href).toBe(b));
  it.each(["", "ftp://192.168.1.20", "file:///etc", "http://user:pass@192.168.1.20", "192.168.1.20/files", "http://192.168.1.20/?a=1", "not a name"])("refuses “%s”", (a) => expect(() => service(a)).toThrow("not a printer address"));
  it("drops folders from the name and takes only finished files", () => {
    expect(nameFor("/tmp/a b/dog.gcode")).toBe("dog.gcode");
    expect(nameFor("C:\\prints\\dog.gcode")).toBe("dog.gcode");
    expect(() => nameFor("dog.gcode.3mf")).toThrow(".gcode");
    expect(() => nameFor("dog.jpg")).toThrow(".gcode");
  });
});
