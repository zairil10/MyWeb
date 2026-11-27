import {
  BoxGeometry,
  BufferAttribute,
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
  LineBasicMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { addAnimals, type Kind } from "./animals";
import { buildMoon } from "./moon";
import type { Weather, WeatherKind } from "./weather";
import {
  blobTexture,
  box,
  buildCar,
  buildRobot,
  buildRocket,
  buildRover,
  buildSign,
  castShadows,
  distToSegment,
  flat,
  rng,
  type Body,
  type Circle,
  type Level,
  type Pickup,
} from "./parts";

export type StationId = "about" | "experience" | "projects" | "skills" | "contact";
export type Vehicle = "car" | "robot";
export type LevelId = "earth" | "moon";

export const stations: { id: StationId; label: string; x: number; z: number; color: string }[] = [
  { id: "about", label: "About me", x: -12, z: -6, color: "#d97706" },
  { id: "experience", label: "Experience", x: 12, z: -6, color: "#2563eb" },
  { id: "projects", label: "Projects", x: 0, z: -17, color: "#db2777" },
  { id: "skills", label: "Skills", x: -13, z: 11, color: "#059669" },
  { id: "contact", label: "Contact", x: 13, z: 11, color: "#7c3aed" },
];

/** Steering input, each axis in [-1, 1]. Mutated by keyboard / joystick. */
export type Input = { x: number; y: number };

export type WorldEvents = {
  onStation: (id: StationId | null) => void;
  /** Player is standing on the boarding ring next to a rocket. */
  onBoard: (on: boolean) => void;
  onLevel: (level: LevelId) => void;
  /** Fade the screen to black (true) or back (false) around a level switch. */
  onFade: (on: boolean) => void;
  onPickups: (got: number, total: number) => void;
  onAstronaut: (near: boolean) => void;
};

const ISLAND = 30; // grass radius
const PAD_RADIUS = 2.6;
const ROCKET = { x: 25, z: 2 };
const BOARD = { x: 19.5, z: 2 };

const specs = {
  car: { max: 14, accel: 22, radius: 1.1, zoom: 1 },
  robot: { max: 6.5, accel: 30, radius: 0.8, zoom: 0.8 },
  rover: { max: 10, accel: 14, radius: 1.3, zoom: 1.1 },
};
type Drive = keyof typeof specs;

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

/** The island: CV signs, trees that wobble when hit, pushable props, stars and the space center. */
function buildEarth({ shadows, lowPower }: { shadows: boolean; lowPower: boolean }) {
  const scene = new Scene();
  const sky = "#bfe3f7";
  scene.background = new Color(sky);
  const fog = new Fog(sky, 45, 100);
  scene.fog = fog;

  const hemi = new HemisphereLight("#e0f2fe", "#4d7c0f", 1.4);
  scene.add(hemi);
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
  const cast = (o: Object3D) => castShadows(o, shadows);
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
  const waterMat = new MeshStandardMaterial({ color: "#38bdf8", roughness: 0.3 });
  const water = new Mesh(new PlaneGeometry(260, 260), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.06;
  scene.add(water);
  const foamMat = new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6 });
  const foam = new Mesh(new RingGeometry(33.6, 34.4, 96), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -0.04;
  scene.add(foam);
  flatDisc(34, "#f1dca7", -0.02);
  const grassMat = flatDisc(ISLAND, "#7cc35a", 0).material as MeshStandardMaterial;

  // dirt paths from the spawn point to every sign and the space center
  const pathMat = new MeshStandardMaterial({ color: "#c8a268", roughness: 1 });
  const path = (x: number, z: number, x0 = 0, z0 = 0) => {
    const dx = x - x0;
    const dz = z - z0;
    const p = receive(new Mesh(new PlaneGeometry(2.2, Math.hypot(dx, dz)), pathMat));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = -Math.atan2(dx, -dz);
    p.position.set((x + x0) / 2, 0.01, (z + z0) / 2);
    scene.add(p);
  };
  for (const s of stations) path(s.x, s.z);
  path(BOARD.x, BOARD.z, 0, BOARD.z);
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
    const sign = buildSign(s.label, s.color, s.x, s.z - PAD_RADIUS - 0.5, statics);
    cast(sign);
    scene.add(sign);
  }

  // ---- space center: launch pad, rocket, gantry tower, boarding ring ----
  const launchPad = receive(new Mesh(new CylinderGeometry(4, 4.2, 0.2, 32), flat("#9ca3af")));
  launchPad.position.set(ROCKET.x, 0.1, ROCKET.z);
  scene.add(launchPad);
  const rocket = buildRocket();
  rocket.group.position.set(ROCKET.x, 0, ROCKET.z);
  cast(rocket.group);
  scene.add(rocket.group);
  const tower = new Group();
  const steel = flat("#f97316");
  for (const [tx, tz] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ])
    tower.add(box(0.14, 9, 0.14, steel, tx, 4.5, tz));
  for (let y = 1; y < 9; y += 1.5) tower.add(box(1.1, 0.1, 1.1, steel, 0, y, 0));
  tower.add(box(1.4, 0.12, 0.2, steel, -1, 6.5, 0));
  tower.position.set(ROCKET.x + 2.3, 0, ROCKET.z - 0.6);
  cast(tower);
  scene.add(tower);
  statics.push({ x: ROCKET.x, z: ROCKET.z, r: 1.4 }, { x: tower.position.x, z: tower.position.z, r: 0.9 });
  const padMat = new MeshBasicMaterial({ color: "#f97316", transparent: true, opacity: 0.8 });
  const boardRing = new Mesh(new RingGeometry(1.4, 1.7, 40), padMat);
  boardRing.rotation.x = -Math.PI / 2;
  boardRing.position.set(BOARD.x, 0.05, BOARD.z);
  scene.add(boardRing);
  const scSign = buildSign("Space Center", "#ea580c", BOARD.x + 0.5, BOARD.z - 3.2, statics);
  cast(scSign);
  scene.add(scSign);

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
    if (Math.hypot(x - ROCKET.x + 2, z - ROCKET.z) < 7.5 + margin) return false;
    if (distToSegment(x, z, 0, BOARD.z, BOARD.x, BOARD.z) < 1.3 + margin) return false;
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

  type Tree = {
    x: number;
    z: number;
    s: number;
    pine: boolean;
    rot: number;
    /** index into the pine or round crown meshes */
    k: number;
    wob: number;
    t: number;
    ax: number;
    az: number;
  };
  const trees: Tree[] = [];
  const treeCount = lowPower ? 45 : 70;
  for (let tries = 0; trees.length < treeCount && tries < 3000; tries++) {
    const [x, z] = randomSpot(6, ISLAND - 2);
    if (!isClear(x, z, 1.2) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) continue;
    trees.push({ x, z, s: 0.8 + rand() * 0.6, pine: rand() < 0.55, rot: 0, k: 0, wob: 0, t: 0, ax: 0, az: 0 });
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
    // ramming a tree makes it sway away from the player
    statics.push({
      x: t.x,
      z: t.z,
      r: 0.45 * t.s,
      hit: (nx, nz, strength) => {
        if (strength < 1.5) return;
        t.wob = Math.min(0.3, Math.max(t.wob, strength * 0.025));
        t.t = 0;
        t.ax = -nz;
        t.az = nx;
      },
    });
  });
  pines.forEach((t, i) => {
    t.rot = rand() * 6;
    t.k = i;
    place(pineLow, i, t.x, 0, t.z, t.s, t.rot);
    place(pineTop, i, t.x, 0, t.z, t.s, t.rot);
    color.setHSL(0.36 + rand() * 0.04, 0.45, 0.28 + rand() * 0.08);
    pineLow.setColorAt(i, color);
    pineTop.setColorAt(i, color);
  });
  rounds.forEach((t, i) => {
    t.rot = rand() * 6;
    t.k = i;
    place(roundTop, i, t.x, 0, t.z, t.s, t.rot);
    color.setHSL(0.24 + rand() * 0.08, 0.5, 0.42 + rand() * 0.1);
    roundTop.setColorAt(i, color);
  });
  const tilt = new Quaternion();
  const yaw = new Quaternion();
  const axis = new Vector3();
  const up = new Vector3(0, 1, 0);
  const pose = (m: InstancedMesh, i: number, t: Tree, rot: number) => {
    yaw.setFromAxisAngle(up, rot);
    dummy.quaternion.multiplyQuaternions(tilt, yaw);
    dummy.position.set(t.x, 0, t.z);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    m.instanceMatrix.needsUpdate = true;
  };
  const swayTrees = (dt: number) => {
    trees.forEach((t, i) => {
      if (t.wob === 0) return;
      t.t += dt;
      t.wob *= Math.exp(-2.2 * dt);
      if (t.wob < 0.002) t.wob = 0;
      tilt.setFromAxisAngle(axis.set(t.ax, 0, t.az), t.wob * Math.sin(t.t * 13));
      pose(trunks, i, t, 0);
      if (t.pine) {
        pose(pineLow, t.k, t, t.rot);
        pose(pineTop, t.k, t, t.rot);
      } else pose(roundTop, t.k, t, t.rot);
    });
  };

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
    cast(mesh);
    scene.add(mesh);
    const r = ball ? 0.6 : 0.62;
    const y0 = ball ? 0.6 : 0.5;
    bodies.push({ mesh, shadow: makeShadow(ball ? 1.6 : 1.8), x, z, y0, vx: 0, vz: 0, r, spin: 0, ball });
  });

  // ---- stars to collect ----
  const pickups: Pickup[] = [];
  const starGeo = new OctahedronGeometry(0.42, 0);
  const starMat = flat("#fbbf24", { emissive: "#f59e0b", emissiveIntensity: 0.7, roughness: 0.3 });
  for (let tries = 0; pickups.length < 10 && tries < 2000; tries++) {
    const [x, z] = randomSpot(7, ISLAND - 2);
    if (!isClear(x, z, 0) || statics.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.2)) continue;
    if (pickups.some((p) => Math.hypot(p.x - x, p.z - z) < 8)) continue;
    const mesh = new Mesh(starGeo, starMat);
    mesh.scale.y = 1.4;
    mesh.position.set(x, 1.1, z);
    scene.add(mesh);
    pickups.push({ mesh, x, z, y: 1.1, taken: false });
  }

  // ---- cute critters ----
  const kinds: Kind[] = ["hamster", "hamster", "hamster", "hamster", "hamster", "bunny", "bunny", "bunny", "chick", "chick", "chick", "chick"];
  const critterSpots: { kind: Kind; x: number; z: number }[] = [];
  for (let tries = 0; critterSpots.length < kinds.length && tries < 2000; tries++) {
    const [x, z] = randomSpot(5, ISLAND - 4);
    if (statics.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1)) continue;
    critterSpots.push({ kind: kinds[critterSpots.length], x, z });
  }
  const animals = addAnimals(scene, critterSpots, { statics, radius: ISLAND - 1, shadows, rand });

  // ---- street lamps that glow at night ----
  const bulbMat = flat("#fde68a", { emissive: "#fbbf24", emissiveIntensity: 0 });
  const poleMat = flat("#3f3f46");
  const bulbGeo = new IcosahedronGeometry(0.25, 1);
  for (const [x, z] of [
    [0, 6.6],
    [-4.6, 2],
    [9, 3.7],
    [16, 3.7],
  ]) {
    const lamp = new Group();
    lamp.add(box(0.14, 2.6, 0.14, poleMat, 0, 1.3, 0));
    const bulb = new Mesh(bulbGeo, bulbMat);
    bulb.position.y = 2.7;
    lamp.add(bulb);
    lamp.position.set(x, 0, z);
    cast(lamp);
    scene.add(lamp);
    statics.push({ x, z, r: 0.25 });
  }

  // ---- night sky ----
  const nightStars: number[] = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2;
    const u = 0.15 + Math.random() * 0.85;
    const s = Math.sqrt(1 - u * u);
    nightStars.push(Math.cos(a) * s * 95, u * 95, Math.sin(a) * s * 95);
  }
  const starsGeo = new BufferGeometry();
  starsGeo.setAttribute("position", new BufferAttribute(new Float32Array(nightStars), 3));
  const skyStarMat = new PointsMaterial({ color: "#ffffff", size: 1.6, sizeAttenuation: false, transparent: true, fog: false });
  const skyStars = new Points(starsGeo, skyStarMat);
  scene.add(skyStars);

  // ---- rain and snow: a box of particles that follows the player ----
  const DROPS = lowPower ? 600 : 1400;
  const drops = Array.from({ length: DROPS }, () => [Math.random() * 50 - 25, Math.random() * 22, Math.random() * 50 - 25]);
  const rainGeo = new BufferGeometry();
  rainGeo.setAttribute("position", new BufferAttribute(new Float32Array(DROPS * 6), 3));
  const rain = new LineSegments(rainGeo, new LineBasicMaterial({ color: "#c7d2fe", transparent: true, opacity: 0.5 }));
  const snowGeo = new BufferGeometry();
  snowGeo.setAttribute("position", new BufferAttribute(new Float32Array(DROPS * 3), 3));
  const snow = new Points(snowGeo, new PointsMaterial({ color: "#ffffff", size: 0.2 }));
  for (const p of [rain, snow]) {
    p.frustumCulled = false;
    p.visible = false;
    scene.add(p);
  }
  const fall = (dt: number, t: number, px: number, pz: number) => {
    const isRain = rain.visible;
    const pts = isRain ? rain : snow;
    const arr = pts.geometry.attributes.position.array as Float32Array;
    const wind = Math.min(6, (weather?.wind ?? 0) / 8);
    const speed = isRain ? 24 : 2.2;
    drops.forEach((d, i) => {
      d[1] -= speed * dt;
      d[0] += wind * dt * (isRain ? 1 : 0.4);
      if (d[1] < 0) {
        d[1] += 22;
        d[0] = Math.random() * 50 - 25;
      }
      if (d[0] > 25) d[0] -= 50;
      if (isRain) {
        arr.set([d[0], d[1], d[2], d[0] - wind * 0.03, d[1] + 0.7, d[2]], i * 6);
      } else arr.set([d[0] + Math.sin(t + i) * 0.3, d[1], d[2]], i * 3);
    });
    pts.geometry.attributes.position.needsUpdate = true;
    pts.position.set(px, 0, pz);
  };

  // ---- day/night from the visitor's clock (and local sunrise/sunset when known) ----
  let weather: Weather | null = null;
  const env = { night: 0, hemi: 1.4, flash: 0, nextFlash: 2, timer: 0 };
  const C = {
    day: new Color("#bfe3f7"),
    night: new Color("#0b1230"),
    dusk: new Color("#f4a582"),
    greyDay: new Color("#a3acb9"),
    greyNight: new Color("#1c2230"),
    water: new Color("#38bdf8"),
    waterNight: new Color("#0c2a4a"),
    sunWarm: new Color("#ffb070"),
    sunDay: new Color("#fff7e6"),
    moon: new Color("#9db4ff"),
    hemiDay: new Color("#e0f2fe"),
    hemiNight: new Color("#3b4a7a"),
    groundDay: new Color("#4d7c0f"),
    groundNight: new Color("#1a2e0a"),
    cloud: new Color("#ffffff"),
    grass: new Color("#7cc35a"),
    snowy: new Color("#e8eef5"),
    storm: new Color("#6b7280"),
  };
  const overcast: Record<WeatherKind, number> = { clear: 0, cloudy: 0.45, fog: 0.55, rain: 0.7, snow: 0.6, storm: 0.85 };
  const fogRange: Record<WeatherKind, [number, number]> = {
    clear: [45, 100],
    cloudy: [40, 95],
    fog: [6, 40],
    rain: [22, 70],
    snow: [18, 65],
    storm: [18, 60],
  };
  const light = new Vector3(-12, 25, 10);
  const updateSky = () => {
    const now = Date.now();
    const DAY = 864e5;
    let rise: number;
    let len: number;
    if (weather?.sunrise && weather.sunset && weather.sunset > weather.sunrise) {
      rise = weather.sunrise * 1000;
      len = (weather.sunset - weather.sunrise) * 1000;
    } else {
      const d = new Date(now);
      d.setHours(6, 0, 0, 0);
      rise = +d;
      len = 12 * 3600e3;
    }
    const since = (((now - rise) % DAY) + DAY) % DAY;
    const isDay = since < len;
    const p = isDay ? since / len : (since - len) / (DAY - len);
    const elev = (isDay ? 1 : -1) * Math.sin(p * Math.PI);
    const lin = Math.min(1, Math.max(0, (elev + 0.08) / 0.3));
    const d = lin * lin * (3 - 2 * lin);
    const kind = weather?.kind ?? "clear";
    const c = overcast[kind];
    env.night = 1 - d;

    const sky = scene.background as Color;
    sky.copy(C.night).lerp(C.day, d).lerp(C.dusk, Math.max(0, 1 - Math.abs(elev) / 0.18) * 0.5 * (1 - c));
    sky.lerp(C.greyNight.clone().lerp(C.greyDay, d), c);
    fog.color.copy(sky);
    [fog.near, fog.far] = fogRange[kind];
    if (isDay) {
      sun.color.copy(C.sunWarm).lerp(C.sunDay, Math.min(1, elev / 0.4));
      sun.intensity = 2.2 * Math.min(1, elev / 0.2 + 0.15) * (1 - c * 0.6);
      light.set(-Math.cos(p * Math.PI) * 22, 6 + elev * 22, 10);
    } else {
      sun.color.copy(C.moon);
      sun.intensity = 0.5 * (1 - c * 0.6);
      light.set(Math.cos(p * Math.PI) * 18, 8 - elev * 20, -6);
    }
    env.hemi = (0.3 + 1.1 * d) * (1 - c * 0.25);
    hemi.color.copy(C.hemiNight).lerp(C.hemiDay, d);
    hemi.groundColor.copy(C.groundNight).lerp(C.groundDay, d);
    waterMat.color.copy(C.waterNight).lerp(C.water, d);
    cloudMat.color.copy(C.cloud).lerp(C.storm, c).multiplyScalar(0.3 + 0.7 * d);
    for (const cl of clouds) cl.scale.setScalar(1 + c);
    skyStarMat.opacity = (1 - d) * (1 - c);
    skyStars.visible = skyStarMat.opacity > 0.02;
    bulbMat.emissiveIntensity = (1 - d) * 2.2;
    grassMat.color.copy(C.grass).lerp(C.snowy, kind === "snow" ? 0.6 : 0);
    rain.visible = kind === "rain" || kind === "storm";
    snow.visible = kind === "snow";
  };
  updateSky();

  const level: Level = {
    scene,
    sun,
    light,
    statics,
    bodies,
    pickups,
    radius: 31.5, // onto the beach
    gravity: 22,
    jump: 7,
    height: () => 0,
    rocket,
    pad: { ...BOARD, mat: padMat },
    tick(dt, t, player) {
      swayTrees(dt);
      animals(dt, t, player);
      for (const [i, c] of clouds.entries()) {
        c.position.x += dt * (0.4 + i * 0.05);
        if (c.position.x > 55) c.position.x = -55;
      }
      foamMat.opacity = 0.45 + Math.sin(t * 0.8) * 0.15;

      env.timer -= dt;
      if (env.timer <= 0) {
        env.timer = 5;
        updateSky();
      }
      if (rain.visible || snow.visible) fall(dt, t, player.x, player.z);
      // thunderstorms: the odd lightning flash
      if (weather?.kind === "storm") {
        env.nextFlash -= dt;
        if (env.nextFlash < 0) {
          env.flash = 1;
          env.nextFlash = 3 + Math.random() * 7;
        }
      }
      env.flash *= Math.exp(-10 * dt);
      hemi.intensity = env.hemi + env.flash * 3;
    },
  };
  return {
    level,
    ringMats,
    makeShadow,
    night: () => env.night,
    setWeather(w: Weather) {
      weather = w;
      updateSky();
    },
  };
}

export function createWorld(canvas: HTMLCanvasElement, { lowPower, ...events }: WorldEvents & { lowPower: boolean }) {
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
  const camera = new PerspectiveCamera(45, 1, 0.1, 220);
  const aim = new PerspectiveCamera();

  const earth = buildEarth({ shadows, lowPower });
  const moon = buildMoon({ shadows, lowPower, onAstronaut: events.onAstronaut });
  const levels: Record<LevelId, Level> = { earth: earth.level, moon };
  let levelId: LevelId = "earth";
  let lvl = levels.earth;

  // ---- vehicles: car / robot on the island, rover on the moon ----
  const car = buildCar();
  const robot = buildRobot();
  const rover = buildRover();
  for (const v of [car, robot, rover]) {
    castShadows(v.group, shadows);
    v.group.rotation.order = "YXZ";
  }
  earth.level.scene.add(car.group, robot.group);
  moon.scene.add(rover.group);
  const vehicleShadow = earth.makeShadow(3);
  let earthVehicle: Vehicle = "car";
  let vehicle: Drive = "car";
  const state = { x: 0, z: 2, y: 0, vy: 0, air: false, heading: Math.PI, speed: 0, steer: 0, walk: 0 };

  // smoke puffs for launches and landings
  const puffGeo = new IcosahedronGeometry(0.8, 0);
  const puffs = Array.from({ length: 16 }, () => {
    const m = new Mesh(puffGeo, new MeshBasicMaterial({ color: "#e5e7eb", transparent: true, opacity: 0 }));
    m.visible = false;
    return { m, vx: 0, vz: 0, life: 0 };
  });
  let nextPuff = 0;
  const emitPuff = () => {
    const p = puffs[nextPuff++ % puffs.length];
    const r = lvl.rocket.group.position;
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 3;
    lvl.scene.add(p.m);
    p.m.visible = true;
    p.m.position.set(r.x, lvl.height(r.x, r.z) + 0.4, r.z);
    p.vx = Math.cos(a) * sp;
    p.vz = Math.sin(a) * sp;
    p.life = 1;
  };

  // ---- loop ----
  const input: Input = { x: 0, y: 0 };
  let active = true;
  let raf = 0;
  let last = performance.now();
  let current: StationId | null = null;
  let onPad = false;
  let phase: "play" | "launch" | "land" = "play";
  let phaseT = 0;
  let faded = false;
  const camOffset = new Vector3();
  const frameShift = new Vector3();
  const desired = new Vector3();
  const look = new Vector3();
  const tmp = new Vector3();
  let aspect = 1;

  const showVehicle = () => {
    const play = phase === "play";
    car.group.visible = play && vehicle === "car";
    robot.group.visible = play && vehicle === "robot";
    rover.group.visible = play && vehicle === "rover";
    if (vehicleShadow) vehicleShadow.visible = play;
  };
  const updateCamOffset = () => {
    const zoom = (aspect < 1 ? 1.25 : 1) * specs[vehicle].zoom;
    camOffset.set(0, 15 * zoom, 13 * zoom);
  };
  const emitPickups = () => events.onPickups(lvl.pickups.filter((p) => p.taken).length, lvl.pickups.length);
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = camera.aspect = w / h;
    camera.fov = aspect < 1 ? 60 : 45;
    camera.updateProjectionMatrix();
    // keep the vehicle clear of the hero card: a little right on wide screens, a little lower on tall ones
    if (aspect > 1.2) frameShift.set(-3, 0, -1);
    else frameShift.set(0, 0, -4);
    updateCamOffset();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  /** Push a circle out of the first static obstacle it overlaps; returns that obstacle and the contact normal. */
  const collideStatic = (b: { x: number; z: number }, r: number) => {
    for (const o of lvl.statics) {
      const dx = b.x - o.x;
      const dz = b.z - o.z;
      const dist = Math.hypot(dx, dz);
      const min = o.r + r;
      if (dist < min && dist > 0) {
        b.x = o.x + (dx / dist) * min;
        b.z = o.z + (dz / dist) * min;
        return { o, nx: dx / dist, nz: dz / dist };
      }
    }
    return null;
  };

  const switchLevel = () => {
    lvl.rocket.group.position.y = 0;
    lvl.rocket.flame.visible = false;
    for (const p of puffs) p.m.visible = false;
    levelId = levelId === "earth" ? "moon" : "earth";
    lvl = levels[levelId];
    vehicle = levelId === "moon" ? "rover" : earthVehicle;
    state.x = lvl.pad.x - 3; // step off the boarding ring
    state.z = lvl.pad.z;
    state.y = lvl.height(state.x, state.z);
    state.vy = 0;
    state.air = false;
    state.speed = 0;
    state.heading = -Math.PI / 2; // facing away from the rocket
    phase = "land";
    phaseT = 0;
    lvl.rocket.group.position.y = 24;
    lvl.rocket.flame.visible = true;
    updateCamOffset();
    showVehicle();
    rocketCam(1);
    events.onLevel(levelId);
    emitPickups();
  };

  const rocketCam = (k: number) => {
    const r = lvl.rocket.group.position;
    const base = lvl.height(r.x, r.z);
    desired.set(r.x - 4, base + Math.max(4, r.y * 0.6 + 4), r.z + 18 * (aspect < 1 ? 1.4 : 1));
    look.set(r.x, r.y + 4, r.z);
    camera.position.lerp(desired, k);
  };

  const flicker = (t: number) => {
    const f = lvl.rocket.flame;
    f.scale.set(1, 0.85 + Math.sin(t * 40) * 0.15 + Math.random() * 0.1, 1);
  };

  const step = (dt: number, t: number) => {
    lvl.tick(dt, t, { x: state.x, z: state.z, speed: phase === "play" ? state.speed : 0 });
    car.lamp.emissiveIntensity = 0.6 + earth.night() * 2;

    for (const p of puffs) {
      if (!p.m.visible) continue;
      p.life -= dt * 0.6;
      if (p.life <= 0) {
        p.m.visible = false;
        continue;
      }
      p.m.position.x += p.vx * dt;
      p.m.position.z += p.vz * dt;
      p.m.position.y += dt * 0.6;
      p.m.scale.setScalar(1 + (1 - p.life) * 2.5);
      (p.m.material as MeshBasicMaterial).opacity = p.life * 0.8;
    }
    for (const [i, p] of lvl.pickups.entries()) {
      if (p.taken) continue;
      p.mesh.rotation.y += dt * 2;
      p.mesh.position.y = p.y + Math.sin(t * 2 + i) * 0.15;
    }
    lvl.pad.mat.opacity = onPad ? 1 : 0.55 + Math.sin(t * 3) * 0.3;

    if (phase === "launch") {
      phaseT += dt;
      const r = lvl.rocket;
      r.flame.visible = true;
      flicker(t);
      r.group.position.y = Math.max(0, phaseT - 0.8) ** 2 * 2.4;
      if (phaseT < 2.2 && Math.random() < dt * 30) emitPuff();
      if (phaseT > 2.6 && !faded) {
        faded = true;
        events.onFade(true);
      }
      rocketCam(1 - Math.exp(-2.5 * dt));
      const shake = phaseT < 2.5 ? 0.12 : 0;
      look.x += (Math.random() - 0.5) * shake;
      look.y += (Math.random() - 0.5) * shake;
      if (phaseT > 3.4) switchLevel();
    } else if (phase === "land") {
      phaseT += dt;
      const r = lvl.rocket;
      const p = Math.min(1, phaseT / 2.8);
      r.group.position.y = 24 * (1 - p) ** 2;
      r.flame.visible = p < 1;
      flicker(t);
      if (r.group.position.y < 3 && p < 1 && Math.random() < dt * 25) emitPuff();
      if (faded && phaseT > 0.2) {
        faded = false;
        events.onFade(false);
      }
      rocketCam(1 - Math.exp(-2.5 * dt));
      if (phaseT > 3.3) {
        phase = "play";
        showVehicle();
      }
    } else {
      play(dt, t);
    }

    // the shadow camera follows the player
    lvl.sun.position.set(state.x, 0, state.z).add(lvl.light);
    lvl.sun.target.position.set(state.x, 0, state.z);

    aim.position.copy(camera.position);
    aim.lookAt(look);
    camera.quaternion.slerp(aim.quaternion, 1 - Math.exp(-6 * dt));
  };

  const play = (dt: number, t: number) => {
    const spec = specs[vehicle];
    const wheeled = vehicle !== "robot";
    state.speed += input.y * spec.accel * dt;
    state.speed *= Math.exp(-(input.y === 0 ? 3 : 0.9) * dt);
    state.speed = Math.max(-spec.max * 0.5, Math.min(spec.max, state.speed));
    state.steer += (input.x - state.steer) * Math.min(1, dt * 10);
    if (wheeled) state.heading -= state.steer * 2.6 * dt * Math.max(-1, Math.min(1, state.speed / 4));
    else state.heading -= state.steer * 3 * dt; // robots turn on the spot
    const fx = Math.sin(state.heading);
    const fz = Math.cos(state.heading);
    state.x += fx * state.speed * dt;
    state.z += fz * state.speed * dt;

    const d = Math.hypot(state.x, state.z);
    if (d > lvl.radius - spec.radius) {
      const s = (lvl.radius - spec.radius) / d;
      state.x *= s;
      state.z *= s;
      state.speed *= -0.3;
    }
    const contact = collideStatic(state, spec.radius);
    if (contact) {
      contact.o.hit?.(contact.nx, contact.nz, Math.abs(state.speed));
      state.speed *= wheeled ? -0.3 : 0;
    }

    // vertical: follow the ground, fly off ridges, fall with the level's gravity
    const gy = lvl.height(state.x, state.z);
    if (state.air) {
      state.vy -= lvl.gravity * dt;
      state.y += state.vy * dt;
      if (state.y <= gy) {
        state.y = gy;
        state.vy = 0;
        state.air = false;
      }
    } else if (gy < state.y - 0.03 && state.vy > 1) {
      state.air = true;
    } else {
      state.vy = Math.min(12, (gy - state.y) / dt);
      state.y = gy;
    }

    // props: pushed by the vehicle, bounce off each other and the scenery
    const cvx = fx * state.speed;
    const cvz = fz * state.speed;
    const bodies = lvl.bodies;
    for (const b of bodies) {
      const dx = b.x - state.x;
      const dz = b.z - state.z;
      const dist = Math.hypot(dx, dz);
      const min = b.r + spec.radius;
      if (dist < min && dist > 0 && state.y - lvl.height(b.x, b.z) < b.y0 + b.r) {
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
      if (bd > lvl.radius - b.r) {
        const nx = b.x / bd;
        const nz = b.z / bd;
        b.x = nx * (lvl.radius - b.r);
        b.z = nz * (lvl.radius - b.r);
        const vn = b.vx * nx + b.vz * nz;
        b.vx -= 1.6 * vn * nx;
        b.vz -= 1.6 * vn * nz;
      }
      const n = collideStatic(b, b.r);
      if (n) {
        const vn = b.vx * n.nx + b.vz * n.nz;
        if (vn < 0) {
          b.vx -= 1.6 * vn * n.nx;
          b.vz -= 1.6 * vn * n.nz;
        }
      }
      const speed = Math.hypot(b.vx, b.vz);
      if (b.ball && speed > 0.001) {
        tmp.set(b.vz / speed, 0, -b.vx / speed);
        b.mesh.rotateOnWorldAxis(tmp, (speed * dt) / b.r);
      } else {
        b.mesh.rotation.y += b.spin * dt;
      }
      b.mesh.position.set(b.x, lvl.height(b.x, b.z) + b.y0, b.z);
      b.shadow?.position.set(b.x, 0.04, b.z);
    }

    // animate the active vehicle
    const g = vehicle === "car" ? car.group : vehicle === "robot" ? robot.group : rover.group;
    g.position.set(state.x, state.y, state.z);
    g.rotation.y = state.heading;
    let pitch = 0;
    let roll = 0;
    if (!state.air && vehicle === "rover") {
      const h = lvl.height;
      pitch = Math.atan((h(state.x + fx, state.z + fz) - h(state.x - fx, state.z - fz)) / 2);
      roll = Math.atan((h(state.x + fz, state.z - fx) - h(state.x - fz, state.z + fx)) / 2);
    }
    const k = 1 - Math.exp(-10 * dt);
    g.rotation.x += (-pitch - g.rotation.x) * k;
    g.rotation.z += (roll - g.rotation.z) * k;
    const moving = Math.min(1, Math.abs(state.speed) / 3);
    if (wheeled) {
      const v = vehicle === "car" ? car : rover;
      v.body.rotation.z = -state.steer * state.speed * 0.008;
      v.body.rotation.x = -input.y * 0.04;
      v.body.position.y = Math.sin(t * 18) * 0.012 * moving;
      for (const w of v.wheels) w.rotation.x += (state.speed * dt) / v.wheelR;
      for (const p of v.frontPivots) p.rotation.y = -state.steer * 0.45;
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
    if (vehicleShadow) {
      vehicleShadow.position.set(state.x, 0.04, state.z);
      vehicleShadow.scale.setScalar(3 / (1 + state.y * 0.3));
    }

    // pickups
    let got = false;
    for (const p of lvl.pickups) {
      if (p.taken || Math.hypot(p.x - state.x, p.z - state.z) > spec.radius + 0.7) continue;
      if (Math.abs(state.y + 1 - p.y) > 2) continue;
      p.taken = true;
      p.mesh.visible = false;
      got = true;
    }
    if (got) emitPickups();

    // CV stations (island only)
    if (lvl === earth.level) {
      let hit: StationId | null = null;
      stations.forEach((s, i) => {
        const inside = Math.hypot(state.x - s.x, state.z - s.z) < PAD_RADIUS;
        if (inside) hit = s.id;
        earth.ringMats[i].opacity = inside ? 1 : 0.55 + Math.sin(t * 2.5 + i) * 0.25;
      });
      if (hit !== current) {
        current = hit;
        events.onStation(hit);
      }
    }

    const pad = Math.hypot(state.x - lvl.pad.x, state.z - lvl.pad.z) < 1.8 && !state.air;
    if (pad !== onPad) {
      onPad = pad;
      events.onBoard(pad);
    }

    desired.set(state.x, state.y, state.z).add(frameShift).add(camOffset);
    camera.position.lerp(desired, 1 - Math.exp(-4 * dt));
    look.copy(camera.position).sub(camOffset);
  };

  camera.position.set(state.x, 0, state.z).add(frameShift).add(camOffset);
  camera.lookAt(look.copy(camera.position).sub(camOffset));
  showVehicle();
  emitPickups();

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    step(dt, now / 1000);
    renderer.render(lvl.scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    input,
    setVehicle(v: Vehicle) {
      earthVehicle = v;
      if (levelId !== "earth" || v === vehicle) return;
      vehicle = v;
      state.speed = 0;
      showVehicle();
      updateCamOffset();
    },
    setWeather: earth.setWeather,
    jump() {
      if (phase !== "play" || state.air) return;
      state.air = true;
      state.vy = lvl.jump;
    },
    /** Board the rocket on the current pad and fly to the other world. */
    launch() {
      if (phase !== "play" || !onPad) return;
      phase = "launch";
      phaseT = 0;
      onPad = false;
      events.onBoard(false);
      if (current) {
        current = null;
        events.onStation(null);
      }
      input.x = input.y = 0;
      state.speed = 0;
      showVehicle();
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
      for (const p of puffs) p.m.removeFromParent();
      puffGeo.dispose();
      for (const p of puffs) (p.m.material as Material).dispose();
      for (const l of Object.values(levels))
        l.scene.traverse((o) => {
          if (o instanceof Mesh || o instanceof InstancedMesh) {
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
