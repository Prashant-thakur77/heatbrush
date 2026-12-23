import { createHash } from "node:crypto";
import { basename } from "node:path";
import { checkFile } from "../core/safety";

/** Where the U1's file service listens: lava/moonraker.conf in Snapmaker/u1-moonraker */
export const PORT = 7125;

/** The address of the file service, from what someone reads off the printer's screen: 192.168.1.20, u1.local:7125 or a full http address. */
export function service(address: string): URL {
  const wrong = () => new Error(`“${address}” is not a printer address. Use the one on the U1's screen, for example 192.168.1.20.`);
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(address) ? address : `http://${address}`); } catch { throw wrong(); }
  if (!url.hostname || url.username || url.password || url.pathname !== "/" || url.search || url.hash || /^\w+:(?!\/\/)(?!\d)/.test(address)) throw wrong();
  // A full web address that names no port means the usual web port. A bare address means the file service.
  if (!/^https?:\/\//i.test(address) && !/:\d+\/?$/.test(address.replace(/\[.*\]/, ""))) url.port = String(PORT);
  return url;
}

export interface Parcel { name: string; text: string; /** The sliced file it came from, to check that none of its lines changed */ sliced?: string }
export interface Sent { path: string; bytes: number }

/** Name of the file on the printer: no folders, always .gcode. */
export const nameFor = (path: string): string => {
  const name = basename(path.replace(/\\/g, "/"));
  if (!/\.(gcode|gco|g)$/i.test(name)) throw new Error("Only finished .gcode files can be sent.");
  return name;
};

/**
 * Checks a finished file and puts it in the printer's file list. It never starts a print:
 * someone has to stand at the printer, with head 4 empty, and press the button.
 */
export async function send({ name, text, sliced }: Parcel, address: string, o: { replace?: boolean; key?: string; timeout?: number } = {}): Promise<Sent> {
  const report = checkFile(text, sliced);
  if (!report.safe) throw new Error(["Not safe to print, so nothing was sent:", ...report.findings.filter((f) => !f.ok).map((f) => `  ${f.rule}: ${f.detail}`)].join("\n"));

  const base = service(address), headers: Record<string, string> = o.key ? { "X-Api-Key": o.key } : {};
  const ask = async (path: string, init: RequestInit = {}, ms = o.timeout ?? 10_000) => {
    let r: Response, body: unknown;
    try { r = await fetch(new URL(path, base), { ...init, headers, redirect: "error", signal: AbortSignal.timeout(ms) }); body = await r.json().catch(() => undefined); }
    catch (e) { throw new Error((e as Error).name === "TimeoutError" ? `The printer at ${base.host} did not answer in time.` : `No answer from ${base.host}. Is the printer on, and on the same network as this computer?`); }
    if (r.status === 401) throw new Error("The printer wants a key. Put it in the HEATBRUSH_KEY environment variable.");
    const said = (body as { error?: { message?: string } } | undefined)?.error?.message;
    if (!r.ok) throw new Error(r.status === 403 ? "The printer has this file open. Wait until it is done, or rename the file." : `The printer answered ${r.status}${said ? `: ${said}` : ""}.`);
    return (body as { result?: unknown } | undefined)?.result ?? body;
  };

  const info = (await ask("/server/info")) as { moonraker_version?: string } | undefined;
  if (!info?.moonraker_version) throw new Error(`Something answers at ${base.host}, but it is not a printer's file service.`);
  if (!o.replace) {
    const files = (await ask("/server/files/list?root=gcodes")) as { path?: string }[];
    if (Array.isArray(files) && files.some((f) => f.path === name)) throw new Error(`The printer already has a file called ${name}. Rename yours, or add --replace.`);
  }

  const bytes = new TextEncoder().encode(text), form = new FormData();
  form.set("root", "gcodes");
  form.set("print", "false");
  form.set("checksum", createHash("sha256").update(bytes).digest("hex"));
  form.set("file", new Blob([bytes]), name);
  const got = (await ask("/server/files/upload", { method: "POST", body: form }, 120_000)) as { item?: { path?: string }; print_started?: boolean; print_queued?: boolean } | undefined;
  if (got?.print_started || got?.print_queued) throw new Error("The printer says it is starting this file by itself. HeatBrush did not ask for that. Stop it on the screen.");
  if (!got?.item?.path) throw new Error("The printer did not confirm the file. Look for it on the screen before you print.");
  return { path: got.item.path, bytes: bytes.length };
}
