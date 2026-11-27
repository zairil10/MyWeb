import type { ReactNode } from "react";
import { activities, education, experience, profile, projects, skills, type Entry } from "../data/resume";
import type { StationId } from "./scene";

function Item({ e }: { e: Entry }) {
  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-display font-semibold text-white">{e.title}</h4>
        <span className="shrink-0 text-xs text-zinc-500">{e.dates}</span>
      </div>
      <p className="mt-0.5 text-sm text-violet-300/80">{e.org}</p>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm leading-relaxed text-zinc-400">
        {e.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {e.tags && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {e.tags.map((t) => (
            <span key={t} className="rounded-full bg-cyan-300/10 px-2.5 py-0.5 text-xs text-cyan-200">
              {t}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

const linkBtn = "rounded-full px-5 py-2.5 text-sm font-semibold transition hover:scale-105";

const content: Record<StationId, () => ReactNode> = {
  about: () => (
    <>
      <div className="flex items-center gap-4">
        <img
          src={`${import.meta.env.BASE_URL}me.jpg`}
          alt="Portrait of Cyril Costes"
          width={64}
          height={64}
          className="h-16 w-16 rounded-full object-cover"
        />
        <div>
          <p className="font-display font-semibold text-white">{profile.name}</p>
          <p className="text-sm text-zinc-400">{profile.location}</p>
        </div>
      </div>
      {profile.about.map((p) => (
        <p key={p} className="text-sm leading-relaxed text-zinc-300">
          {p}
        </p>
      ))}
      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <p className="text-xs tracking-widest text-zinc-500 uppercase">Education</p>
        <p className="mt-1 font-display font-semibold text-white">{education.degree}</p>
        <p className="text-sm text-violet-300/80">{education.school}</p>
        <p className="mt-1 text-xs text-zinc-500">{education.dates}</p>
      </div>
    </>
  ),
  experience: () => experience.map((e) => <Item key={e.title} e={e} />),
  projects: () => projects.map((e) => <Item key={e.title} e={e} />),
  skills: () => (
    <>
      {skills.map((s) => (
        <div key={s.label}>
          <p className="font-display text-sm font-semibold text-white">{s.label}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.items.map((it) => (
              <span key={it} className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-zinc-300 ring-1 ring-white/10">
                {it}
              </span>
            ))}
          </div>
        </div>
      ))}
      <p className="pt-2 font-display font-semibold text-white">Beyond the classroom</p>
      {activities.map((e) => (
        <Item key={e.title} e={e} />
      ))}
    </>
  ),
  contact: () => (
    <>
      <p className="text-sm leading-relaxed text-zinc-300">
        I'm looking for software, robotics, computer vision and AI internships for 2027. The best way to reach me is on
        LinkedIn.
      </p>
      <div className="flex flex-wrap gap-3">
        <a href={profile.linkedin} target="_blank" rel="noreferrer" className={`${linkBtn} bg-white text-ink`}>
          LinkedIn ↗
        </a>
        <a
          href={profile.github}
          target="_blank"
          rel="noreferrer"
          className={`${linkBtn} border border-white/20 text-white`}
        >
          GitHub ↗
        </a>
      </div>
    </>
  ),
};

/** CV content shown inside the game when the player stands on a sign. */
export default function CvPanel({
  id,
  label,
  color,
  onClose,
}: {
  id: StationId;
  label: string;
  color: string;
  onClose: () => void;
}) {
  return (
    <aside
      aria-label={label}
      className="absolute inset-x-3 top-20 z-30 flex max-h-[45%] flex-col overflow-hidden rounded-2xl border border-white/15 bg-ink/90 shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:top-24 sm:right-6 sm:bottom-24 sm:max-h-none sm:w-[26rem]"
      style={{ boxShadow: `0 0 50px -15px ${color}` }}
    >
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <h2 className="font-display text-lg font-bold text-white">
          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          {label}
        </h2>
        <button
          onClick={onClose}
          aria-label="Close"
          className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </header>
      <div className="space-y-4 overflow-y-auto overscroll-contain px-5 py-4">{content[id]()}</div>
    </aside>
  );
}
