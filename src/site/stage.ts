import { AmbientLight, CanvasTexture, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshLambertMaterial, MeshStandardMaterial, PCFShadowMap, PMREMGenerator, BoxGeometry, MeshBasicMaterial, SpotLight, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Raycaster, RepeatWrapping, Scene, ShadowMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, WebGLRenderer, type Object3D } from "three";
import { Field, Ridge, Room, type World } from "./room";
export type { World };

/** Everything is in millimetres. The plate is 70 × 70 × 3, its top face at height 0, x to the right, z towards you. */
export const PLATE = 70, THICK = 3;

export interface Pose { /** 0-1: how far the plate has slid out of the picture */ slip?: number;
  /** Middle of the plate on screen, 0-1 across and down */
  at: [number, number];
  /** Plate width on screen as a part of the smaller screen side */
  size: number;
  /** Degrees: lean back, turn */
  lean: number; turn: number;
  /** 0-1: heads parked in a row are in view */
  dock: number;
  /** 0-1: how much of the plate is printed */
  grown: number;
  /** Degrees the plate is turned over */
  flip: number;
  /** 0-1: the workbench round the plate */
  room: number;
  /** 0-1: the picture stands up as a landscape of rows */
  ridge: number;
  /** 0-1: rows drift across the background */
  field: number;
  /** What the camera looks at, mm from the middle of the plate: right, up, towards you */
  aim: [number, number, number];
}
export interface Head { /** Bed position from the plate's middle, mm */ x: number; y: number; /** Height over the wood */ up: number; /** 0-1 */ hot: number }

/** Four heads, four paints. The fourth is the hot one. */
const PAINT = ["#2f62f2", "#ffb52e", "#ff7fa0", "#f04e23"];
const DOCK = { y: 34, z: -62, gap: 27 };

export class Stage {
  readonly texture: CanvasTexture;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(24, 1, 10, 2000);
  private world = new Group();
  private plate = new Group();
  private heads: Group[] = [];
  /** One light for whichever nozzle is hot. A light per head would make the graphics card rebuild its programs each time a head comes or goes. */
  private fire = new PointLight("#ff7a2e", 0, 60, 1.7);
  private tips: { tip: MeshStandardMaterial; glow: Mesh }[] = [];
  private ray = new Raycaster();
  private w = 1; private h = 1;
  private pose?: Pose;
  private room?: Room;
  private field = new Field();
  private ridge?: Ridge;
  private ground: Mesh;
  private air = new AmbientLight("#fff", 1); private key = new DirectionalLight("#fff", 1); private lamp = new SpotLight("#ffc06a", 0, 420, 0.8, 1, 1.35);
  private flare = 1; private far = 100;
  private hot = { x: 0, y: 0, hot: 0 };

  constructor(private canvas: HTMLCanvasElement, readonly face: HTMLCanvasElement, light: boolean) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(light ? 1.6 : 2, devicePixelRatio || 1));
    this.renderer.debug.checkShaderErrors = false; // asking for errors makes the page wait for the graphics card
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.texture = new CanvasTexture(face);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;

    this.scene.add(this.air, this.world, this.field.mesh);
    this.scene.environmentIntensity = 0.55;
    const sun = this.key;
    sun.position.set(-70, 150, 60); sun.castShadow = true;
    sun.shadow.mapSize.set(light ? 768 : 1536, light ? 768 : 1536); sun.shadow.radius = 5; sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.4;
    Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 340 });
    this.lamp.position.set(-52, 86, -70); this.lamp.target.position.set(6, 0, 8);
    this.world.add(sun, sun.target, this.plate, this.lamp, this.lamp.target);

    // The plate: a rounded block with fine print layers on its sides, and a face that carries the picture.
    const s = new Shape(), R = 7, m = PLATE / 2;
    s.moveTo(-m + R, -m); s.lineTo(m - R, -m); s.absarc(m - R, -m + R, R, -Math.PI / 2, 0, false); s.lineTo(m, m - R); s.absarc(m - R, m - R, R, 0, Math.PI / 2, false); s.lineTo(-m + R, m); s.absarc(-m + R, m - R, R, Math.PI / 2, Math.PI, false); s.lineTo(-m, -m + R); s.absarc(-m + R, -m + R, R, Math.PI, Math.PI * 1.5, false);
    const side = document.createElement("canvas"); side.width = 4; side.height = 60;
    const g = side.getContext("2d")!; for (let i = 0; i < 15; i++) { g.fillStyle = "#c2a77d"; g.fillRect(0, i * 4, 4, 4); g.fillStyle = "#a68a60"; g.fillRect(0, i * 4 + 3, 4, 1); }
    const sideMap = new CanvasTexture(side); sideMap.colorSpace = SRGBColorSpace; sideMap.wrapS = sideMap.wrapT = RepeatWrapping; sideMap.repeat.set(1 / 4, 1 / THICK);
    const block = new Mesh(new ExtrudeGeometry(s, { depth: THICK - 0.02, bevelEnabled: false, curveSegments: 10 }), [new MeshStandardMaterial({ color: "#c2a77d", roughness: 0.8 }), new MeshStandardMaterial({ map: sideMap, roughness: 0.8 })]);
    block.rotation.x = -Math.PI / 2; block.position.y = -THICK; block.castShadow = block.receiveShadow = true;
    const top = new Mesh(new ShapeGeometry(s, 10), new MeshStandardMaterial({ map: this.texture, roughness: 0.78, envMapIntensity: 0.5 }));
    const uv = top.geometry.attributes.uv, pos = top.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / PLATE + 0.5, pos.getY(i) / PLATE + 0.5);
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    const ground = this.ground = new Mesh(new PlaneGeometry(900, 900), new ShadowMaterial({ color: "#0b1f3d", opacity: 0.26 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -THICK - 0.1; ground.receiveShadow = true;
    this.plate.add(block, top); this.world.add(ground, this.fire);

    this.resize();
  }

  /** The bench is built after the first picture is on screen. */
  async furnish(faces: HTMLCanvasElement[], pictures: HTMLImageElement[]): Promise<void> { const room = new Room(faces, pictures); room.group.position.y = -THICK - 1.3; await this.warm(room.group); this.room = room; this.world.add(room.group); if (this.pose) room.set(this.pose.room); }
  raise(shade: Float32Array, side: number, light: boolean): Ridge { const ridge = new Ridge(shade, side, PLATE, light); void this.warm(ridge.mesh).then(() => { this.ridge = ridge; this.world.add(ridge.mesh); if (this.pose) this.look(this.pose); }); return ridge; }
  /** Draws each kind of thing once, one at a time, while the still picture covers the scene. The first real frame then has nothing left to prepare. */
  async settle(pause: () => Promise<void>): Promise<void> {
    const kinds = new Map<string, Mesh[]>(), shown: Mesh[] = [], r = this.renderer; r.shadowMap.autoUpdate = false;
    this.scene.traverseVisible((o) => { if (!(o instanceof Mesh)) return; shown.push(o); const m = [o.material].flat()[0], k = `${m.type} ${!!m.map} ${o.receiveShadow}`; kinds.set(k, [...(kinds.get(k) ?? []), o]); });
    for (const o of shown) o.layers.set(9);
    r.initTexture(this.texture); await pause();
    for (const list of kinds.values()) for (let i = 0; i < list.length; i += 6) { const few = list.slice(i, i + 6); for (const o of few) o.layers.set(0); r.render(this.scene, this.camera); for (const o of few) o.layers.set(9); await pause(); }
    for (const o of shown) o.layers.set(0); r.shadowMap.autoUpdate = true; r.shadowMap.needsUpdate = true; r.render(this.scene, this.camera); await pause();
  }
  async build(pause: () => Promise<void>): Promise<void> { for (let i = 0; i < 4; i++) { const { head, parts } = makeHead(i); this.heads.push(head); this.tips.push(parts); this.world.add(head); await pause(); } }
  /** Soft boxes of light that metal and enamel reflect. */
  studio(): void { this.scene.environment = studio(this.renderer); }
  /** Builds the graphics programs in the background, so scrolling and tapping never wait for them. */
  async warm(what: Object3D = this.scene): Promise<void> { const off = [...this.heads, ...this.tips.map((t) => t.glow)].filter((o) => !o.visible); for (const o of off) o.visible = true; try { await this.renderer.compileAsync(what, this.camera, this.scene); } finally { for (const o of off) o.visible = false; } }
  get furnished(): boolean { return !!this.room; }

  /** For slow computers: first fewer pixels, then no shadows and no rows behind. */
  private eased = 0;
  ease(level: number): void {
    this.eased = level; this.renderer.setPixelRatio(level > 1 ? 0.8 : 1);
    if (level > 1) { this.renderer.shadowMap.enabled = false; this.scene.traverse((o) => { if (o instanceof Mesh) for (const m of [o.material].flat()) m.needsUpdate = true; }); }
    this.resize();
  }
  dispose(): void { this.renderer.dispose(); }

  resize(): void {
    this.w = this.canvas.clientWidth || innerWidth; this.h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    if (this.pose) this.look(this.pose);
  }

  /** Points the camera so the plate lands where the page has room for it. */
  look(p: Pose): void {
    this.pose = p;
    const c = this.camera, min = Math.min(this.w, this.h * 0.92), px = p.size * min, half = Math.tan((c.fov * Math.PI) / 360);
    const dist = ((PLATE * this.h) / px) / (2 * half), lean = (p.lean * Math.PI) / 180;
    this.world.rotation.y = (p.turn * Math.PI) / 180;
    const aim = new Vector3(...p.aim).applyAxisAngle(new Vector3(0, 1, 0), this.world.rotation.y);
    this.far = dist; c.near = Math.max(1, dist * 0.06); c.far = dist + 1600;
    c.position.set(aim.x, aim.y + Math.cos(lean) * dist, aim.z + Math.sin(lean) * dist); c.up.set(0, Math.sin(lean), -Math.cos(lean)); c.lookAt(aim);
    c.setViewOffset(this.w, this.h, (0.5 - p.at[0]) * this.w, (0.5 - p.at[1]) * this.h, this.w, this.h);
    c.updateProjectionMatrix();
    this.plate.scale.y = Math.max(0.02, p.grown); this.plate.position.y = -THICK * (1 - Math.max(0.02, p.grown)); this.plate.visible = p.grown > 0.03 && p.ridge < 0.4;
    this.room?.set(p.room); this.ground.visible = p.room < 0.5 && p.ridge < 0.4 && p.grown > 0.03;
    const f = (p.flip * Math.PI) / 180; this.plate.rotation.x = f; this.plate.position.y += Math.abs(Math.sin(f)) * PLATE * 0.55; this.plate.position.z = (p.slip ?? 0) * PLATE * 2.6;
    for (let i = 0; i < 4; i++) this.heads[i].visible = p.dock > 0.01 || i === this.active;
  }

  active = 3;
  /** Puts the working head over the plate; `reach` 0 leaves it in its dock, 1 brings it all the way. */
  head(i: number, h: Head, reach = 1, dock = 0): void {
    this.active = i;
    for (let k = 0; k < 4; k++) {
      // A parked head hangs too high to throw a shadow on the plate.
      this.shadow(k, k === i && reach > 0.4);
      const o = this.heads[k], home = new Vector3((k - 1.5) * DOCK.gap, DOCK.y + (1 - dock) * 90, DOCK.z);
      if (k !== i) { o.position.copy(home); this.heat(k, 0); o.visible = dock > 0.01; continue; }
      const over = new Vector3(h.x, h.up, -h.y), t = reach * reach * (3 - 2 * reach);
      o.position.lerpVectors(home, over, t); o.position.y += Math.sin(t * Math.PI) * 12; o.visible = true;
      this.hot = { x: h.x, y: h.y, hot: h.hot * reach }; this.heat(k, h.hot); this.fire.intensity = h.hot * 520 * this.flare; this.fire.position.set(o.position.x, o.position.y + 1.7, o.position.z + 1.6);
    }
  }
  private shaded = [true, true, true, true];
  private shadow(k: number, on: boolean): void { if (this.shaded[k] === on) return; this.shaded[k] = on; this.heads[k].traverse((m) => { if (m instanceof Mesh && m !== this.tips[k].glow) m.castShadow = on; }); }
  private heat(k: number, hot: number): void {
    const t = this.tips[k];
    t.tip.emissive.setRGB(hot * 1.1, hot * 0.32, hot * 0.05); t.glow.visible = hot > 0.02; (t.glow.material as MeshLambertMaterial).opacity = hot * 0.55;
  }

  /** Lights the scene for a chapter, on the way from one world to the next. */
  light(a: World, b: World, k: number): void {
    this.field.worlds(a, b, k); const c = new Color();
    this.air.color.set(a.air).lerp(c.set(b.air), k); this.air.intensity = a.aired + (b.aired - a.aired) * k;
    this.key.color.set(a.key).lerp(c.set(b.key), k); this.key.intensity = a.keyed + (b.keyed - a.keyed) * k;
    this.flare = (a.fire ?? 1) + ((b.fire ?? 1) - (a.fire ?? 1)) * k; this.lamp.intensity = (this.pose?.room ?? 0) * 5200;
  }
  /** Moves the background and the landscape on. Speed is in screens per second. */
  live(dt: number, speed: number, tall: number): void {
    const p = this.pose!, o = this.heads[this.active], t = this.toScreen(o.position.x, o.position.y, o.position.z);
    this.field.set(this.w, this.h, this.renderer.getPixelRatio(), this.eased > 1 ? 0 : p.field, speed, dt, { ...t, hot: this.hot.hot * (1 - p.room * 0.6) });
    this.ridge?.set(p.ridge, tall, this.hot, this.far);
  }
  /** Where a spot in the scene is on the screen */
  toScreen(x: number, y: number, z: number): { x: number; y: number } { this.world.updateMatrixWorld(); const q = this.world.localToWorld(new Vector3(x, y, z)).project(this.camera); return { x: ((q.x + 1) / 2) * this.w, y: ((1 - q.y) / 2) * this.h }; }

  /** The plate position under a point on the screen, in mm from its middle, or nothing. */
  under(clientX: number, clientY: number): { x: number; y: number } | undefined {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const hit = this.ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    if (!hit) return;
    this.world.worldToLocal(hit);
    return { x: hit.x, y: -hit.z };
  }
  /** Where the plate's corners are on the screen, in CSS pixels. */
  corners(): { left: number; top: number; right: number; bottom: number } {
    const m = PLATE / 2, ps = [[-m, -m], [m, -m], [m, m], [-m, m]].map(([x, z]) => this.world.localToWorld(new Vector3(x, 0, z)).project(this.camera));
    const xs = ps.map((p) => ((p.x + 1) / 2) * this.w), ys = ps.map((p) => ((1 - p.y) / 2) * this.h);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  }

  render(): void { this.world.updateMatrixWorld(); this.renderer.render(this.scene, this.camera); }
}

/** Soft boxes of light all round, so metal and enamel have something to reflect. */
function studio(r: WebGLRenderer) {
  const s = new Scene(), put = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, k: number) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  s.background = new Color("#2a2f45"); put(0, 9, 0, 7, 0.2, 5, "#fff0d6", 9); put(-9, 3, 2, 0.2, 7, 3, "#ffc98a", 7); put(9, 3, 1, 0.2, 8, 1.4, "#a9c4ff", 8); put(2, 2, 10, 5, 2, 0.2, "#ffffff", 2.4); put(0, -8, 0, 20, 0.2, 20, "#5a3018", 1);
  const g = new PMREMGenerator(r), t = g.fromScene(s, 0, 0.1, 100, { size: 128 }).texture; g.dispose(); return t;
}

/** One print head: an enamel body, cooling fins, a heater block and a nozzle. The first three carry filament, the fourth is empty. */
function makeHead(i: number) {
  const head = new Group(), steel = new MeshStandardMaterial({ color: "#cfd6de", metalness: 0.9, roughness: 0.28 }), dark = new MeshStandardMaterial({ color: "#1d2140", roughness: 0.42, metalness: 0.2 }), shell = new MeshStandardMaterial({ color: PAINT[i], roughness: 0.32 });
  const tip = new MeshStandardMaterial({ color: "#d8a94a", metalness: 0.9, roughness: 0.25, emissive: new Color("#000") });
  const put = (o: Object3D, y: number) => { o.position.y = y; o.castShadow = true; head.add(o); return o; };
  put(new Mesh(new LatheGeometry([[0.01, 0], [0.65, 0], [0.75, 0.4], [2.6, 2.6], [3, 2.6], [3, 5.2], [2.4, 5.2], [2.4, 6]].map(([x, y]) => new Vector2(x, y)), 24), tip), 0);
  put(box(12, 6.5, 9, 1.2, dark), 9.2);
  put(new Mesh(new CylinderGeometry(1.4, 1.4, 3, 16), steel), 13.6);
  for (let k = 0; k < 5; k++) put(new Mesh(new CylinderGeometry(5.6, 5.6, 0.7, 28), steel), 15.6 + k * 1.7);
  put(box(17, 26, 14, 2.6, shell), 37.5);
  put(box(11, 13, 1, 0.45, dark), 38).position.z = 7.2;
  put(new Mesh(new CylinderGeometry(2.4, 2.4, 4, 18), dark), 52);
  // One pale stripe per head number, so you can tell the fourth.
  const stripe = new MeshStandardMaterial({ color: "#fff4e2", roughness: 0.7 });
  for (let k = 0; k <= i; k++) { const b = box(1, 6, 0.6, 0.28, stripe); put(b, 38); b.position.set((k - i / 2) * 2.1, 38, 7.9); }
  if (i === 0) put(new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0, 14, 0), new Vector3(-3, 34, -8), new Vector3(-12, 60, -26)]), 24, 0.9, 10), new MeshStandardMaterial({ color: "#c2a77d", roughness: 0.8 })), 53);
  head.scale.setScalar(0.78);
  const glow = new Mesh(new SphereGeometry(1.15, 16, 12), new MeshLambertMaterial({ color: "#000", emissive: "#ff9a4a", transparent: true, opacity: 0, depthWrite: false })); glow.position.y = 0.35; glow.visible = false; head.add(glow);
  return { head, parts: { tip, glow } };
}

function box(w: number, h: number, d: number, r: number, m: MeshStandardMaterial): Mesh {
  const s = new Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2, false); s.absarc(-x, y, r, Math.PI / 2, Math.PI, false); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2, false);
  const g = new ExtrudeGeometry(s, { depth: Math.max(0.05, d - r * 0.6), bevelEnabled: true, bevelThickness: r * 0.3, bevelSize: r * 0.3, bevelOffset: -r * 0.3, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(d - r * 0.6) / 2);
  return new Mesh(g, m);
}
