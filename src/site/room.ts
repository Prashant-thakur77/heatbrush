import { BackSide, LatheGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DataTexture, DoubleSide, ExtrudeGeometry, Group, LinearFilter, Mesh, MeshLambertMaterial, MeshStandardMaterial, RedFormat, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, Vector4, LinearSRGBColorSpace, RepeatWrapping, type Object3D } from "three";

const PAINT = { pink: "#ff7fa0", blue: "#2f62f2", yellow: "#ffb52e", green: "#12806a", ink: "#1f2350", pale: "#fbead0", wood: "#c2a77d", dark: "#a68a60" };
const flat = (color: string, roughness = 0.55, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
export const slab = (w: number, h: number, d: number, r: number, m: MeshLambertMaterial | MeshStandardMaterial): Mesh => {
  const s = new Shape(), x = w / 2 - r, y = d / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2, false); s.absarc(-x, y, r, Math.PI / 2, Math.PI, false); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2, false);
  const b = Math.min(0.8, h * 0.25), g = new ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return new Mesh(g, m);
};

/** The workbench: a bed under the plate, four docked heads, a spool, a lamp and plates that are already done. Table height is 0. */
export class Room {
  readonly group = new Group();
  private items: { o: Object3D; y: number }[] = [];
  private table: MeshStandardMaterial;
  constructor(faces: HTMLCanvasElement[], pictures: HTMLImageElement[]) {
    this.table = new MeshStandardMaterial({ map: planks(), roughness: 0.62, transparent: true });
    const top = slab(1500, 12, 420, 3, this.table); top.position.set(0, -12, 60); top.receiveShadow = true; this.group.add(top);
    const put = (o: Object3D, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; o.traverse((m) => { if (m instanceof Mesh) m.castShadow = m.receiveShadow = true; }); this.group.add(o); this.items.push({ o, y }); return o; };

    // The bed, with a pull tab.
    const bed = new Group(), tab = slab(26, 1.2, 12, 3, flat(PAINT.ink)); tab.position.z = 56; bed.add(slab(108, 1.2, 108, 6, flat(PAINT.ink)), tab); put(bed, 0, 0, 0);

    // The rail the heads are parked on.
    const rail = new Group(), beam = slab(136, 15, 12, 3, flat(PAINT.ink)); beam.position.y = 66; rail.add(beam);
    for (const x of [-62, 62]) { const p = slab(9, 68, 9, 2, flat(PAINT.pale)); p.position.x = x; rail.add(p); const f = slab(20, 4, 24, 3, flat(PAINT.ink)); f.position.x = x; rail.add(f); }
    [PAINT.blue, PAINT.yellow, PAINT.pink, "#f04e23"].forEach((c, i) => { const d = new Mesh(new CylinderGeometry(3, 3, 1, 20), flat(c)); d.rotation.x = Math.PI / 2; d.position.set((i - 1.5) * 27, 74, 6.4); rail.add(d); });
    put(rail, 0, 0, -82);

    // One spool of wood filament.
    const spool = new Group(), side = flat(PAINT.yellow);
    for (const z of [-12, 12]) { const f = new Mesh(new CylinderGeometry(32, 32, 2.4, 56), side), rim = new Mesh(new TorusGeometry(31, 1.5, 10, 56), side); f.rotation.x = Math.PI / 2; f.position.z = rim.position.z = z; spool.add(f, rim); }
    for (let i = 0; i < 9; i++) { const c = new Mesh(new TorusGeometry(25.4, 1.45, 8, 56), flat(i % 2 ? PAINT.wood : "#b89c70")); c.position.z = -10 + i * 2.5; spool.add(c); }
    const core = new Mesh(new CylinderGeometry(25, 25, 22, 40), flat(PAINT.wood)), hub = new Mesh(new CylinderGeometry(9, 9, 26, 32), flat(PAINT.ink)); core.rotation.x = hub.rotation.x = Math.PI / 2; spool.add(core, hub);
    for (let i = 0; i < 6; i++) { const h = new Mesh(new CylinderGeometry(4.4, 4.4, 2.6, 20), flat("#e0a400")), a = (i / 6) * Math.PI * 2; h.rotation.x = Math.PI / 2; h.position.set(Math.cos(a) * 19, Math.sin(a) * 19, 12.2); spool.add(h); }
    put(spool, 96, 33.4, -52, -0.3);

    // A lamp that leans in.
    const lamp = new Group(), g = flat(PAINT.green), foot = new Mesh(new CylinderGeometry(15, 16, 4, 40), g), a = new Mesh(new CylinderGeometry(1.7, 1.7, 74, 14), flat(PAINT.pale)), b = new Mesh(new CylinderGeometry(1.7, 1.7, 52, 14), flat(PAINT.pale)), joint = new Mesh(new CylinderGeometry(3.6, 3.6, 7, 20), g), shade = new Group(), bulb = new Mesh(new CylinderGeometry(6, 8, 7, 20), new MeshLambertMaterial({ color: "#000", emissive: "#fff1c4" }));
    foot.position.y = 2; a.position.set(-8, 39, 0); a.rotation.z = 0.22; joint.rotation.x = Math.PI / 2; joint.position.set(-16, 75, 0); b.position.set(8, 86, 0); b.rotation.z = -1.13; shade.position.set(37, 93, 0); shade.rotation.z = 0.5; bulb.position.set(40, 87, 0); bulb.rotation.z = 0.5;
    // The shade is a closed bell: enamel outside, pale inside, a cap on top.
    const bell = [[17, -11.5], [16.2, -8], [13, -1], [8.5, 6], [5, 9.5], [4.2, 12], [0, 12.4]].map(([x, y]) => new Vector2(x, y)); shade.add(new Mesh(new LatheGeometry(bell, 48), flat(PAINT.pink, 0.3)), new Mesh(new LatheGeometry(bell.slice(0, 5), 48), new MeshLambertMaterial({ color: "#fff1d0", emissive: "#c98a3a", side: BackSide })));
    lamp.add(foot, a, b, joint, shade, bulb); put(lamp, -112, 0, -84, -0.2);

    // Finished plates: one leaning, a stack, and coins lying about.
    const map = (c: HTMLCanvasElement | HTMLImageElement) => { const t = new CanvasTexture(c as HTMLCanvasElement); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
    const face = (c: HTMLCanvasElement | HTMLImageElement, r: number, h: number) => { const m = new Mesh(new CylinderGeometry(r, r, h, 48), [flat(PAINT.dark), new MeshStandardMaterial({ roughness: 0.7, map: map(c) }), flat(PAINT.wood)]); m.geometry.rotateY(Math.PI / 2); return m; };
    if (pictures[0]) { const p = new Group(), q = slab(48, 3, 48, 5, flat(PAINT.wood));
      const pic = new Mesh(roundFace(47.4, 5), new MeshStandardMaterial({ roughness: 0.7, map: map(pictures[0]) })); pic.position.y = 3.05; q.add(pic); q.rotation.x = 1.22; q.position.y = 22; p.add(q); const prop = slab(10, 26, 12, 2, flat(PAINT.blue)); prop.position.set(0, 0, -17); p.add(prop); put(p, -84, 0, -30, 0.62); }
    const pile = new Group(); [PAINT.wood, PAINT.dark, PAINT.wood, PAINT.dark].forEach((c, i) => { const m = new Mesh(new CylinderGeometry(21, 21, 4, 48), flat(c)); m.position.set((i % 2) * 1.6, 2 + i * 4.2, 0); pile.add(m); });
    if (faces[0]) { const t = face(faces[0], 21, 4); t.position.y = 18.8; pile.add(t); } put(pile, 84, 0, 28, 0.3);
    // More to look at: two small spools and an enamel mug of pencils.
    const reel = (c: string) => { const g = new Group(), m = flat(c, 0.35); for (const y of [0, 15]) { const d = new Mesh(new CylinderGeometry(19, 19, 2.2, 48), m); d.position.y = y + 1.1; g.add(d); } const f = new Mesh(new CylinderGeometry(15, 15, 14, 40), flat(PAINT.wood, 0.8)); f.position.y = 8; g.add(f); const hub = new Mesh(new CylinderGeometry(6, 6, 17.6, 24), flat(PAINT.ink)); hub.position.y = 8.8; g.add(hub); return g; };
    const two = new Group(), lower = reel(PAINT.pink), upper = reel(PAINT.blue); upper.position.set(2, 17.4, 1); two.add(lower, upper); put(two, 142, 0, -18);
    const mug = new Group(), cup = new Mesh(new CylinderGeometry(10, 9, 22, 40, 1, true), new MeshStandardMaterial({ color: PAINT.pale, roughness: 0.25, side: DoubleSide })), rim = new Mesh(new TorusGeometry(10, 0.7, 8, 40), flat(PAINT.blue, 0.3)), ear = new Mesh(new TorusGeometry(6, 1.5, 10, 28, Math.PI), flat(PAINT.pale, 0.25)); cup.position.y = 11; rim.rotation.x = Math.PI / 2; rim.position.y = 22; ear.rotation.z = -Math.PI / 2; ear.position.set(9.4, 11, 0); mug.add(cup, rim, ear);
    [PAINT.yellow, PAINT.pink, "#f04e23", PAINT.green].forEach((c, i) => { const q = new Group(), rod = new Mesh(new CylinderGeometry(1.1, 1.1, 34, 6), flat(c)), wood = new Mesh(new ConeGeometry(1.1, 4, 6), flat(PAINT.wood)); rod.position.y = 17; wood.position.y = 36; q.add(rod, wood); q.position.set((i - 1.5) * 3.4, 2, (i % 2) * 5 - 2.5); q.rotation.set((i % 2 ? 1 : -1) * 0.09, 0, (1.5 - i) * 0.1); mug.add(q); }); put(mug, -122, 0, -22, 2.5);
    faces.slice(1).forEach((c, i) => put(face(c, 12.5, 3), [-72, 40, 68][i], 1.6, [36, 78, 70][i], [0.4, -0.5, 0.2][i]));
  }
  /** 0 is an empty floor, 1 is the whole bench. Things pop away one after another. */
  set(k: number): void {
    this.group.visible = k > 0.004; if (!this.group.visible) return;
    this.table.opacity = Math.min(1, k * 1.5); this.table.depthWrite = k > 0.6;
    this.items.forEach(({ o, y }, i) => { const t = Math.min(1, Math.max(0, k * 1.9 - i * 0.1)), e = t * t * (3 - 2 * t); o.scale.setScalar(Math.max(0.001, e)); o.position.y = y * e; o.visible = e > 0.01; });
  }
}
function roundFace(s: number, r: number): BufferGeometry {
  const q = new Shape(), x = s / 2 - r; q.absarc(x, x, r, 0, Math.PI / 2, false); q.absarc(-x, x, r, Math.PI / 2, Math.PI, false); q.absarc(-x, -x, r, Math.PI, Math.PI * 1.5, false); q.absarc(x, -x, r, Math.PI * 1.5, Math.PI * 2, false);
  const g = new ShapeGeometry(q, 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s + 0.5, p.getY(i) / s + 0.5); g.rotateX(-Math.PI / 2); return g;
}
/** A dark workbench top: long boards, each with its own grain. */
function planks(): CanvasTexture {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d")!; let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let b = 0; b < 4; b++) {
    const y = b * 128, l = 25 + rnd() * 8; g.fillStyle = `hsl(${17 + rnd() * 6} 46% ${l}%)`; g.fillRect(0, y, 1024, 128);
    for (let i = 0; i < 70; i++) { const y0 = y + rnd() * 128, a = rnd() * 5, f = 1 + Math.floor(rnd() * 3), o = rnd() * 6; g.strokeStyle = `hsl(${14 + rnd() * 10} 50% ${l + (rnd() - 0.62) * 16}% / ${0.25 + rnd() * 0.4})`; g.lineWidth = 0.6 + rnd() * 2; g.beginPath(); for (let x = 0; x <= 1024; x += 32) { const v = Math.min(y + 127, Math.max(y + 1, y0 + Math.sin((x / 1024) * Math.PI * 2 * f + o) * a)); if (x) g.lineTo(x, v); else g.moveTo(x, v); } g.stroke(); }
    g.fillStyle = "#1a0b0799"; g.fillRect(0, y, 1024, 2.5);
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / 420, 1 / 210); t.anisotropy = 8; return t;
}

/** The air of a chapter: two colours, a glow, the rows that drift through it, and how the bench is lit. */
export interface World { top: string; low: string; glow: string; /** Middle of the glow, 0-1 across and down, and its size */ at: [number, number]; r: number; rows: string; /** 0-1: a low sun with a hard edge */ sun?: number; key: string; keyed: number; air: string; aired: number; fire?: number }
const raw = (c: Color, s: string) => c.setStyle(s, LinearSRGBColorSpace);

/** Draws the air behind everything, with rows of strokes in it. The next world rises over this one as a wave of rows that thicken and join. */
export class Field {
  readonly mesh: Mesh; private m: ShaderMaterial; private phase = 0; private names: [World?, World?] = [];
  constructor() {
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const c = () => ({ value: new Color() }), v = () => ({ value: new Vector4() });
    this.m = new ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { size: { value: new Vector2(1, 1) }, gap: { value: 30 }, phase: { value: 0 }, amp: { value: 0 }, k: { value: 0 }, tip: { value: new Vector3(0, 0, 0) }, topA: c(), lowA: c(), glowA: c(), rowA: c(), atA: v(), topB: c(), lowB: c(), glowB: c(), rowB: c(), atB: v() },
      vertexShader: "void main(){gl_Position=vec4(position.xy,1.,1.);}",
      fragmentShader: `uniform vec2 size;uniform float gap,phase,amp,k;uniform vec3 tip,topA,lowA,glowA,rowA,topB,lowB,glowB,rowB;uniform vec4 atA,atB;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 air(vec2 uv,vec3 top,vec3 low,vec3 glow,vec4 at){vec2 d=(uv-vec2(at.x,1.-at.y))*vec2(size.x/size.y,1.);float q=length(d)/at.z;
vec3 c=mix(low,top,smoothstep(.0,1.,uv.y+(uv.x-.5)*.18));c=mix(c,glow,exp(-q*q*1.6)*(at.w>.0?.62:.9));if(at.w>0.)c=mix(c,mix(glow,vec3(1.,.95,.78),.65),smoothstep(.27,.262,q)*at.w);
vec2 e=uv-.5;return c*(1.-dot(e,e)*.55);}
void main(){vec2 p=gl_FragCoord.xy,uv=p/size;
float wave=(n(vec2(uv.x*1.5+phase*.5,k*1.3))-.5)*.3+sin(uv.x*3.4+k*2.6)*.05,front=mix(-.42,1.42,k),s0=clamp((front+wave-uv.y)/.42+.5,0.,1.),lit=s0*s0*(3.-2.*s0);
float R=size.y/34.,tri=abs(fract((uv.y-wave*.45)*34.)-.5)*2.,soft=clamp(5./R,.08,.4),m=smoothstep(tri-soft,tri+soft,lit*(1.+2.*soft)-soft);if(k<.0001)m=0.;if(k>.999)m=1.;
vec3 a=air(uv,topA,lowA,glowA,atA),b=air(uv,topB,lowB,glowB,atB),c=mix(a,b,m),t=mix(rowA,rowB,m);
vec2 d=(p-tip.xy)/size.y;float near=exp(-dot(d,d)*9.)*tip.z;
if(amp>.01){vec2 w=p;w.y+=(n(vec2(p.x/size.y*1.6-phase*.35,p.y/size.y*2.))-.5)*gap*3.2-near*gap*2.2*sign(d.y)*(1.-exp(-abs(d.y)*18.));
float r=floor(w.y/gap),y=abs(fract(w.y/gap)-.5)*2.,dir=mod(r,2.)*2.-1.,s=n(vec2(w.x/size.y*2.6+dir*phase+r*7.7,r*.43)),wide=.03+.5*s*s+near*.35;
c=mix(c,mix(t,vec3(1.,.55,.26),clamp(near*1.4,0.,1.)),smoothstep(wide+3./gap,wide-1./gap,y)*(.06+.34*s*s+near*.5)*amp);}
c+=vec3(1.,.36,.12)*near*.22;
float live=smoothstep(0.,.06,k)*smoothstep(1.,.94,k),mid=4.*lit*(1.-lit);c+=live*mid*(vec3(1.,.4,.1)*.16+vec3(1.,.62,.26)*.5*exp(-abs(tri-lit)*7.));
c+=(h(p+fract(phase))-.5)*.018;gl_FragColor=vec4(c,1.);}`,
    });
    this.mesh = new Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  worlds(a: World, b: World, k: number): void {
    const u = this.m.uniforms, put = (w: World, q: "A" | "B") => { raw(u[`top${q}`].value, w.top); raw(u[`low${q}`].value, w.low); raw(u[`glow${q}`].value, w.glow); raw(u[`row${q}`].value, w.rows); u[`at${q}`].value.set(w.at[0], w.at[1], w.r, w.sun ?? 0); };
    if (this.names[0] !== a) put(a, "A"); if (this.names[1] !== b) put(b, "B"); this.names = [a, b]; u.k.value = k;
  }
  set(w: number, h: number, k: number, amp: number, speed: number, dt: number, tip: { x: number; y: number; hot: number }): void {
    const u = this.m.uniforms;
    this.phase += (dt / 1000) * speed; u.size.value.set(w * k, h * k); u.gap.value = Math.max(20, h / 30) * k; u.phase.value = this.phase; u.amp.value = amp; u.tip.value.set(tip.x * k, (h - tip.y) * k, tip.hot);
  }
}

/** The picture as a landscape: every row stands as high as it was burned. */
export class Ridge {
  readonly mesh: Mesh; private m: ShaderMaterial;
  constructor(readonly shade: Float32Array, readonly side: number, readonly mm: number, light: boolean) {
    const ROWS = light ? 64 : 92, P = light ? 170 : 260, pos = new Float32Array(ROWS * P * 3 * 3), idx: number[] = [], bytes = new Uint8Array(shade.length); shade.forEach((v, i) => { bytes[i] = Math.min(255, v * 255); });
    let n = 0;
    for (let r = 0; r < ROWS; r++) for (let i = 0; i < P; i++) for (let q = 0; q < 3; q++) { pos.set([(i / (P - 1) - 0.5) * mm, q, ((r + 0.5) / ROWS - 0.5) * mm], n); n += 3; if (i && q < 2) { const v = (r * P + i) * 3 + q, w = v - 3; idx.push(w, w + 1, v, v, w + 1, v + 1); } }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setIndex(idx);
    const t = new DataTexture(bytes, side, side, RedFormat); t.magFilter = t.minFilter = LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    this.m = new ShaderMaterial({
      side: DoubleSide, transparent: true, uniforms: { map: { value: t }, mm: { value: mm }, tall: { value: 0 }, wide: { value: (mm / ROWS) * 0.42 }, fade: { value: 0 }, tip: { value: new Vector3(0, 0, 0) }, ink: { value: raw(new Color(), "#0b1230") }, haze: { value: raw(new Color(), "#e8663c") }, far: { value: 100 } },
      vertexShader: `uniform sampler2D map;uniform float mm,tall,wide;uniform vec3 tip;varying float s,skirt,glow;varying float d;
void main(){vec2 uv=vec2(position.x/mm+.5,.5-position.z/mm);s=texture2D(map,uv).r;float q=position.y;skirt=q>1.5?1.:0.;vec3 p=vec3(position.x,q>1.5?-.6:s*tall,position.z+(q<.5?-wide:wide));
vec2 e=p.xz-tip.xy;glow=exp(-dot(e,e)*.16)*tip.z;vec4 v=modelViewMatrix*vec4(p,1.);d=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform float fade,far;uniform vec3 ink,haze;varying float s,skirt,glow,d;
void main(){vec3 c=mix(vec3(.10,.27,.42),vec3(.93,.30,.22),smoothstep(.06,.5,s));c=mix(c,vec3(1.,.74,.30),smoothstep(.45,.92,s));c=mix(c,vec3(1.,.95,.8),clamp(glow,0.,1.));
float shade=smoothstep(.0,.35,skirt);c=mix(c*(.55+.55*s),ink,shade);c=mix(c,haze,smoothstep(far*.9,far*1.7,d)*.75);gl_FragColor=vec4(pow(c,vec3(2.2)),fade);
#include <colorspace_fragment>
}`,
    });
    this.mesh = new Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** How high the landscape is at a spot, 0-1 */
  at(x: number, y: number): number { const i = Math.round((x / this.mm + 0.5) * (this.side - 1)), j = Math.round((y / this.mm + 0.5) * (this.side - 1)); return i < 0 || j < 0 || i >= this.side || j >= this.side ? 0 : this.shade[j * this.side + i]; }
  set(k: number, tall: number, tip: { x: number; y: number; hot: number }, far: number): void {
    this.m.uniforms.far.value = far; this.mesh.visible = k > 0.35; if (!this.mesh.visible) return; const u = this.m.uniforms;
    u.fade.value = Math.min(1, (k - 0.35) * 5); u.tall.value = tall * Math.max(0, k - 0.45) / 0.55; u.tip.value.set(tip.x, -tip.y, tip.hot);
  }
}
