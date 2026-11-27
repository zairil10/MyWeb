import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
  type MeshStandardMaterialParameters,
} from "three";

export type StationId = "about" | "experience" | "projects" | "skills" | "contact";
export type Vehicle = "car" | "robot";

export const stations: { id: StationId; label: string; x: number; z: number; color: string }[] = [
  { id: "about", label: "About me", x: -12, z: -6, color: "#d97706" },
  { id: "experience", label: "Experience", x: 12, z: -6, color: "#2563eb" },
  { id: "projects", label: "Projects", x: 0, z: -17, color: "#db2777" },
  { id: "skills", label: "Skills", x: -13, z: 11, color: "#059669" },
  { id: "contact", label: "Contact", x: 13, z: 11, color: "#7c3aed" },
];

/** Steering input, each axis in [-1, 1]. Mutated by keyboard / joystick. */
export type Input = { x: number; y: number };

const ISLAND = 30; // grass radius
const WORLD_RADIUS = 31.5; // drivable radius (onto the beach)
const PAD_RADIUS = 2.6;

const specs = {
  car: { max: 14, accel: 22, radius: 1.1, zoom: 1 },
  robot: { max: 6.5, accel: 30, radius: 0.8, zoom: 0.8 },
};

type Body = {
  mesh: Object3D;
  shadow?: Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  spin: number;
  ball: boolean;
};
type Circle = { x: number; z: number; r: number };

/** Small deterministic RNG so the island looks the same on every visit. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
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
  ctx.fillText(text, 256, 76);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function groundText(text: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.font = `700 120px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(20,60,20,0.35)";
  ctx.fillText(text, 518, 88);
  ctx.fillStyle = "#fffdf5";
  ctx.fillText(text, 512, 80);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function blobTexture() {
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

const flat = (color: string, extra: MeshStandardMaterialParameters = {}) =>
  new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });

function box(w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function buildCar() {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const paint = flat("#ef4444", { roughness: 0.4 });
  const white = flat("#f5f5f4");
  const glass = flat("#1e293b", { roughness: 0.2 });
  const dark = flat("#27272a");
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
  const wheelGeo = new CylinderGeometry(0.36, 0.36, 0.3, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: Mesh[] = [];
  const frontPivots: Group[] = [];
  for (const [wx, wz] of [
    [-0.72, 0.78],
    [0.72, 0.78],
    [-0.72, -0.78],
    [0.72, -0.78],
  ]) {
    const pivot = new Group();
    pivot.position.set(wx, 0.36, wz);
    const w = new Mesh(wheelGeo, dark);
    pivot.add(w);
    group.add(pivot);
    wheels.push(w);
    if (wz > 0) frontPivots.push(pivot);
  }
  return { group, body, wheels, frontPivots };
}

function buildRobot() {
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

export function createWorld(
  canvas: HTMLCanvasElement,
  { onStation, lowPower }: { onStation: (id: StationId | null) => void; lowPower: boolean },
) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !lowPower && devicePixelRatio < 2,
    powerPreference: "default",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2));
  const shadows = !lowPower;
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
  }

  const scene = new Scene();
  const sky = "#bfe3f7";
  scene.background = new Color(sky);
  scene.fog = new Fog(sky, 45, 100);
  const camera = new PerspectiveCamera(45, 1, 0.1, 160);

  scene.add(new HemisphereLight("#e0f2fe", "#4d7c0f", 1.4));
  const sun = new DirectionalLight("#fff7e6", 2.2);
  sun.position.set(-12, 25, 10);
  scene.add(sun, sun.target);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera;
    c.left = c.bottom = -26;
    c.right = c.top = 26;
    c.near = 1;
    c.far = 80;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
  }
  const cast = (o: Object3D) => {
    if (!shadows) return;
    o.traverse((c) => {
      if (c instanceof Mesh) c.castShadow = true;
    });
  };
  const receive = (m: Mesh) => {
    m.receiveShadow = shadows;
    return m;
  };

  // ---- terrain: water, beach, grass ----
  const flatDisc = (r: number, color: string, y: number, seg = 64) => {
    const m = receive(new Mesh(new CircleGeometry(r, seg), new MeshStandardMaterial({ color, roughness: 1 })));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    scene.add(m);
    return m;
  };
  const water = new Mesh(new PlaneGeometry(260, 260), new MeshStandardMaterial({ color: "#38bdf8", roughness: 0.3 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.06;
  scene.add(water);
  const foamMat = new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6 });
  const foam = new Mesh(new RingGeometry(33.6, 34.4, 96), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -0.04;
  scene.add(foam);
  flatDisc(34, "#f1dca7", -0.02);
  flatDisc(ISLAND, "#7cc35a", 0);

  // dirt paths from the spawn point to every sign
  const pathMat = new MeshStandardMaterial({ color: "#c8a268", roughness: 1 });
  for (const s of stations) {
    const len = Math.hypot(s.x, s.z);
    const p = receive(new Mesh(new PlaneGeometry(2.2, len), pathMat));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = -Math.atan2(s.x, -s.z);
    p.position.set(s.x / 2, 0.01, s.z / 2);
    scene.add(p);
  }
  const plaza = flatDisc(3.2, "#c8a268", 0.012, 32);
  plaza.position.z = 2;

  const nameMesh = new Mesh(
    new PlaneGeometry(16, 2.5),
    new MeshBasicMaterial({ map: groundText("CYRIL COSTES"), transparent: true, depthWrite: false }),
  );
  nameMesh.rotation.x = -Math.PI / 2;
  nameMesh.position.set(0, 0.03, -4.5);
  scene.add(nameMesh);

  // blob shadows replace real shadows on low-power devices
  const shadowMat = new MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false });
  const shadowGeo = new PlaneGeometry(1, 1);
  const makeShadow = (size: number) => {
    if (shadows) return undefined;
    const s = new Mesh(shadowGeo, shadowMat);
    s.rotation.x = -Math.PI / 2;
    s.scale.setScalar(size);
    s.position.y = 0.04;
    scene.add(s);
    return s;
  };

  const statics: Circle[] = [];

  // ---- signs on stone pads ----
  const ringMats: MeshBasicMaterial[] = [];
  const stone = flat("#d6d3d1");
  const wood = flat("#8b5a2b");
  for (const s of stations) {
    const pad = receive(new Mesh(new CylinderGeometry(PAD_RADIUS, PAD_RADIUS + 0.1, 0.14, 32), stone));
    pad.position.set(s.x, 0.07, s.z);
    scene.add(pad);
    const ringMat = new MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.8 });
    ringMats.push(ringMat);
    const ring = new Mesh(new RingGeometry(PAD_RADIUS - 0.4, PAD_RADIUS - 0.15, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, 0.15, s.z);
    scene.add(ring);

    const sign = new Group();
    sign.position.set(s.x, 0, s.z - PAD_RADIUS - 0.5);
    for (const px of [-1.4, 1.4]) sign.add(box(0.16, 2.3, 0.16, wood, px, 1.15, 0));
    const back = box(3.6, 1, 0.08, wood, 0, 2, 0.02);
    const board = new Mesh(
      new PlaneGeometry(3.6, 1),
      new MeshStandardMaterial({ map: signTexture(s.label, s.color), transparent: true, roughness: 0.8 }),
    );
    board.position.set(0, 2, 0.08);
    back.rotation.x = board.rotation.x = -0.35;
    sign.add(back, board);
    cast(sign);
    scene.add(sign);
    statics.push({ x: s.x - 1.4, z: sign.position.z, r: 0.3 }, { x: s.x + 1.4, z: sign.position.z, r: 0.3 });
  }

  // ---- pushable props (positions also kept clear of trees) ----
  const propSpots: [number, number, boolean][] = [
    [-4, 12, false],
    [-2.9, 12, false],
    [-1.8, 12, false],
    [-3.45, 13.1, false],
    [-2.35, 13.1, false],
    [6, -10, false],
    [7.1, -10, false],
    [6.55, -11.1, false],
    [4, 13, true],
    [-7, -12, true],
    [17, 18, true],
    [-18, -2, true],
  ];

  // ---- decoration placement ----
  const rand = rng(7);
  const isClear = (x: number, z: number, margin: number) => {
    if (Math.hypot(x, z - 2) < 5 + margin) return false;
    if (Math.abs(z + 4.5) < 1.6 + margin && Math.abs(x) < 8.5) return false;
    for (const s of stations) {
      if (Math.hypot(x - s.x, z - s.z) < PAD_RADIUS + 2 + margin) return false;
      if (distToSegment(x, z, 0, 0, s.x, s.z) < 1.3 + margin) return false;
    }
    for (const [px, pz] of propSpots) if (Math.hypot(x - px, z - pz) < 1.5 + margin) return false;
    return true;
  };
  const randomSpot = (minR: number, maxR: number) => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(minR * minR + rand() * (maxR * maxR - minR * minR));
    return [Math.cos(a) * d, Math.sin(a) * d] as const;
  };

  const trees: { x: number; z: number; s: number; pine: boolean }[] = [];
  const treeCount = lowPower ? 45 : 70;
  for (let tries = 0; trees.length < treeCount && tries < 3000; tries++) {
    const [x, z] = randomSpot(6, ISLAND - 2);
    if (!isClear(x, z, 1.2) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) continue;
    trees.push({ x, z, s: 0.8 + rand() * 0.6, pine: rand() < 0.55 });
  }
  const dummy = new Object3D();
  const color = new Color();
  const instanced = (geo: BufferGeometry, n: number, base = "#ffffff") => {
    const m = new InstancedMesh(geo, flat(base), n);
    m.castShadow = shadows;
    scene.add(m);
    return m;
  };
  const place = (m: InstancedMesh, i: number, x: number, y: number, z: number, s: number, rot = 0, sy = s) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, sy, s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  };
  const pines = trees.filter((t) => t.pine);
  const rounds = trees.filter((t) => !t.pine);
  const trunks = instanced(new CylinderGeometry(0.18, 0.26, 1.3, 6).translate(0, 0.65, 0), trees.length, "#7c4a1e");
  const pineLow = instanced(new ConeGeometry(1.25, 2, 7).translate(0, 2.1, 0), pines.length);
  const pineTop = instanced(new ConeGeometry(0.85, 1.6, 7).translate(0, 3.2, 0), pines.length);
  const roundTop = instanced(new IcosahedronGeometry(1.25, 0).translate(0, 2.3, 0), rounds.length);
  trees.forEach((t, i) => {
    place(trunks, i, t.x, 0, t.z, t.s);
    statics.push({ x: t.x, z: t.z, r: 0.45 * t.s });
  });
  pines.forEach((t, i) => {
    const rot = rand() * 6;
    place(pineLow, i, t.x, 0, t.z, t.s, rot);
    place(pineTop, i, t.x, 0, t.z, t.s, rot);
    color.setHSL(0.36 + rand() * 0.04, 0.45, 0.28 + rand() * 0.08);
    pineLow.setColorAt(i, color);
    pineTop.setColorAt(i, color);
  });
  rounds.forEach((t, i) => {
    place(roundTop, i, t.x, 0, t.z, t.s, rand() * 6);
    color.setHSL(0.24 + rand() * 0.08, 0.5, 0.42 + rand() * 0.1);
    roundTop.setColorAt(i, color);
  });

  // rocks
  const rockCount = 14;
  const rocks = instanced(new DodecahedronGeometry(1, 0), rockCount, "#a8a29e");
  let placedRocks = 0;
  for (let tries = 0; placedRocks < rockCount && tries < 2000; tries++) {
    const [x, z] = randomSpot(6, ISLAND);
    const s = 0.5 + rand() * 0.8;
    if (!isClear(x, z, s) || statics.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + s + 0.8)) continue;
    place(rocks, placedRocks, x, s * 0.2, z, s, rand() * 6, s * 0.65);
    color.setHSL(0.08, 0.06, 0.55 + rand() * 0.15);
    rocks.setColorAt(placedRocks, color);
    statics.push({ x, z, r: s * 0.95 });
    placedRocks++;
  }
  rocks.count = placedRocks;

  // grass tufts + flowers (no collisions, purely decorative)
  const scatter = (geo: BufferGeometry, n: number, minR: number, scale: () => number, tint: (i: number) => void) => {
    const m = instanced(geo, n);
    m.castShadow = false;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const [x, z] = randomSpot(minR, ISLAND - 0.5);
      if (!isClear(x, z, -0.8)) continue;
      place(m, k, x, 0, z, scale(), rand() * 6);
      tint(k);
      m.setColorAt(k, color);
      k++;
    }
    m.count = k;
  };
  scatter(
    new ConeGeometry(0.09, 0.5, 3).translate(0, 0.25, 0),
    lowPower ? 160 : 420,
    0,
    () => 0.7 + rand() * 0.8,
    () => color.setHSL(0.27 + rand() * 0.06, 0.55, 0.35 + rand() * 0.12),
  );
  const petals = ["#fde047", "#ffffff", "#f9a8d4", "#c4b5fd", "#fb923c"];
  scatter(
    new IcosahedronGeometry(0.13, 0).translate(0, 0.25, 0),
    lowPower ? 60 : 150,
    4,
    () => 0.8 + rand() * 0.6,
    (i) => color.set(petals[i % petals.length]),
  );

  // clouds
  const cloudMat = flat("#ffffff", { roughness: 1 });
  const puffGeo = new IcosahedronGeometry(1.6, 1);
  const clouds: Group[] = [];
  for (let i = 0; i < 7; i++) {
    const g = new Group();
    const n = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j++) {
      const p = new Mesh(puffGeo, cloudMat);
      p.position.set(j * 1.7 - n * 0.8, rand() * 0.8, rand() * 1.2);
      p.scale.setScalar(0.7 + rand() * 0.6);
      g.add(p);
    }
    const [x, z] = randomSpot(5, 45);
    g.position.set(x, 16 + rand() * 6, z);
    scene.add(g);
    clouds.push(g);
  }

  // ---- props ----
  const bodies: Body[] = [];
  const crateMat = flat("#b7834a");
  const ballMats = ["#ef4444", "#facc15", "#3b82f6", "#f97316"].map((c) => flat(c, { roughness: 0.5 }));
  const boxGeo = new BoxGeometry(1, 1, 1);
  const ballGeo = new IcosahedronGeometry(0.6, 1);
  propSpots.forEach(([x, z, ball], i) => {
    const mesh = new Mesh(ball ? ballGeo : boxGeo, ball ? ballMats[i % ballMats.length] : crateMat);
    mesh.position.set(x, ball ? 0.6 : 0.5, z);
    cast(mesh);
    scene.add(mesh);
    const r = ball ? 0.6 : 0.62;
    bodies.push({ mesh, shadow: makeShadow(ball ? 1.6 : 1.8), x, z, vx: 0, vz: 0, r, spin: 0, ball });
  });

  // ---- vehicles ----
  const car = buildCar();
  const robot = buildRobot();
  cast(car.group);
  cast(robot.group);
  scene.add(car.group, robot.group);
  robot.group.visible = false;
  const vehicleShadow = makeShadow(3);
  let vehicle: Vehicle = "car";
  const state = { x: 0, z: 2, heading: Math.PI, speed: 0, steer: 0, walk: 0 };

  // ---- loop ----
  const input: Input = { x: 0, y: 0 };
  let active = true;
  let raf = 0;
  let last = performance.now();
  let current: StationId | null = null;
  const camOffset = new Vector3();
  const frameShift = new Vector3();
  const desired = new Vector3();
  const tmp = new Vector3();
  let aspect = 1;

  const updateCamOffset = () => {
    const zoom = (aspect < 1 ? 1.25 : 1) * specs[vehicle].zoom;
    camOffset.set(0, 15 * zoom, 13 * zoom);
  };
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = camera.aspect = w / h;
    camera.fov = aspect < 1 ? 60 : 45;
    camera.updateProjectionMatrix();
    // keep the vehicle clear of the hero text: to the right on wide screens, lower on tall ones
    if (aspect > 1.2) frameShift.set(-6, 0, -2);
    else frameShift.set(0, 0, -9);
    updateCamOffset();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  /** Push a circle out of the first static obstacle it overlaps; returns the contact normal. */
  const collideStatic = (b: { x: number; z: number }, r: number) => {
    for (const o of statics) {
      const dx = b.x - o.x;
      const dz = b.z - o.z;
      const dist = Math.hypot(dx, dz);
      const min = o.r + r;
      if (dist < min && dist > 0) {
        b.x = o.x + (dx / dist) * min;
        b.z = o.z + (dz / dist) * min;
        return [dx / dist, dz / dist] as const;
      }
    }
    return null;
  };

  const step = (dt: number, t: number) => {
    const spec = specs[vehicle];
    state.speed += input.y * spec.accel * dt;
    state.speed *= Math.exp(-(input.y === 0 ? 3 : 0.9) * dt);
    state.speed = Math.max(-spec.max * 0.5, Math.min(spec.max, state.speed));
    state.steer += (input.x - state.steer) * Math.min(1, dt * 10);
    if (vehicle === "car") state.heading -= state.steer * 2.6 * dt * Math.max(-1, Math.min(1, state.speed / 4));
    else state.heading -= state.steer * 3 * dt; // robots turn on the spot
    const fx = Math.sin(state.heading);
    const fz = Math.cos(state.heading);
    state.x += fx * state.speed * dt;
    state.z += fz * state.speed * dt;

    const d = Math.hypot(state.x, state.z);
    if (d > WORLD_RADIUS - spec.radius) {
      const s = (WORLD_RADIUS - spec.radius) / d;
      state.x *= s;
      state.z *= s;
      state.speed *= -0.3;
    }
    if (collideStatic(state, spec.radius)) state.speed *= vehicle === "car" ? -0.3 : 0;

    // props: pushed by the vehicle, bounce off each other and the scenery
    const cvx = fx * state.speed;
    const cvz = fz * state.speed;
    for (const b of bodies) {
      const dx = b.x - state.x;
      const dz = b.z - state.z;
      const dist = Math.hypot(dx, dz);
      const min = b.r + spec.radius;
      if (dist < min && dist > 0) {
        const nx = dx / dist;
        const nz = dz / dist;
        b.x = state.x + nx * min;
        b.z = state.z + nz * min;
        const push = cvx * nx + cvz * nz;
        if (push > 0) {
          b.vx += nx * push * 1.3;
          b.vz += nz * push * 1.3;
          b.spin += (cvx * nz - cvz * nx) * 0.6;
          state.speed *= 0.96;
        }
      }
    }
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const min = a.r + b.r;
        if (dist < min && dist > 0) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (min - dist) / 2;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;
          const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          if (rel > 0) {
            const imp = rel * 0.9;
            a.vx -= nx * imp;
            a.vz -= nz * imp;
            b.vx += nx * imp;
            b.vz += nz * imp;
          }
        }
      }
    }
    for (const b of bodies) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      const drag = Math.exp(-(b.ball ? 1 : 3) * dt);
      b.vx *= drag;
      b.vz *= drag;
      b.spin *= Math.exp(-3 * dt);
      const bd = Math.hypot(b.x, b.z);
      if (bd > WORLD_RADIUS - b.r) {
        const nx = b.x / bd;
        const nz = b.z / bd;
        b.x = nx * (WORLD_RADIUS - b.r);
        b.z = nz * (WORLD_RADIUS - b.r);
        const vn = b.vx * nx + b.vz * nz;
        b.vx -= 1.6 * vn * nx;
        b.vz -= 1.6 * vn * nz;
      }
      const n = collideStatic(b, b.r);
      if (n) {
        const vn = b.vx * n[0] + b.vz * n[1];
        if (vn < 0) {
          b.vx -= 1.6 * vn * n[0];
          b.vz -= 1.6 * vn * n[1];
        }
      }
      const speed = Math.hypot(b.vx, b.vz);
      if (b.ball && speed > 0.001) {
        tmp.set(b.vz / speed, 0, -b.vx / speed);
        b.mesh.rotateOnWorldAxis(tmp, (speed * dt) / b.r);
      } else {
        b.mesh.rotation.y += b.spin * dt;
      }
      b.mesh.position.x = b.x;
      b.mesh.position.z = b.z;
      b.shadow?.position.set(b.x, 0.04, b.z);
    }

    // animate the active vehicle
    const g = vehicle === "car" ? car.group : robot.group;
    g.position.set(state.x, 0, state.z);
    g.rotation.y = state.heading;
    const moving = Math.min(1, Math.abs(state.speed) / 3);
    if (vehicle === "car") {
      car.body.rotation.z = -state.steer * state.speed * 0.008;
      car.body.rotation.x = -input.y * 0.04;
      car.body.position.y = Math.sin(t * 18) * 0.012 * moving;
      for (const w of car.wheels) w.rotation.x += (state.speed * dt) / 0.36;
      for (const p of car.frontPivots) p.rotation.y = -state.steer * 0.45;
    } else {
      state.walk += state.speed * dt * 2.4;
      const swing = Math.sin(state.walk) * 0.7 * moving;
      robot.legL.rotation.x = swing;
      robot.legR.rotation.x = -swing;
      robot.armL.rotation.x = -swing * 0.8;
      robot.armR.rotation.x = swing * 0.8;
      robot.body.position.y = Math.abs(Math.cos(state.walk)) * 0.08 * moving;
      robot.torso.rotation.y = Math.sin(t * 1.3) * 0.08 * (1 - moving);
      robot.body.rotation.x = state.speed * 0.012;
    }
    vehicleShadow?.position.set(state.x, 0.04, state.z);

    // stations
    let hit: StationId | null = null;
    stations.forEach((s, i) => {
      const inside = Math.hypot(state.x - s.x, state.z - s.z) < PAD_RADIUS;
      if (inside) hit = s.id;
      ringMats[i].opacity = inside ? 1 : 0.55 + Math.sin(t * 2.5 + i) * 0.25;
    });
    if (hit !== current) {
      current = hit;
      onStation(hit);
    }

    for (const [i, c] of clouds.entries()) {
      c.position.x += dt * (0.4 + i * 0.05);
      if (c.position.x > 55) c.position.x = -55;
    }
    foamMat.opacity = 0.45 + Math.sin(t * 0.8) * 0.15;

    // the shadow camera follows the player
    sun.position.set(state.x - 12, 25, state.z + 10);
    sun.target.position.set(state.x, 0, state.z);

    desired.set(state.x, 0, state.z).add(frameShift).add(camOffset);
    camera.position.lerp(desired, 1 - Math.exp(-4 * dt));
    camera.lookAt(camera.position.x - camOffset.x, 0, camera.position.z - camOffset.z);
  };

  camera.position.set(state.x, 0, state.z).add(frameShift).add(camOffset);

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    step(dt, now / 1000);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    input,
    setVehicle(v: Vehicle) {
      if (v === vehicle) return;
      vehicle = v;
      car.group.visible = v === "car";
      robot.group.visible = v === "robot";
      state.speed = 0;
      updateCamOffset();
    },
    /** Pause rendering when off-screen or the tab is hidden. */
    setActive(on: boolean) {
      if (on === active) return;
      active = on;
      cancelAnimationFrame(raf);
      if (on) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          const mats: Material[] = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            ((m as MeshBasicMaterial).map as Texture | null)?.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
    },
  };
}

export type World = ReturnType<typeof createWorld>;
