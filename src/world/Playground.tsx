import { useEffect, useRef, useState } from "react";
import CvPanel from "./CvPanel";
import { createWorld, stations, type LevelId, type StationId, type Vehicle, type World } from "./scene";
import { fetchWeather, weatherIcon, type Weather } from "./weather";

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

const vehicles: { id: Vehicle; label: string }[] = [
  { id: "car", label: "🚗 Car" },
  { id: "robot", label: "🤖 Robot" },
];

const chip = "rounded-full border border-white/15 bg-ink/80 backdrop-blur";

/** Full-bleed 3D island: drive a car or walk a robot onto signs to read the CV, or fly to the moon. */
export default function Playground({ touch }: { touch: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const stationRef = useRef<StationId | null>(null);
  const [station, setStation] = useState<StationId | null>(null);
  // the panel the player closed while still standing on its sign
  const [dismissed, setDismissed] = useState<StationId | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle>("car");
  const [ready, setReady] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [level, setLevel] = useState<LevelId>("earth");
  const [board, setBoard] = useState(false);
  const [fade, setFade] = useState(false);
  const [pickups, setPickups] = useState({ got: 0, total: 0 });
  const [astronaut, setAstronaut] = useState(false);
  const [weather, setWeather] = useState<Weather | null>(null);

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
          setDismissed(null);
        },
        onBoard: setBoard,
        onLevel: setLevel,
        onFade: setFade,
        onPickups: (got, total) => setPickups({ got, total }),
        onAstronaut: setAstronaut,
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
    // only hijack scrolling keys while the scene fills most of the screen
    const onScreen = () => canvas.getBoundingClientRect().top > -window.innerHeight * 0.4;
    const onDown = (e: KeyboardEvent) => {
      if (!visible || typing()) return;
      if (e.code === "Escape") return setDismissed(stationRef.current);
      if (e.code === "Enter") return setDismissed(null);
      if (e.code === "KeyE") return worldRef.current?.launch();
      if (e.code === "Space") {
        if (!onScreen() || document.activeElement instanceof HTMLButtonElement) return;
        e.preventDefault();
        return worldRef.current?.jump();
      }
      if (!(e.code in keyMap)) return;
      if (e.code.startsWith("Arrow")) {
        if (!onScreen()) return;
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

  useEffect(() => worldRef.current?.setVehicle(vehicle), [vehicle, ready]);

  // real weather where the visitor is; without it the island stays clear
  useEffect(() => {
    if (!ready) return;
    const ac = new AbortController();
    fetchWeather(ac.signal)
      .then((w) => {
        setWeather(w);
        worldRef.current?.setWeather(w);
      })
      .catch(() => {});
    return () => ac.abort();
  }, [ready]);

  const s = level === "earth" && stations.find((st) => st.id === station && st.id !== dismissed);
  const moon = level === "moon";
  const now = Date.now();
  const night = weather?.sunrise && weather.sunset
    ? now < weather.sunrise * 1000 || now > weather.sunset * 1000
    : new Date().getHours() < 6 || new Date().getHours() >= 18;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        className={`absolute inset-0 h-full w-full touch-pan-y transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}
      />

      {s && <CvPanel id={s.id} label={s.label} color={s.color} onClose={() => setDismissed(s.id)} />}

      {ready && (
        <div className="absolute top-[4.5rem] right-3 z-20 flex flex-col-reverse items-end gap-2 text-xs sm:top-20 sm:right-6 sm:flex-row sm:items-center sm:text-sm">
          {moon && <span className={`${chip} hidden px-3 py-1 text-zinc-200 sm:inline`}>🌕 On the Moon</span>}
          {!moon && weather && (
            <span className={`${chip} px-3 py-1 text-zinc-200`} title="Live weather where you are">
              {weather.kind === "clear" && night ? "🌙" : weatherIcon[weather.kind]} {Math.round(weather.temp)}°C
              {weather.city && <span className="text-zinc-400"> · {weather.city}</span>}
            </span>
          )}
          <span className={`${chip} px-3 py-1 font-medium text-zinc-100`} aria-label="Collected">
            {moon ? "💎" : "⭐"} {pickups.got}/{pickups.total}
          </span>
        </div>
      )}

      {moon && astronaut && !fade && (
        <p
          role="status"
          className="absolute top-32 left-1/2 z-20 w-max max-w-[85vw] -translate-x-1/2 rounded-2xl border border-white/15 bg-ink/85 px-4 py-2.5 text-center text-sm text-zinc-100 shadow-xl backdrop-blur sm:top-36"
        >
          👩‍🚀 {pickups.got === pickups.total && pickups.total > 0
            ? "You found every crystal. Mission complete! 🎉"
            : `Welcome to Moon Base! Hop the craters with ${touch ? "⤒" : "Space"} and find all ${pickups.total} crystals.`}
        </p>
      )}

      {ready && board && (
        <button
          onClick={() => worldRef.current?.launch()}
          className="absolute bottom-56 left-1/2 z-20 -translate-x-1/2 animate-bounce rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-white shadow-lg shadow-orange-500/40 sm:bottom-28 sm:px-6 sm:py-3 sm:text-base"
        >
          {moon ? "🌍 Return to Earth" : "🚀 Launch to the Moon"}
          {!touch && <kbd className="ml-2 rounded bg-white/20 px-1.5 text-xs">E</kbd>}
        </button>
      )}

      {ready && !moon && (
        <div
          role="radiogroup"
          aria-label="Choose how to explore"
          className={`${chip} absolute bottom-24 left-3 z-20 flex p-1 text-xs sm:bottom-6 sm:left-6 sm:text-sm`}
        >
          {vehicles.map((v) => (
            <button
              key={v.id}
              role="radio"
              aria-checked={vehicle === v.id}
              onClick={() => setVehicle(v.id)}
              className={`rounded-full px-3 py-1 font-medium transition sm:px-4 sm:py-1.5 ${
                vehicle === v.id ? "bg-white text-ink" : "text-zinc-300 hover:text-white"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      {touch && ready && (
        <>
          <button
            onPointerDown={() => worldRef.current?.jump()}
            aria-label="Jump"
            className="absolute right-36 bottom-10 z-20 flex h-14 w-14 touch-none items-center justify-center rounded-full border border-white/20 bg-white/10 text-xl text-white backdrop-blur-sm active:bg-white/25"
          >
            ⤒
          </button>
          <div
            className="absolute right-5 bottom-6 z-20 h-28 w-28 touch-none rounded-full border border-white/20 bg-white/5 backdrop-blur-sm"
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
        </>
      )}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-40 bg-black transition-opacity duration-700"
        style={{ opacity: fade ? 1 : 0 }}
      />
    </>
  );
}
