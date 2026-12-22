import { AmbientLight, CanvasTexture, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshLambertMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Raycaster, RepeatWrapping, Scene, ShadowMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, WebGLRenderer, type Object3D } from "three";

/** Everything is in millimetres. The plate is 70 × 70 × 3, its top face at height 0, x to the right, z towards you. */
export const PLATE = 70, THICK = 3;

export interface Pose {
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
}
export interface Head { /** Bed position from the plate's middle, mm */ x: number; y: number; /** Height over the wood */ up: number; /** 0-1 */ hot: number }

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

  constructor(private canvas: HTMLCanvasElement, readonly face: HTMLCanvasElement, light: boolean) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(light ? 1.6 : 2, devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.texture = new CanvasTexture(face);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;

    this.scene.add(new AmbientLight("#dfe8f4", 1.9), this.world);
    const sun = new DirectionalLight("#fff6e8", 1.75);
    sun.position.set(-70, 150, 60); sun.castShadow = true;
    sun.shadow.mapSize.set(light ? 768 : 1536, light ? 768 : 1536); sun.shadow.radius = 5; sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.4;
    Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 320 });
    this.world.add(sun, sun.target, this.plate);

    // The plate: a rounded block with fine print layers on its sides, and a face that carries the picture.
    const s = new Shape(), R = 7, m = PLATE / 2;
    s.moveTo(-m + R, -m); s.lineTo(m - R, -m); s.absarc(m - R, -m + R, R, -Math.PI / 2, 0, false); s.lineTo(m, m - R); s.absarc(m - R, m - R, R, 0, Math.PI / 2, false); s.lineTo(-m + R, m); s.absarc(-m + R, m - R, R, Math.PI / 2, Math.PI, false); s.lineTo(-m, -m + R); s.absarc(-m + R, -m + R, R, Math.PI, Math.PI * 1.5, false);
    const side = document.createElement("canvas"); side.width = 4; side.height = 60;
    const g = side.getContext("2d")!; for (let i = 0; i < 15; i++) { g.fillStyle = "#c2a77d"; g.fillRect(0, i * 4, 4, 4); g.fillStyle = "#a68a60"; g.fillRect(0, i * 4 + 3, 4, 1); }
    const sideMap = new CanvasTexture(side); sideMap.colorSpace = SRGBColorSpace; sideMap.wrapS = sideMap.wrapT = RepeatWrapping; sideMap.repeat.set(1 / 4, 1 / THICK);
    const block = new Mesh(new ExtrudeGeometry(s, { depth: THICK - 0.02, bevelEnabled: false, curveSegments: 10 }), [new MeshLambertMaterial({ color: "#c2a77d" }), new MeshLambertMaterial({ map: sideMap })]);
    block.rotation.x = -Math.PI / 2; block.position.y = -THICK; block.castShadow = block.receiveShadow = true;
    const top = new Mesh(new ShapeGeometry(s, 10), new MeshLambertMaterial({ map: this.texture }));
    const uv = top.geometry.attributes.uv, pos = top.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / PLATE + 0.5, pos.getY(i) / PLATE + 0.5);
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    const ground = new Mesh(new PlaneGeometry(900, 900), new ShadowMaterial({ color: "#0b1f3d", opacity: 0.26 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -THICK - 0.1; ground.receiveShadow = true;
    this.plate.add(block, top); this.world.add(ground, this.fire);

    for (let i = 0; i < 4; i++) { const { head, parts } = makeHead(i); this.heads.push(head); this.tips.push(parts); this.world.add(head); }
    this.resize();
  }

  /** For slow computers: fewer pixels and no shadows. */
  ease(): void { this.renderer.setPixelRatio(1); this.renderer.shadowMap.enabled = false; this.scene.traverse((o) => { if (o instanceof Mesh) for (const m of [o.material].flat()) m.needsUpdate = true; }); this.resize(); }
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
    c.position.set(0, Math.cos(lean) * dist, Math.sin(lean) * dist); c.up.set(0, Math.sin(lean), -Math.cos(lean)); c.lookAt(0, 0, 0);
    c.setViewOffset(this.w, this.h, (0.5 - p.at[0]) * this.w, (0.5 - p.at[1]) * this.h, this.w, this.h);
    c.updateProjectionMatrix();
    this.plate.scale.y = Math.max(0.02, p.grown); this.plate.position.y = -THICK * (1 - Math.max(0.02, p.grown)); this.plate.visible = p.grown > 0.001;
    const f = (p.flip * Math.PI) / 180; this.plate.rotation.x = f; this.plate.position.y += Math.abs(Math.sin(f)) * PLATE * 0.55;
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
      this.heat(k, h.hot); this.fire.intensity = h.hot * 520; this.fire.position.set(o.position.x, o.position.y + 1.7, o.position.z + 1.6);
    }
  }
  private shaded = [true, true, true, true];
  private shadow(k: number, on: boolean): void { if (this.shaded[k] === on) return; this.shaded[k] = on; this.heads[k].traverse((m) => { if (m instanceof Mesh && m !== this.tips[k].glow) m.castShadow = on; }); }
  private heat(k: number, hot: number): void {
    const t = this.tips[k];
    t.tip.emissive.setRGB(hot * 1.1, hot * 0.32, hot * 0.05); t.glow.visible = hot > 0.02; (t.glow.material as MeshLambertMaterial).opacity = hot * 0.55;
  }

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

/** One print head: a blue body, cooling fins, a heater block and a nozzle. The first three carry filament, the fourth is empty. */
function makeHead(i: number) {
  const head = new Group(), steel = new MeshStandardMaterial({ color: "#b9c4cf", metalness: 0.55, roughness: 0.35 }), dark = new MeshStandardMaterial({ color: "#1c3357", roughness: 0.6 }), shell = new MeshStandardMaterial({ color: "#2b5b9e", roughness: 0.55 });
  const tip = new MeshStandardMaterial({ color: "#c9b27a", metalness: 0.6, roughness: 0.35, emissive: new Color("#000") });
  const put = (o: Object3D, y: number) => { o.position.y = y; o.castShadow = true; head.add(o); return o; };
  put(new Mesh(new LatheGeometry([[0.01, 0], [0.65, 0], [0.75, 0.4], [2.6, 2.6], [3, 2.6], [3, 5.2], [2.4, 5.2], [2.4, 6]].map(([x, y]) => new Vector2(x, y)), 24), tip), 0);
  put(box(12, 6.5, 9, 1.2, dark), 9.2);
  put(new Mesh(new CylinderGeometry(1.4, 1.4, 3, 16), steel), 13.6);
  for (let k = 0; k < 5; k++) put(new Mesh(new CylinderGeometry(5.6, 5.6, 0.7, 28), steel), 15.6 + k * 1.7);
  put(box(17, 26, 14, 2.6, shell), 37.5);
  put(box(11, 13, 1, 0.45, dark), 38).position.z = 7.2;
  put(new Mesh(new CylinderGeometry(2.4, 2.4, 4, 18), dark), 52);
  // One pale stripe per head number, so you can tell the fourth.
  const stripe = new MeshStandardMaterial({ color: i === 3 ? "#d9541e" : "#dfe8f4", roughness: 0.7 });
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
