import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import { box, buildRocket, buildSign, castShadows, flat, rng, type Body, type Circle, type Level, type Pickup } from "./parts";

const RADIUS = 38; // drivable radius

/** Moon level: cratered low-poly terrain with low gravity, boulders and crystals to collect. */
export function buildMoon({ shadows, lowPower }: { shadows: boolean; lowPower: boolean }): Level {
  const rand = rng(42);
  const scene = new Scene();
  const space = "#05060f";
  scene.background = new Color(space);
  scene.fog = new Fog(space, 70, 150);

  scene.add(new HemisphereLight("#cbd5e1", "#1e1b2e", 0.35));
  const sun = new DirectionalLight("#ffffff", 2.3);
  sun.position.set(15, 22, 8);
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
    sun.shadow.normalBias = 0.05;
  }

  // ---- terrain ----
  const rocketPos = { x: 4, z: 0 };
  const pad = { x: -1, z: 0 };
  const craters: { x: number; z: number; r: number; d: number }[] = [];
  for (let tries = 0; craters.length < 14 && tries < 500; tries++) {
    const a = rand() * Math.PI * 2;
    const dist = 9 + rand() * 25;
    const r = 2.5 + rand() * 4.5;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (Math.hypot(x - 1.5, z) < r + 8 || dist + r > RADIUS - 1) continue;
    if (craters.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 1)) continue;
    craters.push({ x, z, r, d: r * (0.25 + rand() * 0.12) });
  }
  const height = (x: number, z: number) => {
    const dist = Math.hypot(x, z);
    let h = 0.35 * Math.sin(x * 0.31) * Math.cos(z * 0.27) * Math.min(1, Math.max(0, dist - 8) / 8);
    for (const c of craters) {
      const d = Math.hypot(x - c.x, z - c.z) / c.r;
      if (d < 1) h -= c.d * (1 - d * d);
      if (d < 1.6) h += c.d * 0.45 * Math.exp(-(((d - 1) / 0.22) ** 2));
    }
    if (dist > RADIUS - 2) h += (dist - RADIUS + 2) ** 2 * 0.35;
    return h;
  };

  const seg = lowPower ? 80 : 120;
  const geo = new PlaneGeometry(120, 120, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const col = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = height(x, z);
    pos.setY(i, h);
    col.setHSL(0.62, 0.05, Math.min(0.75, 0.42 + h * 0.05 + (rand() - 0.5) * 0.05));
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  ground.receiveShadow = shadows;
  scene.add(ground);

  // ---- sky: stars and the Earth ----
  const starPos: number[] = [];
  for (let i = 0; i < 1400; i++) {
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    starPos.push(Math.cos(a) * s * 110, Math.abs(u) * 110 - 5, Math.sin(a) * s * 110);
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute("position", new Float32BufferAttribute(starPos, 3));
  const stars = new Points(starGeo, new PointsMaterial({ color: "#ffffff", size: 1.6, sizeAttenuation: false, fog: false }));
  scene.add(stars);

  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 3 ? "#16a34a" : "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(rand() * 256, 15 + rand() * 98, 6 + rand() * 20, 4 + rand() * 10, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const earthTex = new CanvasTexture(c);
  earthTex.colorSpace = SRGBColorSpace;
  const earth = new Mesh(new SphereGeometry(7, 32, 20), new MeshBasicMaterial({ map: earthTex, fog: false }));
  earth.position.set(-30, 32, -85);
  scene.add(earth);

  // ---- base: landing pad, boarding ring, flag, sign ----
  const statics: Circle[] = [];
  const landing = new Mesh(new CircleGeometry(3, 32), flat("#6b7280"));
  landing.rotation.x = -Math.PI / 2;
  landing.position.set(rocketPos.x, 0.03, rocketPos.z);
  landing.receiveShadow = shadows;
  scene.add(landing);
  const padMat = new MeshBasicMaterial({ color: "#f97316", transparent: true, opacity: 0.8 });
  const ring = new Mesh(new RingGeometry(1.4, 1.7, 40), padMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pad.x, 0.05, pad.z);
  scene.add(ring);

  const rocket = buildRocket();
  rocket.group.position.set(rocketPos.x, 0, rocketPos.z);
  castShadows(rocket.group, shadows);
  scene.add(rocket.group);
  statics.push({ x: rocketPos.x, z: rocketPos.z, r: 1.4 });

  const flag = box(0.08, 2.6, 0.08, flat("#d4d4d8"), -6, 1.3, -3.5);
  const cloth = box(1.3, 0.8, 0.03, flat("#8b5cf6", { emissive: "#7c3aed", emissiveIntensity: 0.3 }), -5.3, 2.2, -3.5);
  castShadows(flag, shadows);
  castShadows(cloth, shadows);
  scene.add(flag, cloth);
  statics.push({ x: -6, z: -3.5, r: 0.3 });

  const sign = buildSign("Moon Base", "#475569", -1, -2.4, statics);
  castShadows(sign, shadows);
  scene.add(sign);

  // ---- boulders (fixed) and moon rocks (pushable) ----
  const boulderGeo = new DodecahedronGeometry(1, 0);
  const boulderMat = flat("#71717a");
  const free = (x: number, z: number, m: number) =>
    Math.hypot(x - 1.5, z) > 7 + m && statics.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + m + 1);
  for (let n = 0, tries = 0; n < 12 && tries < 1000; tries++) {
    const a = rand() * Math.PI * 2;
    const d = 8 + rand() * 28;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const s = 0.8 + rand() * 1.2;
    if (!free(x, z, s)) continue;
    const b = new Mesh(boulderGeo, boulderMat);
    b.scale.set(s, s * 0.7, s);
    b.rotation.y = rand() * 6;
    b.position.set(x, height(x, z) + s * 0.25, z);
    castShadows(b, shadows);
    scene.add(b);
    statics.push({ x, z, r: s * 0.95 });
    n++;
  }

  const bodies: Body[] = [];
  const rockGeo = new IcosahedronGeometry(0.55, 0);
  const rockMat = flat("#a1a1aa");
  for (const [x, z] of [
    [-6, 5],
    [-7, 6.2],
    [7, 7],
    [9, -6],
    [-8, -7],
    [0, 10],
  ]) {
    const mesh = new Mesh(rockGeo, rockMat);
    castShadows(mesh, shadows);
    scene.add(mesh);
    bodies.push({ mesh, x, z, y0: 0.45, vx: 0, vz: 0, r: 0.55, spin: 0, ball: true });
  }

  // ---- crystals to collect: some sit in crater bowls ----
  const pickups: Pickup[] = [];
  const crystalGeo = new OctahedronGeometry(0.45, 0);
  const crystalMat = flat("#67e8f9", { emissive: "#06b6d4", emissiveIntensity: 0.8, roughness: 0.3 });
  const spots = craters.slice(0, 4).map((cr) => [cr.x, cr.z]);
  for (let tries = 0; spots.length < 8 && tries < 500; tries++) {
    const a = rand() * Math.PI * 2;
    const d = 8 + rand() * 26;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (free(x, z, 0.5)) spots.push([x, z]);
  }
  for (const [x, z] of spots) {
    const mesh = new Mesh(crystalGeo, crystalMat);
    mesh.scale.y = 1.5;
    const y = height(x, z) + 1.2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    pickups.push({ mesh, x, z, y, taken: false });
  }

  return {
    scene,
    sun,
    statics,
    bodies,
    pickups,
    radius: RADIUS,
    gravity: 3.2,
    jump: 4.5,
    height,
    rocket,
    pad: { ...pad, mat: padMat },
    tick(dt) {
      earth.rotation.y += dt * 0.05;
      stars.rotation.y += dt * 0.003;
    },
  };
}
