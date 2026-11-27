import { useEffect, useRef, useState } from "react";
import { createWorld, stations, type StationId, type World } from "./scene";

const blurbs: Record<StationId, string> = {
  about: "Who I am and what I study.",
  experience: "Dev roles in Singapore and at UNB.",
  projects: "Quantum, computer vision, robotics, XR.",
  skills: "Languages, tools and frameworks.",
  contact: "Open to 2027 internships. Say hi!",
};

const keyMap: Record<string, [axis: "x" | "y", dir: number]> = {
  KeyW: ["y", 1],
  ArrowUp: ["y", 1],
  KeyS: ["y", -1],
  ArrowDown: ["y", -1],
  KeyA: ["x", -1],
  ArrowLeft: ["x", -1],
  KeyD: ["x", 1],
  ArrowRight: ["x", 1],
};

function scrollTo(id: StationId) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

/** Full-bleed 3D scene: drive a little rover around and onto section pads. */
export default function Playground({ touch }: { touch: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const stationRef = useRef<StationId | null>(null);
  const [station, setStation] = useState<StationId | null>(null);
  const [ready, setReady] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current!;
    let world: World | null = null;
    let cancelled = false;
    let visible = true;
    // wait for the display font so canvas labels use it
    document.fonts.ready.then(() => {
      if (cancelled) return;
      world = createWorld(canvas, {
        lowPower: touch || window.innerWidth < 768,
        onStation: (id) => {
          stationRef.current = id;
          setStation(id);
        },
      });
      worldRef.current = world;
      setReady(true);
    });

    const update = () => world?.setActive(visible && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      update();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", update);

    const held = new Set<string>();
    const apply = () => {
      const input = worldRef.current?.input;
      if (!input) return;
      input.x = input.y = 0;
      for (const code of held) {
        const [axis, dir] = keyMap[code];
        input[axis] = Math.max(-1, Math.min(1, input[axis] + dir));
      }
    };
    const typing = () => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
    };
    const onDown = (e: KeyboardEvent) => {
      if (!visible || typing()) return;
      if (e.code === "Enter" && stationRef.current) return scrollTo(stationRef.current);
      if (!(e.code in keyMap)) return;
      // only hijack arrow keys while the scene fills most of the screen
      if (e.code.startsWith("Arrow")) {
        if (canvas.getBoundingClientRect().top < -window.innerHeight * 0.4) return;
        e.preventDefault();
      }
      held.add(e.code);
      apply();
    };
    const onUp = (e: KeyboardEvent) => {
      held.delete(e.code);
      apply();
    };
    const clear = () => {
      held.clear();
      apply();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", clear);

    return () => {
      cancelled = true;
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
      world?.dispose();
      worldRef.current = null;
    };
  }, [touch]);

  // virtual joystick for touch screens
  const stick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const max = r.width / 2;
    let x = (e.clientX - (r.left + max)) / max;
    let y = (e.clientY - (r.top + max)) / max;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    setKnob({ x, y });
    const input = worldRef.current?.input;
    if (input) {
      input.x = Math.abs(x) < 0.15 ? 0 : x;
      input.y = Math.abs(y) < 0.15 ? 0 : -y;
    }
  };
  const release = () => {
    setKnob({ x: 0, y: 0 });
    const input = worldRef.current?.input;
    if (input) input.x = input.y = 0;
  };

  const s = stations.find((st) => st.id === station);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        className={`absolute inset-0 h-full w-full touch-pan-y transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}
      />

      {s && (
        <div className="absolute inset-x-4 bottom-36 z-20 mx-auto max-w-sm sm:bottom-24" role="status">
          <div
            className="rounded-2xl border border-white/15 bg-ink/85 p-5 text-center shadow-2xl backdrop-blur-xl"
            style={{ boxShadow: `0 0 40px -12px ${s.color}` }}
          >
            <p className="font-display text-xl font-bold text-white">{s.label}</p>
            <p className="mt-1 text-sm text-zinc-400">{blurbs[s.id]}</p>
            <button
              onClick={() => scrollTo(s.id)}
              className="mt-4 rounded-full bg-white px-5 py-2 text-sm font-semibold text-ink transition hover:scale-105"
            >
              Open {s.label} {touch ? "" : "(Enter)"} ↓
            </button>
          </div>
        </div>
      )}

      {touch && ready && (
        <div
          className="absolute right-6 bottom-8 z-20 h-28 w-28 touch-none rounded-full border border-white/20 bg-white/5 backdrop-blur-sm"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            stick(e);
          }}
          onPointerMove={(e) => e.buttons && stick(e)}
          onPointerUp={release}
          onPointerCancel={release}
          aria-label="Joystick: drag to drive"
        >
          <div
            className="absolute top-1/2 left-1/2 h-12 w-12 rounded-full bg-gradient-to-br from-violet-400 to-cyan-300 shadow-lg shadow-violet-500/40"
            style={{ transform: `translate(calc(-50% + ${knob.x * 32}px), calc(-50% + ${knob.y * 32}px))` }}
          />
        </div>
      )}
    </>
  );
}
