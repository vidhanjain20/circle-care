/* eslint-disable @next/next/no-img-element -- small local illustrations */
// Shirley's CareCircle look for the Circle app: shell, icons and shared pieces.
import Link from "next/link";
import type { ReactNode } from "react";

const PATHS = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v10h13V10",
  circle: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.500M17.5 14.5A6 6 0 0 1 21 20",
  heart: "M12 20s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.2-8 11-8 11Z",
  chat: "M4 12a8 8 0 1 1 3.5 6.6L4 20l1.2-3.6A8 8 0 0 1 4 12Z",
  bag: "M5 8h14l-1 12H6L5 8Zm4 0V7a3 3 0 0 1 6 0v1",
  reach: "M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8",
  seat: "M5 12V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M3 12h4v3h10v-3h4v6H3v-6Zm3 6v2m12-2v2",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 8a7 7 0 0 0 14 0M12 18v3",
  sliders: "M4 7h10m4 0h2M4 17h4m4 0h8M14 4v6M8 14v6",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.500 1.5m-11 11L5 19",
  check: "m5 12.5 4.5 4.5L19 7",
  smile: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-4 11a4.5 4.5 0 0 0 8 0M9 9.5v.01M15 9.500v.01",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0",
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}><path d={PATHS[name]} /></svg>;
}

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-[22px] font-bold text-foreground">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-white"><Icon name="heart" /></span>
      Circle
    </Link>
  );
}

const SCREENS: [string, string, IconName][] = [
  ["/elder", "Gerald", "home"],
  ["/network", "The circle", "circle"],
  ["/v/nikki", "Nikki", "heart"],
  ["/v/sam", "Sam", "person"],
  ["/family", "Priya", "smile"],
];

/** Sidebar on a laptop, labelled bar along the bottom on a phone. */
export function Shell({ current, title, children }: { current: string; title: string; children: ReactNode }) {
  const links = (kind: "side" | "bar") => SCREENS.map(([href, label, icon]) => (
    <Link key={href} href={href} aria-current={href === current ? "page" : undefined}
      className={`flex items-center rounded-xl font-bold transition-transform duration-100 active:scale-[0.97] ${kind === "side" ? "gap-3 px-4 py-3 text-[15px]" : "min-h-14 flex-1 flex-col justify-center gap-0.5 text-[12px]"} ${href === current ? "bg-mint text-deep" : "text-muted"}`}>
      <Icon name={icon} className="h-5 w-5" />{label}
    </Link>
  ));
  return (
    <div className="min-h-screen lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-6 border-r border-line bg-white p-5 lg:flex">
        <Brand />
        <nav aria-label="Demo screens" className="flex flex-col gap-1"><p className="px-4 pb-1 text-[12px] font-bold tracking-wide text-muted">DEMO SCREENS</p>{links("side")}</nav>
      </aside>
      <header className="flex min-h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 lg:px-10">
        <span className="lg:hidden"><Brand /></span>
        <span className="hidden text-[15px] font-bold text-muted lg:block">{title}</span>
        <span className="rounded-full border border-line px-4 py-2 text-[14px] text-muted">Demo · fictional people</span>
      </header>
      <div className="pb-24 lg:pb-10">{children}</div>
      <nav aria-label="Demo screens" className="fixed inset-x-0 bottom-0 z-10 flex gap-1 border-t border-line bg-white p-1.5 lg:hidden">{links("bar")}</nav>
    </div>
  );
}

/** The welcome banner: serif greeting, with the photograph on Gerald's own screen. */
export function Welcome({ over, greeting, line, photo }: { over: string; greeting: string; line: string; photo?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-mint">
      {photo && <img src="/gerald-garden.webp" alt="" className="absolute inset-y-0 right-0 h-full w-1/2 object-cover [mask-image:linear-gradient(to_right,transparent,black_45%)]" />}
      <div className={`relative px-6 py-8 ${photo ? "max-w-[62%]" : ""}`}>
        <p className="flex items-center gap-2 text-[0.8em] font-bold text-deep"><Icon name="sun" className="h-5 w-5 text-no" />{over}</p>
        <h1 className="mt-2 font-display text-[2.2em] leading-[1.05] text-deep">{greeting}</h1>
        <p className="mt-2 text-muted">{line}</p>
      </div>
    </div>
  );
}

const TONES = { green: "bg-brand text-white", peach: "bg-peach text-deep", lavender: "bg-lavender text-deep", sky: "bg-sky text-deep", mint: "bg-mint text-deep" };
export type Tone = keyof typeof TONES;

export function Tile({ tone, icon, title, line, onClick, disabled }: { tone: Tone; icon: IconName; title: string; line: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`flex items-center gap-4 rounded-3xl border border-black/5 p-4 text-left sm:flex-col sm:items-start sm:gap-3 sm:p-5 transition-transform duration-100 active:scale-[0.97] disabled:opacity-60 ${TONES[tone]}`}>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tone === "green" ? "bg-white/20" : "bg-white/60"}`}><Icon name={icon} /></span>
      <span className="flex flex-1 items-center justify-between gap-2 sm:w-full sm:flex-none sm:items-end">
        <span><span className="block text-[1.05em] font-bold">{title}</span><span className="block text-[0.8em]">{line}</span></span>
        <Icon name="arrow" className="h-5 w-5" />
      </span>
    </button>
  );
}

export function Pill({ tone, children }: { tone: Tone | "grey"; children: ReactNode }) {
  const c = tone === "grey" ? "bg-black/5 text-muted" : tone === "green" ? "bg-mint text-yes" : TONES[tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.75em] font-bold ${c}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{children}</span>;
}

/** What has happened so far, as a short list anyone can follow. */
export function Timeline({ steps }: { steps: { title: string; line: string; done: boolean }[] }) {
  return (
    <ol className="rounded-3xl border border-line bg-white p-5">
      {steps.map((s, i) => (
        <li key={s.title} className="relative flex gap-4 pb-5 last:pb-0">
          {i < steps.length - 1 && <span className="absolute top-6 bottom-0 left-[9px] w-0.5 bg-line" />}
          <span className={`mt-1 h-5 w-5 shrink-0 rounded-full border-2 ${s.done ? "border-yes bg-yes" : "border-muted bg-white"}`} />
          <span><span className="block font-bold">{s.title}</span><span className="block text-[0.85em] text-muted">{s.line}</span></span>
        </li>
      ))}
    </ol>
  );
}
