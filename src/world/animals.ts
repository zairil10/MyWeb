import {
  CanvasTexture,
  ConeGeometry,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from "three";
import { castShadows, flat, type Circle } from "./parts";

export type Kind = "hamster" | "bunny" | "chick";
export type Player = { x: number; z: number; speed: number };

const ball = new SphereGeometry(1, 10, 8);
const black = new MeshBasicMaterial({ color: "#18181b" });

function blob(mat: Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) {
  const m = new Mesh(ball, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}

function eyes(g: Group, y: number, z: number, spread: number, size = 0.05) {
  for (const s of [-1, 1]) g.add(blob(black, size, size, size, s * spread, y, z));
}

function buildHamster() {
  const g = new Group();
  const fur = flat("#e8a85c");
  const cream = flat("#fff7ed");
  const pink = flat("#f9a8d4");
  g.add(blob(fur, 0.36, 0.3, 0.42, 0, 0.3, 0));
  g.add(blob(cream, 0.26, 0.2, 0.2, 0, 0.24, 0.26));
  for (const s of [-1, 1]) {
    g.add(blob(fur, 0.09, 0.1, 0.05, s * 0.18, 0.56, 0.12));
    g.add(blob(pink, 0.07, 0.04, 0.03, s * 0.2, 0.36, 0.33));
  }
  g.add(blob(pink, 0.035, 0.03, 0.03, 0, 0.36, 0.42));
  eyes(g, 0.43, 0.34, 0.11);
  return g;
}

function buildBunny() {
  const g = new Group();
  const fur = flat("#f5f5f4");
  const pink = flat("#fbcfe8");
  g.add(blob(fur, 0.32, 0.3, 0.4, 0, 0.32, -0.05));
  g.add(blob(fur, 0.24, 0.23, 0.24, 0, 0.62, 0.22));
  g.add(blob(fur, 0.12, 0.12, 0.12, 0, 0.35, -0.45));
  for (const s of [-1, 1]) {
    const ear = blob(fur, 0.07, 0.25, 0.05, s * 0.1, 0.98, 0.16);
    ear.rotation.z = -s * 0.2;
    g.add(ear);
    g.add(blob(pink, 0.04, 0.17, 0.02, s * 0.1, 0.97, 0.2).rotateZ(-s * 0.2));
  }
  g.add(blob(pink, 0.035, 0.03, 0.03, 0, 0.6, 0.46));
  eyes(g, 0.68, 0.4, 0.1);
  return g;
}

function buildChick() {
  const g = new Group();
  const fluff = flat("#fde047");
  g.add(blob(fluff, 0.24, 0.22, 0.26, 0, 0.24, 0));
  g.add(blob(fluff, 0.16, 0.16, 0.16, 0, 0.5, 0.1));
  const beak = new Mesh(new ConeGeometry(0.05, 0.12, 6), flat("#f97316"));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.48, 0.28);
  g.add(beak);
  for (const s of [-1, 1]) g.add(blob(fluff, 0.04, 0.12, 0.1, s * 0.24, 0.26, -0.02));
  eyes(g, 0.54, 0.22, 0.07, 0.035);
  return g;
}

const builders = { hamster: buildHamster, bunny: buildBunny, chick: buildChick };
const speeds = { hamster: 3.6, bunny: 5, chick: 2.6 };

function heartTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f43f5e";
  ctx.beginPath();
  ctx.moveTo(32, 56);
  ctx.bezierCurveTo(4, 36, 4, 10, 20, 10);
  ctx.bezierCurveTo(28, 10, 32, 18, 32, 22);
  ctx.bezierCurveTo(32, 18, 36, 10, 44, 10);
  ctx.bezierCurveTo(60, 10, 60, 36, 32, 56);
  ctx.fill();
  return new CanvasTexture(c);
}

/**
 * Little critters that wander the island. They scurry away from a fast vehicle and
 * hop over with a heart when the player stops next to them.
 */
export function addAnimals(
  scene: Scene,
  spots: { kind: Kind; x: number; z: number }[],
  { statics, radius, shadows, rand }: { statics: Circle[]; radius: number; shadows: boolean; rand: () => number },
) {
  const heartMat = new SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false });
  const animals = spots.map(({ kind, x, z }) => {
    const mesh = builders[kind]();
    castShadows(mesh, shadows);
    const heart = new Sprite(heartMat);
    heart.scale.setScalar(0.45);
    heart.visible = false;
    scene.add(mesh, heart);
    return { kind, mesh, heart, x, z, heading: rand() * 6, tx: x, tz: z, wait: rand() * 3, hop: rand() * 6, love: 0 };
  });

  return (dt: number, t: number, player: Player) => {
    for (const a of animals) {
      const dx = a.x - player.x;
      const dz = a.z - player.z;
      const dist = Math.hypot(dx, dz);
      let speed = 0;
      let tx = a.tx;
      let tz = a.tz;
      if (dist < 5 && Math.abs(player.speed) > 3) {
        // run away
        tx = a.x + (dx / dist) * 3;
        tz = a.z + (dz / dist) * 3;
        speed = speeds[a.kind] * 1.6;
        a.love = 0;
      } else if (dist < 4 && Math.abs(player.speed) < 0.5) {
        // come say hi
        a.love = Math.min(1, a.love + dt);
        if (dist > 1.8) {
          tx = player.x;
          tz = player.z;
          speed = speeds[a.kind] * 0.6;
        }
      } else {
        a.love = Math.max(0, a.love - dt);
        a.wait -= dt;
        if (Math.hypot(a.tx - a.x, a.tz - a.z) < 0.3) {
          if (a.wait < 0) {
            const ang = rand() * Math.PI * 2;
            const d = 2 + rand() * 4;
            a.tx = a.x + Math.cos(ang) * d;
            a.tz = a.z + Math.sin(ang) * d;
            a.wait = 1 + rand() * 3;
          }
        } else speed = speeds[a.kind] * 0.5;
        tx = a.tx;
        tz = a.tz;
      }

      if (speed > 0) {
        const want = Math.atan2(tx - a.x, tz - a.z);
        let diff = want - a.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        a.heading += diff * Math.min(1, dt * 8);
        a.x += Math.sin(a.heading) * speed * dt;
        a.z += Math.cos(a.heading) * speed * dt;
        a.hop += dt * speed * (a.kind === "bunny" ? 2.2 : 4);
      } else if (a.love > 0) {
        a.heading += Math.atan2(Math.sin(Math.atan2(-dx, -dz) - a.heading), Math.cos(Math.atan2(-dx, -dz) - a.heading)) * Math.min(1, dt * 6);
      }

      // stay on the island and out of trees and rocks
      const r = Math.hypot(a.x, a.z);
      if (r > radius) {
        a.x *= radius / r;
        a.z *= radius / r;
        a.tx = a.x;
        a.tz = a.z;
      }
      for (const o of statics) {
        const ox = a.x - o.x;
        const oz = a.z - o.z;
        const od = Math.hypot(ox, oz);
        const min = o.r + 0.35;
        if (od < min && od > 0) {
          a.x = o.x + (ox / od) * min;
          a.z = o.z + (oz / od) * min;
          a.tx = a.x;
          a.tz = a.z;
        }
      }

      const bounce = speed > 0 ? Math.abs(Math.sin(a.hop)) * (a.kind === "bunny" ? 0.35 : 0.12) : 0;
      const happy = a.love > 0.5 ? Math.abs(Math.sin(t * 8)) * 0.15 : 0;
      a.mesh.position.set(a.x, bounce + happy, a.z);
      a.mesh.rotation.y = a.heading;
      a.mesh.scale.y = 1 + Math.sin(t * 3 + a.hop) * 0.03; // breathing
      a.heart.visible = a.love > 0.5;
      a.heart.position.set(a.x, (a.kind === "bunny" ? 1.5 : 1.1) + Math.sin(t * 3) * 0.08, a.z);
    }
  };
}
