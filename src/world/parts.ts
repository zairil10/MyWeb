import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  type MeshStandardMaterialParameters,
} from "three";

export type Circle = {
  x: number;
  z: number;
  r: number;
  /** Called when the player rams this obstacle; (nx, nz) points from it to the player. */
  hit?: (nx: number, nz: number, strength: number) => void;
};
export type Body = {
  mesh: Object3D;
  shadow?: Mesh;
  x: number;
  z: number;
  y0: number;
  vx: number;
  vz: number;
  r: number;
  spin: number;
  ball: boolean;
};
export type Pickup = { mesh: Object3D; x: number; z: number; y: number; taken: boolean };
export type Rocket = ReturnType<typeof buildRocket>;

/** Everything the engine needs to drive around one world (the island or the moon). */
export type Level = {
  scene: Scene;
  sun: DirectionalLight;
  /** Where the sun sits relative to the player (it follows them for shadows). */
  light: Vector3;
  statics: Circle[];
  bodies: Body[];
  pickups: Pickup[];
  radius: number;
  gravity: number;
  jump: number;
  height: (x: number, z: number) => number;
  rocket: Rocket;
  /** Boarding ring next to the rocket. */
  pad: { x: number; z: number; mat: MeshBasicMaterial };
  tick: (dt: number, t: number, player: { x: number; z: number; speed: number }) => void;
};

/** Small deterministic RNG so the worlds look the same on every visit. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export const flat = (color: string, extra: MeshStandardMaterialParameters = {}) =>
  new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });

export function box(w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

export function castShadows(o: Object3D, on: boolean) {
  if (!on) return;
  o.traverse((c) => {
    if (c instanceof Mesh) c.castShadow = true;
  });
}

function signTexture(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(4, 4, 504, 136, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.font = `700 64px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText(text, 256, 76, 470);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Wooden signboard; its posts are added to `statics`. */
export function buildSign(label: string, color: string, x: number, z: number, statics: Circle[], y = 0) {
  const wood = flat("#8b5a2b");
  const sign = new Group();
  sign.position.set(x, y, z);
  for (const px of [-1.4, 1.4]) sign.add(box(0.16, 2.3, 0.16, wood, px, 1.15, 0));
  const back = box(3.6, 1, 0.08, wood, 0, 2, 0.02);
  const board = new Mesh(
    new PlaneGeometry(3.6, 1),
    new MeshStandardMaterial({ map: signTexture(label, color), transparent: true, roughness: 0.8 }),
  );
  board.position.set(0, 2, 0.08);
  back.rotation.x = board.rotation.x = -0.35;
  sign.add(back, board);
  statics.push({ x: x - 1.4, z, r: 0.3 }, { x: x + 1.4, z, r: 0.3 });
  return sign;
}

export function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function wheelSet(group: Group, mat: Material, r: number, spots: number[][]) {
  const geo = new CylinderGeometry(r, r, 0.3, 12);
  geo.rotateZ(Math.PI / 2);
  const wheels: Mesh[] = [];
  const frontPivots: Group[] = [];
  for (const [wx, wz] of spots) {
    const pivot = new Group();
    pivot.position.set(wx, r, wz);
    const w = new Mesh(geo, mat);
    pivot.add(w);
    group.add(pivot);
    wheels.push(w);
    if (wz === Math.max(...spots.map((s) => s[1]))) frontPivots.push(pivot);
  }
  return { wheels, frontPivots };
}

export function buildCar() {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const paint = flat("#ef4444", { roughness: 0.4 });
  const white = flat("#f5f5f4");
  const glass = flat("#1e293b", { roughness: 0.2 });
  body.add(box(1.4, 0.5, 2.4, paint, 0, 0.6, 0));
  body.add(box(1.2, 0.5, 1.2, white, 0, 1.1, -0.2));
  body.add(box(1.05, 0.34, 0.05, glass, 0, 1.12, 0.42));
  body.add(box(1.05, 0.34, 0.05, glass, 0, 1.12, -0.82));
  body.add(box(1.22, 0.3, 0.9, glass, 0, 1.12, -0.2));
  const lamp = flat("#fde68a", { emissive: "#fde68a", emissiveIntensity: 0.6 });
  const tail = flat("#7f1d1d");
  for (const sx of [-0.45, 0.45]) {
    body.add(box(0.3, 0.14, 0.05, lamp, sx, 0.68, 1.21));
    body.add(box(0.3, 0.14, 0.05, tail, sx, 0.68, -1.21));
  }
  const { wheels, frontPivots } = wheelSet(group, flat("#27272a"), 0.36, [
    [-0.72, 0.78],
    [0.72, 0.78],
    [-0.72, -0.78],
    [0.72, -0.78],
  ]);
  return { group, body, wheels, frontPivots, wheelR: 0.36, lamp };
}

export function buildRover() {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const shell = flat("#e5e7eb", { roughness: 0.5, metalness: 0.2 });
  const gold = flat("#d4a017", { roughness: 0.4, metalness: 0.5 });
  const dark = flat("#27272a");
  const panel = flat("#1e3a8a", { roughness: 0.3, metalness: 0.4 });
  body.add(box(1.5, 0.45, 2.1, shell, 0, 0.95, 0));
  body.add(box(1.3, 0.3, 1.5, gold, 0, 1.3, -0.15));
  body.add(box(2.3, 0.06, 1.2, panel, 0, 1.5, -0.35));
  body.add(box(0.12, 0.9, 0.12, dark, 0.45, 1.9, 0.75));
  body.add(box(0.5, 0.3, 0.35, shell, 0.45, 2.45, 0.8));
  body.add(box(0.32, 0.12, 0.03, new MeshBasicMaterial({ color: "#67e8f9" }), 0.45, 2.47, 0.98));
  const dish = new Mesh(new CylinderGeometry(0.38, 0.06, 0.14, 10), shell);
  dish.position.set(-0.45, 1.75, 0.35);
  dish.rotation.x = -0.7;
  body.add(dish);
  for (const sx of [-0.82, 0.82]) body.add(box(0.14, 0.12, 1.9, dark, sx, 0.72, 0));
  const { wheels, frontPivots } = wheelSet(group, dark, 0.4, [
    [-0.95, 0.82],
    [0.95, 0.82],
    [-0.95, 0],
    [0.95, 0],
    [-0.95, -0.82],
    [0.95, -0.82],
  ]);
  return { group, body, wheels, frontPivots, wheelR: 0.4 };
}

export function buildRobot() {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const shell = flat("#e5e7eb", { roughness: 0.5, metalness: 0.2 });
  const accent = flat("#2563eb");
  const dark = flat("#27272a");
  const eye = new MeshBasicMaterial({ color: "#67e8f9" });

  const limb = (w: number, h: number, d: number, mat: Material, x: number, y: number) => {
    const pivot = new Group();
    pivot.position.set(x, y, 0);
    pivot.add(box(w, h, d, mat, 0, -h / 2, 0));
    body.add(pivot);
    return pivot;
  };
  const legL = limb(0.32, 1, 0.36, dark, -0.27, 1.05);
  const legR = limb(0.32, 1, 0.36, dark, 0.27, 1.05);
  for (const leg of [legL, legR]) leg.add(box(0.38, 0.14, 0.55, accent, 0, -1, 0.08));
  const torso = new Group();
  body.add(torso);
  torso.add(box(1, 0.95, 0.65, shell, 0, 1.55, 0));
  torso.add(box(0.5, 0.35, 0.05, accent, 0, 1.6, 0.34));
  torso.add(box(0.75, 0.55, 0.6, shell, 0, 2.35, 0));
  torso.add(box(0.62, 0.22, 0.05, dark, 0, 2.38, 0.31));
  for (const sx of [-0.15, 0.15]) torso.add(box(0.1, 0.08, 0.02, eye, sx, 2.38, 0.34));
  torso.add(box(0.04, 0.35, 0.04, dark, 0.22, 2.8, 0));
  torso.add(box(0.12, 0.12, 0.12, new MeshBasicMaterial({ color: "#f43f5e" }), 0.22, 3, 0));
  const armL = limb(0.22, 0.85, 0.26, shell, -0.63, 1.95);
  const armR = limb(0.22, 0.85, 0.26, shell, 0.63, 1.95);
  return { group, body, torso, legL, legR, armL, armR };
}

/** ~8.6 m tall rocket standing on its fins at y = 0, with a hidden exhaust flame. */
export function buildRocket() {
  const group = new Group();
  const white = flat("#f8fafc", { roughness: 0.4 });
  const red = flat("#dc2626", { roughness: 0.5 });
  const dark = flat("#334155");
  const add = (m: Mesh, y: number) => {
    m.position.y = y;
    group.add(m);
    return m;
  };
  add(new Mesh(new CylinderGeometry(0.9, 0.9, 5.5, 16), white), 3.65);
  add(new Mesh(new CylinderGeometry(0.93, 0.93, 0.45, 16), red), 5.7);
  add(new Mesh(new ConeGeometry(0.9, 2.3, 16), red), 7.55);
  add(new Mesh(new CylinderGeometry(0.45, 0.7, 0.7, 12), dark), 0.55);
  const window = new Mesh(new CircleGeometry(0.3, 16), new MeshBasicMaterial({ color: "#7dd3fc" }));
  window.position.set(0, 4.6, 0.91);
  group.add(window);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = box(0.12, 2, 1.1, red, Math.sin(a) * 1.15, 1, Math.cos(a) * 1.15);
    fin.rotation.y = a;
    group.add(fin);
  }
  const flame = new Group();
  const outer = new Mesh(
    new ConeGeometry(0.62, 2.6, 10),
    new MeshBasicMaterial({ color: "#fb923c", transparent: true, opacity: 0.9 }),
  );
  const inner = new Mesh(new ConeGeometry(0.35, 1.6, 10), new MeshBasicMaterial({ color: "#fef08a" }));
  outer.rotation.x = inner.rotation.x = Math.PI;
  outer.position.y = -1.1;
  inner.position.y = -0.6;
  flame.add(outer, inner);
  flame.visible = false;
  group.add(flame);
  return { group, flame };
}
