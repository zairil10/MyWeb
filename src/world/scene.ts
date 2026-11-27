import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Fog,
  GridHelper,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";

export type StationId = "about" | "experience" | "projects" | "skills" | "contact";

export const stations: { id: StationId; label: string; x: number; z: number; color: string }[] = [
  { id: "about", label: "About", x: -11, z: -6, color: "#a78bfa" },
  { id: "experience", label: "Experience", x: 11, z: -6, color: "#67e8f9" },
  { id: "projects", label: "Projects", x: 0, z: -16, color: "#e879f9" },
  { id: "skills", label: "Skills", x: -13, z: 10, color: "#34d399" },
  { id: "contact", label: "Contact", x: 13, z: 10, color: "#fbbf24" },
];

/** Steering input, each axis in [-1, 1]. Mutated by keyboard / joystick. */
export type Input = { x: number; y: number };

const WORLD_RADIUS = 30;
const PAD_RADIUS = 2.6;
const CAR_RADIUS = 1.1;

type Body = {
  mesh: Object3D;
  shadow: Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  spin: number;
  ball: boolean;
};

function labelTexture(text: string, color: string, w = 512, h = 128, size = 72) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.font = `700 ${size}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff";
  ctx.globalAlpha = 0.85;
  ctx.fillText(text, w / 2, h / 2);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.7)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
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

  const scene = new Scene();
  scene.background = new Color("#07070d");
  scene.fog = new Fog("#07070d", 28, 60);

  const camera = new PerspectiveCamera(45, 1, 0.1, 120);

  scene.add(new HemisphereLight("#b9a8ff", "#120e24", 1.6));
  const sun = new DirectionalLight("#ffffff", 1.8);
  sun.position.set(-8, 14, 6);
  scene.add(sun);

  // ground: a glowing disc with a grid, the "island"
  const ground = new Mesh(
    new CircleGeometry(WORLD_RADIUS + 2, 64),
    new MeshStandardMaterial({ color: "#14102a", roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const grid = new GridHelper((WORLD_RADIUS + 2) * 2, 32, "#3b2f6b", "#241d45");
  grid.position.y = 0.01;
  scene.add(grid);
  const rim = new Mesh(
    new RingGeometry(WORLD_RADIUS + 1.6, WORLD_RADIUS + 2, 96),
    new MeshBasicMaterial({ color: "#8b5cf6", transparent: true, opacity: 0.8 }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.02;
  scene.add(rim);

  // stars
  const starCount = lowPower ? 200 : 450;
  const pos: number[] = [];
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 35 + Math.random() * 40;
    pos.push(Math.cos(a) * d, 4 + Math.random() * 30, Math.sin(a) * d);
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  scene.add(new Points(starGeo, new PointsMaterial({ color: "#c4b5fd", size: 0.25, sizeAttenuation: true })));

  // name written on the ground at spawn
  const nameTex = labelTexture("CYRIL COSTES", "#a78bfa", 1024, 160, 120);
  const name = new Mesh(
    new PlaneGeometry(16, 2.5),
    new MeshBasicMaterial({ map: nameTex, transparent: true, depthWrite: false }),
  );
  name.rotation.x = -Math.PI / 2;
  name.position.set(0, 0.03, -4.5);
  scene.add(name);

  const shadowTex = blobTexture();
  const shadowMat = new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  const shadowGeo = new PlaneGeometry(1, 1);
  const makeShadow = (size: number) => {
    const s = new Mesh(shadowGeo, shadowMat);
    s.rotation.x = -Math.PI / 2;
    s.scale.setScalar(size);
    s.position.y = 0.04;
    scene.add(s);
    return s;
  };

  // ---- rover ----
  const car = new Group();
  const body = new Group();
  car.add(body);
  const violet = new MeshStandardMaterial({ color: "#7c3aed", roughness: 0.4, metalness: 0.2 });
  const dark = new MeshStandardMaterial({ color: "#1c1830", roughness: 0.7 });
  const glow = new MeshBasicMaterial({ color: "#67e8f9" });
  const chassis = new Mesh(new BoxGeometry(1.3, 0.45, 2.1), violet);
  chassis.position.y = 0.6;
  body.add(chassis);
  const cabin = new Mesh(new BoxGeometry(1, 0.45, 1), dark);
  cabin.position.set(0, 1.05, -0.15);
  body.add(cabin);
  for (const sx of [-0.4, 0.4]) {
    const light = new Mesh(new BoxGeometry(0.25, 0.12, 0.05), glow);
    light.position.set(sx, 0.65, 1.06);
    body.add(light);
  }
  const mast = new Mesh(new CylinderGeometry(0.03, 0.03, 0.7), dark);
  mast.position.set(0.35, 1.5, -0.5);
  body.add(mast);
  const tip = new Mesh(new SphereGeometry(0.09, 8, 8), new MeshBasicMaterial({ color: "#e879f9" }));
  tip.position.set(0.35, 1.88, -0.5);
  body.add(tip);
  // headlight beam
  const beam = new Mesh(
    new PlaneGeometry(1.6, 5),
    new MeshBasicMaterial({
      color: "#67e8f9",
      transparent: true,
      opacity: 0.08,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.05, 3.5);
  car.add(beam);

  const wheelGeo = new CylinderGeometry(0.32, 0.32, 0.28, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: Mesh[] = [];
  const frontPivots: Group[] = [];
  for (const [wx, wz] of [
    [-0.72, 0.7],
    [0.72, 0.7],
    [-0.72, -0.7],
    [0.72, -0.7],
  ]) {
    const pivot = new Group();
    pivot.position.set(wx, 0.32, wz);
    const w = new Mesh(wheelGeo, dark);
    pivot.add(w);
    car.add(pivot);
    wheels.push(w);
    if (wz > 0) frontPivots.push(pivot);
  }
  scene.add(car);
  const carShadow = makeShadow(3.2);

  const rover = { x: 0, z: 2, heading: Math.PI, speed: 0, steer: 0 };

  // ---- stations ----
  const padMats: MeshBasicMaterial[] = [];
  const labels: Mesh[] = [];
  for (const s of stations) {
    const ring = new Mesh(
      new RingGeometry(PAD_RADIUS - 0.25, PAD_RADIUS, 48),
      new MeshBasicMaterial({ color: s.color }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, 0.03, s.z);
    scene.add(ring);
    const fillMat = new MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.12, depthWrite: false });
    padMats.push(fillMat);
    const fill = new Mesh(new CircleGeometry(PAD_RADIUS - 0.25, 48), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(s.x, 0.025, s.z);
    scene.add(fill);
    const label = new Mesh(
      new PlaneGeometry(5, 1.25),
      new MeshBasicMaterial({
        map: labelTexture(s.label.toUpperCase(), s.color),
        transparent: true,
        depthWrite: false,
      }),
    );
    label.position.set(s.x, 2.4, s.z);
    scene.add(label);
    labels.push(label);
  }

  // ---- static obstacles: floating crystals on rock bases ----
  const statics: { x: number; z: number; r: number }[] = [];
  const crystals: Mesh[] = [];
  const rockMat = new MeshStandardMaterial({ color: "#2a2347", roughness: 0.9, flatShading: true });
  const crystalGeo = new OctahedronGeometry(0.7);
  const rockGeo = new DodecahedronGeometry(1);
  for (const [x, z, c] of [
    [-20, -14, "#67e8f9"],
    [21, -15, "#e879f9"],
    [0, 21, "#a78bfa"],
    [-23, 3, "#e879f9"],
    [24, 2, "#67e8f9"],
  ] as const) {
    const rock = new Mesh(rockGeo, rockMat);
    rock.position.set(x, 0.3, z);
    rock.scale.set(1.4, 0.8, 1.4);
    scene.add(rock);
    const crystal = new Mesh(
      crystalGeo,
      new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, flatShading: true }),
    );
    crystal.position.set(x, 2.2, z);
    crystal.scale.y = 1.6;
    scene.add(crystal);
    crystals.push(crystal);
    statics.push({ x, z, r: 1.5 });
  }

  // ---- pushable props ----
  const bodies: Body[] = [];
  const propColors = ["#a78bfa", "#67e8f9", "#e879f9", "#f4f4f5"];
  const boxGeo = new BoxGeometry(1, 1, 1);
  const ballGeo = new IcosahedronGeometry(0.6, 1);
  const propMats = propColors.map((c) => new MeshStandardMaterial({ color: c, roughness: 0.5, flatShading: true }));
  const addProp = (x: number, z: number, ball: boolean, i: number) => {
    const mesh = new Mesh(ball ? ballGeo : boxGeo, propMats[i % propMats.length]);
    mesh.position.set(x, ball ? 0.6 : 0.5, z);
    scene.add(mesh);
    bodies.push({
      mesh,
      shadow: makeShadow(ball ? 1.6 : 1.8),
      x,
      z,
      vx: 0,
      vz: 0,
      r: ball ? 0.6 : 0.62,
      spin: 0,
      ball,
    });
  };
  // a little pyramid of crates and a few balls
  let k = 0;
  for (const [x, z] of [
    [-4, 12],
    [-2.9, 12],
    [-1.8, 12],
    [-3.45, 13.1],
    [-2.35, 13.1],
    [6, -10],
    [7.1, -10],
    [6.55, -11.1],
  ])
    addProp(x, z, false, k++);
  for (const [x, z] of [
    [4, 13],
    [-7, -12],
    [17, 18],
    [-18, -2],
  ])
    addProp(x, z, true, k++);

  // ---- loop ----
  const input: Input = { x: 0, y: 0 };
  let active = true;
  let raf = 0;
  let last = performance.now();
  let current: StationId | null = null;
  const camTarget = new Vector3();
  const camOffset = new Vector3();
  const frameShift = new Vector3();
  const tmp = new Vector3();

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // pull the camera back on narrow (portrait) screens so the scene still fits
    camera.fov = camera.aspect < 1 ? 60 : 45;
    camera.updateProjectionMatrix();
    const zoom = camera.aspect < 1 ? 1.25 : 1;
    camOffset.set(0, 15 * zoom, 13 * zoom);
    // keep the rover clear of the hero text: to the right on wide screens, lower on tall ones
    if (camera.aspect > 1.2) frameShift.set(-6, 0, -2);
    else frameShift.set(0, 0, -7);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const step = (dt: number, t: number) => {
    // rover kinematics: arcade style
    const maxSpeed = 14;
    const accel = 22;
    rover.speed += input.y * accel * dt;
    rover.speed *= Math.exp(-(input.y === 0 ? 2.2 : 0.9) * dt);
    rover.speed = Math.max(-maxSpeed * 0.5, Math.min(maxSpeed, rover.speed));
    rover.steer += (input.x - rover.steer) * Math.min(1, dt * 10);
    rover.heading -= rover.steer * 2.6 * dt * Math.max(-1, Math.min(1, rover.speed / 4));
    const fx = Math.sin(rover.heading);
    const fz = Math.cos(rover.heading);
    rover.x += fx * rover.speed * dt;
    rover.z += fz * rover.speed * dt;

    // world edge
    const d = Math.hypot(rover.x, rover.z);
    if (d > WORLD_RADIUS - CAR_RADIUS) {
      const s = (WORLD_RADIUS - CAR_RADIUS) / d;
      rover.x *= s;
      rover.z *= s;
      rover.speed *= -0.3;
    }
    // static obstacles
    for (const o of statics) {
      const dx = rover.x - o.x;
      const dz = rover.z - o.z;
      const dist = Math.hypot(dx, dz);
      const min = o.r + CAR_RADIUS;
      if (dist < min && dist > 0) {
        rover.x = o.x + (dx / dist) * min;
        rover.z = o.z + (dz / dist) * min;
        rover.speed *= -0.3;
      }
    }

    // props: pushed by rover, collide with each other and with obstacles
    const cvx = fx * rover.speed;
    const cvz = fz * rover.speed;
    for (const b of bodies) {
      const dx = b.x - rover.x;
      const dz = b.z - rover.z;
      const dist = Math.hypot(dx, dz);
      const min = b.r + CAR_RADIUS;
      if (dist < min && dist > 0) {
        const nx = dx / dist;
        const nz = dz / dist;
        b.x = rover.x + nx * min;
        b.z = rover.z + nz * min;
        const push = cvx * nx + cvz * nz;
        if (push > 0) {
          b.vx += nx * push * 1.3;
          b.vz += nz * push * 1.3;
          b.spin += (cvx * nz - cvz * nx) * 0.6;
          rover.speed *= 0.96;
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
      for (const o of statics) {
        const dx = b.x - o.x;
        const dz = b.z - o.z;
        const dist = Math.hypot(dx, dz);
        const min = o.r + b.r;
        if (dist < min && dist > 0) {
          const nx = dx / dist;
          const nz = dz / dist;
          b.x = o.x + nx * min;
          b.z = o.z + nz * min;
          const vn = b.vx * nx + b.vz * nz;
          if (vn < 0) {
            b.vx -= 1.6 * vn * nx;
            b.vz -= 1.6 * vn * nz;
          }
        }
      }
      const speed = Math.hypot(b.vx, b.vz);
      if (b.ball && speed > 0.001) {
        // roll around the axis perpendicular to travel
        tmp.set(b.vz / speed, 0, -b.vx / speed);
        b.mesh.rotateOnWorldAxis(tmp, (speed * dt) / b.r);
      } else {
        b.mesh.rotation.y += b.spin * dt;
      }
      b.mesh.position.x = b.x;
      b.mesh.position.z = b.z;
      b.shadow.position.x = b.x;
      b.shadow.position.z = b.z;
    }

    // apply rover transform + a bit of body lean for feel
    car.position.set(rover.x, 0, rover.z);
    car.rotation.y = rover.heading;
    body.rotation.z = -rover.steer * rover.speed * 0.008;
    body.rotation.x = -input.y * 0.04;
    body.position.y = Math.sin(t * 18) * 0.012 * Math.min(1, Math.abs(rover.speed) / 3);
    for (const w of wheels) w.rotation.x += (rover.speed * dt) / 0.32;
    for (const p of frontPivots) p.rotation.y = -rover.steer * 0.45;
    carShadow.position.set(rover.x, 0.04, rover.z);

    // stations
    let hit: StationId | null = null;
    stations.forEach((s, i) => {
      const inside = Math.hypot(rover.x - s.x, rover.z - s.z) < PAD_RADIUS;
      if (inside) hit = s.id;
      padMats[i].opacity = inside ? 0.35 : 0.1 + Math.sin(t * 2 + i) * 0.04;
      labels[i].position.y = 2.4 + Math.sin(t * 1.5 + i) * 0.15;
    });
    if (hit !== current) {
      current = hit;
      onStation(hit);
    }

    for (const [i, c] of crystals.entries()) {
      c.rotation.y = t * 0.6 + i;
      c.position.y = 2.2 + Math.sin(t * 1.2 + i * 2) * 0.25;
    }

    // camera: fixed angle, smoothly follows the rover
    camTarget.set(rover.x, 0, rover.z).add(frameShift);
    tmp.copy(camTarget).add(camOffset);
    camera.position.lerp(tmp, 1 - Math.exp(-4 * dt));
    camera.lookAt(camera.position.x - camOffset.x, 0, camera.position.z - camOffset.z);
  };

  // place camera immediately
  camera.position.set(rover.x, 0, rover.z).add(frameShift).add(camOffset);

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
        if (o instanceof Mesh || o instanceof Points) {
          o.geometry.dispose();
          const mats: Material[] = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            const map = (m as MeshBasicMaterial).map as Texture | null;
            map?.dispose();
            m.dispose();
          }
        }
      });
      grid.dispose();
      renderer.dispose();
    },
  };
}

export type World = ReturnType<typeof createWorld>;
