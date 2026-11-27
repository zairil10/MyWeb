import type { ReactNode } from "react";
import { activities, education, experience, profile, projects, skills, type Entry } from "./data/resume";

const nav = ["About", "Experience", "Projects", "Skills", "Contact"];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 py-14">
      <h2 className="mb-8 flex items-center gap-3 text-sm font-semibold tracking-widest text-accent uppercase">
        {title}
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </h2>
      {children}
    </section>
  );
}

function EntryCard({ entry }: { entry: Entry }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{entry.title}</h3>
        <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">{entry.dates}</span>
      </div>
      <p className="mt-1 text-sm italic text-slate-600 dark:text-slate-400">{entry.org}</p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed marker:text-accent">
        {entry.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {entry.tags && (
        <div className="mt-4 flex flex-wrap gap-2">
          {entry.tags.map((t) => (
            <span
              key={t}
              className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent dark:bg-accent/20"
            >
              {t}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

export default function App() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-slate-200/70 bg-slate-50/80 backdrop-blur dark:border-slate-800/70 dark:bg-slate-950/80">
        <nav className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <a href="#top" className="font-semibold text-slate-900 dark:text-white">
            Cyril Costes
          </a>
          <ul className="hidden gap-6 text-sm sm:flex">
            {nav.map((n) => (
              <li key={n}>
                <a href={`#${n.toLowerCase()}`} className="text-slate-600 hover:text-accent dark:text-slate-400">
                  {n}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-4xl px-4">
        <section className="flex flex-col items-center gap-10 py-16 sm:flex-row sm:py-24">
          <img
            src={`${import.meta.env.BASE_URL}me.jpg`}
            alt="Portrait of Cyril Costes"
            className="h-56 w-44 shrink-0 rounded-[2rem] object-cover shadow-lg ring-4 ring-white dark:ring-slate-800"
          />
          <div className="text-center sm:text-left">
            <p className="text-sm font-medium text-accent">Hi, I'm</p>
            <h1 className="mt-1 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              {profile.name}
            </h1>
            <p className="mt-3 text-lg text-slate-600 dark:text-slate-400">{profile.role}</p>
            <p className="mt-1 text-sm text-slate-500">{profile.location}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
              <a
                href={`mailto:${profile.email}`}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow hover:opacity-90"
              >
                Email me
              </a>
              <a
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:border-accent hover:text-accent dark:border-slate-700"
              >
                GitHub
              </a>
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:border-accent hover:text-accent dark:border-slate-700"
              >
                LinkedIn
              </a>
            </div>
          </div>
        </section>

        <Section id="about" title="About">
          <div className="space-y-4 text-[17px] leading-relaxed">
            {profile.about.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-white">{education.degree}</h3>
              <span className="text-sm text-slate-500 dark:text-slate-400">{education.dates}</span>
            </div>
            <p className="mt-1 text-sm italic text-slate-600 dark:text-slate-400">{education.school}</p>
          </div>
        </Section>

        <Section id="experience" title="Experience">
          <div className="space-y-6">
            {experience.map((e) => (
              <EntryCard key={e.title} entry={e} />
            ))}
          </div>
        </Section>

        <Section id="projects" title="Projects">
          <div className="grid gap-6 md:grid-cols-2">
            {projects.map((p) => (
              <EntryCard key={p.title} entry={p} />
            ))}
          </div>
        </Section>

        <Section id="skills" title="Skills">
          <dl className="grid gap-6 sm:grid-cols-2">
            {skills.map((s) => (
              <div key={s.label}>
                <dt className="mb-2 font-semibold text-slate-900 dark:text-white">{s.label}</dt>
                <dd className="flex flex-wrap gap-2">
                  {s.items.map((i) => (
                    <span
                      key={i}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      {i}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-12 mb-6 font-semibold text-slate-900 dark:text-white">Extra-curricular</h3>
          <div className="grid gap-6 md:grid-cols-2">
            {activities.map((a) => (
              <EntryCard key={a.title} entry={a} />
            ))}
          </div>
        </Section>

        <Section id="contact" title="Contact">
          <p className="text-[17px] leading-relaxed">
            I'm open to software, robotics, computer vision and AI internships for 2027. The best way to reach me is
            by email at{" "}
            <a href={`mailto:${profile.email}`} className="font-medium text-accent hover:underline">
              {profile.email}
            </a>
            , or on{" "}
            <a href={profile.linkedin} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
              LinkedIn
            </a>
            .
          </p>
        </Section>
      </main>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-slate-800">
        © {new Date().getFullYear()} Cyril Szekiel Costes. Built with React, TypeScript and Tailwind CSS.
      </footer>
    </>
  );
}
