import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { activities, education, experience, profile, projects, skills, type Entry } from "./data/resume";

const nav = ["About", "Experience", "Projects", "Skills", "Contact"];
const stats = [
  { value: `${projects.length}`, label: "Projects built" },
  { value: `${experience.length}`, label: "Dev roles" },
  { value: "4", label: "Hackathons" },
  { value: "2027", label: "Graduating" },
];

/** Adds `.visible` to every `.reveal` element as it scrolls into view. */
function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12 },
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 py-20 sm:py-28">
      <div className="reveal mb-12">
        <p className="font-display text-sm font-medium tracking-[0.25em] text-violet-400 uppercase">{eyebrow}</p>
        <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Tags({ tags }: { tags?: string[] }) {
  if (!tags) return null;
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {tags.map((t) => (
        <span key={t} className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1 text-xs font-medium text-cyan-200">
          {t}
        </span>
      ))}
    </div>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul className="mt-4 space-y-2 text-[15px] leading-relaxed text-zinc-400">
      {points.map((p) => (
        <li key={p} className="flex gap-3">
          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-violet-400 to-cyan-300" />
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

function ProjectCard({ p, i }: { p: Entry; i: number }) {
  return (
    <article className="card reveal group flex flex-col" style={{ transitionDelay: `${(i % 2) * 80}ms` }}>
      <div className="flex items-center justify-between gap-4">
        <span className="font-display text-sm font-semibold text-zinc-600 transition group-hover:text-violet-400">
          {String(i + 1).padStart(2, "0")}
        </span>
        <span className="text-xs text-zinc-500">{p.dates}</span>
      </div>
      <h3 className="mt-3 font-display text-xl font-semibold text-white">{p.title}</h3>
      <p className="mt-1 text-sm text-violet-300/80">{p.org}</p>
      <Points points={p.points} />
      <div className="mt-auto">
        <Tags tags={p.tags} />
      </div>
    </article>
  );
}

function Timeline({ items }: { items: Entry[] }) {
  return (
    <ol className="relative space-y-10 border-l border-white/10 pl-8 sm:pl-10">
      {items.map((e) => (
        <li key={e.title} className="reveal relative">
          <span className="absolute top-1.5 -left-[41px] flex h-4 w-4 items-center justify-center sm:-left-[49px]">
            <span className="absolute h-4 w-4 animate-ping rounded-full bg-violet-500/40" />
            <span className="h-3 w-3 rounded-full bg-gradient-to-br from-violet-400 to-cyan-300 ring-4 ring-ink" />
          </span>
          <div className="card">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-display text-xl font-semibold text-white">{e.title}</h3>
                <p className="mt-1 text-sm text-violet-300/80">{e.org}</p>
              </div>
              <span className="w-fit shrink-0 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
                {e.dates}
              </span>
            </div>
            <Points points={e.points} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition duration-300 ${
        scrolled || open ? "border-b border-white/10 bg-ink/80 backdrop-blur-xl" : "border-b border-transparent"
      }`}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <a href="#top" className="font-display text-lg font-bold text-white">
          cyril<span className="text-gradient">.costes</span>
        </a>
        <ul className="hidden items-center gap-8 text-sm md:flex">
          {nav.map((n) => (
            <li key={n}>
              <a href={`#${n.toLowerCase()}`} className="text-zinc-400 transition hover:text-white">
                {n}
              </a>
            </li>
          ))}
          <li>
            <a
              href={profile.linkedin}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-violet-400/40 bg-violet-500/10 px-4 py-2 font-medium text-violet-200 transition hover:bg-violet-500/25"
            >
              Hire me
            </a>
          </li>
        </ul>
        <button
          className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          <span className={`h-0.5 w-6 bg-white transition ${open ? "translate-y-2 rotate-45" : ""}`} />
          <span className={`h-0.5 w-6 bg-white transition ${open ? "opacity-0" : ""}`} />
          <span className={`h-0.5 w-6 bg-white transition ${open ? "-translate-y-2 -rotate-45" : ""}`} />
        </button>
      </nav>
      {open && (
        <ul className="space-y-1 px-4 pb-6 md:hidden">
          {nav.map((n) => (
            <li key={n}>
              <a
                href={`#${n.toLowerCase()}`}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-3 font-display text-lg text-zinc-200 hover:bg-white/5"
              >
                {n}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

const Playground = lazy(() => import("./world/Playground"));

function Hero() {
  // The 3D scene is optional enhancement: loaded after first paint, skipped for
  // reduced-motion users and browsers without WebGL2. Text below is plain HTML.
  const [mode, setMode] = useState<{ touch: boolean } | null>(null);
  // the intro card shrinks to a pill so it doesn't hide the game; phones start shrunk
  const [small, setSmall] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("WebGL2RenderingContext" in window)) return;
    const start = () => {
      const touch = matchMedia("(pointer: coarse)").matches;
      setMode({ touch });
      if (touch || window.innerWidth < 640) setSmall(true);
    };
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(start, { timeout: 1500 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(start, 300);
    return () => clearTimeout(id);
  }, []);

  return (
    <section className="relative h-[100svh] min-h-[600px] overflow-hidden">
      {mode && (
        <Suspense fallback={null}>
          <Playground touch={mode.touch} />
        </Suspense>
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-ink/80 to-transparent"
      />

      <div className="pointer-events-none relative z-10 mx-auto max-w-6xl px-3 pt-[4.5rem] sm:px-6 sm:pt-20">
        {small ? (
          <button
            onClick={() => setSmall(false)}
            aria-expanded={false}
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/15 bg-ink/80 py-1.5 pr-3 pl-2 text-sm text-white shadow-lg backdrop-blur-md"
          >
            <img src="./me.jpg" alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover" />
            <span className="font-display font-semibold">Cyril Costes</span>
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-label="Open to 2027 internships" />
            <span className="text-zinc-400">▾</span>
          </button>
        ) : (
          <div className="pointer-events-auto relative w-fit max-w-sm rounded-2xl border border-white/10 bg-ink/80 p-4 shadow-2xl backdrop-blur-md sm:p-5">
            {mode && (
              <button
                onClick={() => setSmall(true)}
                aria-label="Minimize intro to see the game"
                aria-expanded
                className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                –
              </button>
            )}
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-xs text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Open to 2027 internships
            </span>
            <h1 className="mt-3 font-display text-2xl leading-tight font-bold tracking-tight text-white sm:text-3xl">
              Hi, I'm <span className="text-gradient">Cyril</span>.
              <br />
              <span className="text-base text-zinc-200 sm:text-lg">I build software that sees, moves &amp; computes.</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              CS student at Concordia University in {profile.location}: backends, computer vision, ROS2 robotics and
              quantum algorithms.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <a
                href="#projects"
                className="group inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 px-4 py-2 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:shadow-violet-500/50"
              >
                View my work
                <span className="transition group-hover:translate-x-1">→</span>
              </a>
              <a
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-white/15 bg-ink/50 px-4 py-2 font-semibold text-white transition hover:border-white/40 hover:bg-white/5"
              >
                GitHub
              </a>
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-white/15 bg-ink/50 px-4 py-2 font-semibold text-white transition hover:border-white/40 hover:bg-white/5"
              >
                LinkedIn
              </a>
            </div>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-6 left-3 z-10 flex flex-col items-start gap-2 text-xs text-zinc-400 sm:inset-x-0 sm:items-center sm:text-sm">
        {mode && !mode.touch && (
          <p className="rounded-full border border-white/10 bg-ink/70 px-4 py-2 backdrop-blur">
            WASD / arrows to move · Space to jump · visit signs and the 🚀 Space Center
          </p>
        )}
        <a
          href="#about"
          className="pointer-events-auto rounded-full bg-ink/70 px-4 py-1.5 backdrop-blur transition hover:text-white"
        >
          {mode?.touch ? "Portfolio ↓" : "Scroll for the full portfolio ↓"}
        </a>
      </div>
    </section>
  );
}

export default function App() {
  useReveal();

  return (
    <div className="relative overflow-x-clip">
      {/* ambient background */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[120vh]">
        <div className="bg-grid absolute inset-0" />
        <div className="animate-float absolute -top-32 left-[10%] h-[28rem] w-[28rem] rounded-full bg-violet-600/25 blur-[120px]" />
        <div className="animate-float-slow absolute top-40 right-[5%] h-[24rem] w-[24rem] rounded-full bg-cyan-500/20 blur-[120px]" />
      </div>

      <Header />

      <main id="top" className="relative">
        <Hero />

        <div className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
          <div className="reveal grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="bg-ink px-6 py-8 text-center">
                <p className="text-gradient font-display text-4xl font-bold">{s.value}</p>
                <p className="mt-2 text-sm text-zinc-500">{s.label}</p>
              </div>
            ))}
          </div>

          <Section id="about" eyebrow="About me" title="Curious builder, from pixels to qubits.">
            <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div className="reveal space-y-5 text-lg leading-relaxed text-zinc-400">
                {profile.about.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="reveal space-y-6">
                <img
                  src="./me.jpg"
                  alt="Portrait of Cyril Costes"
                  width={320}
                  height={400}
                  loading="lazy"
                  className="mx-auto h-80 w-64 rounded-2xl border border-white/10 object-cover sm:h-[25rem] sm:w-80"
                />
                <div className="card">
                  <p className="text-xs tracking-widest text-zinc-500 uppercase">Education</p>
                  <h3 className="mt-3 font-display text-xl font-semibold text-white">{education.degree}</h3>
                  <p className="mt-1 text-violet-300/80">{education.school}</p>
                  <p className="mt-4 inline-block rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
                    {education.dates}
                  </p>
                </div>
              </div>
            </div>
          </Section>

          <Section id="experience" eyebrow="Experience" title="Where I've worked.">
            <Timeline items={experience} />
          </Section>

          <Section id="projects" eyebrow="Projects" title="Things I've built.">
            <div className="grid gap-6 md:grid-cols-2">
              {projects.map((p, i) => (
                <ProjectCard key={p.title} p={p} i={i} />
              ))}
            </div>
          </Section>

          <Section id="skills" eyebrow="Toolbox" title="Skills & technologies.">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((s) => (
                <div key={s.label} className="card reveal">
                  <h3 className="font-display font-semibold text-white">{s.label}</h3>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {s.items.map((it) => (
                      <span key={it} className="rounded-lg bg-white/5 px-3 py-1.5 text-sm text-zinc-300 ring-1 ring-white/10">
                        {it}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <h3 className="reveal mt-20 mb-8 font-display text-2xl font-bold text-white">Beyond the classroom</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {activities.map((a) => (
                <article key={a.title} className="card reveal">
                  <div className="flex items-start justify-between gap-4">
                    <h4 className="font-display text-lg font-semibold text-white">{a.title}</h4>
                    <span className="shrink-0 text-xs text-zinc-500">{a.dates}</span>
                  </div>
                  <p className="mt-1 text-sm text-violet-300/80">{a.org}</p>
                  <Points points={a.points} />
                </article>
              ))}
            </div>
          </Section>

          <section id="contact" className="scroll-mt-24 py-20 sm:py-28">
            <div className="reveal relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-600/20 via-fuchsia-500/10 to-cyan-400/20 px-6 py-16 text-center sm:px-16">
              <div aria-hidden className="absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-violet-500/30 blur-[100px]" />
              <p className="relative font-display text-sm font-medium tracking-[0.25em] text-violet-300 uppercase">Contact</p>
              <h2 className="relative mt-4 font-display text-4xl font-bold text-white sm:text-5xl">Let's build something.</h2>
              <p className="relative mx-auto mt-5 max-w-xl text-lg text-zinc-300">
                I'm looking for software, robotics, computer vision and AI internships for 2027. The best way to reach me
                is on LinkedIn.
              </p>
              <div className="relative mt-10 flex flex-wrap justify-center gap-4">
                <a
                  href={profile.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full bg-white px-8 py-4 font-semibold text-ink shadow-xl shadow-violet-500/20 transition hover:scale-105"
                >
                  Message me on LinkedIn ↗
                </a>
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full border border-white/20 px-8 py-4 font-semibold text-white transition hover:bg-white/10"
                >
                  GitHub ↗
                </a>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="relative border-t border-white/10 py-10 text-center text-sm text-zinc-500">
        © {new Date().getFullYear()} {profile.name}. Built with React, TypeScript &amp; Tailwind CSS.
      </footer>
    </div>
  );
}
