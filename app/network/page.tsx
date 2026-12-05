"use client";
import { useEffect, useState } from "react";
import { circleGaps } from "@/lib/match";
import type { HelpRequest, Invite, Person, State } from "@/lib/types";
import SearchWeb from "./SearchWeb";
import "./network.css";

const C = { x: 450, y: 400 };
const RINGS = [175, 252, 318];
// Fixed positions: ring by tier, angle by person.
const ANGLE: Record<string, number> = { priya: -90, nikki: -20, sam: 200, ade: 150, jo: 90, lee: 30 };

// Colours come from network.css so the dark stage view and the light view share one screen.
const INK = "var(--n-ink)", BLUE = "var(--n-blue)", GREEN = "var(--n-green)", ORANGE = "var(--n-orange)", GREY = "var(--n-grey)";
const BG = "var(--n-bg)", CARD = "var(--n-card)", CORE = "var(--n-core)";

type Look = { word: string; colour: string; dash?: string; width: number };
const LOOK: Record<Invite["status"], Look> = {
  asked: { word: "Asked", colour: BLUE, dash: "14 12", width: 5 },
  accepted: { word: "Said yes ✓", colour: GREEN, width: 9 },
  declined: { word: "Can't today", colour: ORANGE, dash: "3 11", width: 6 },
  covered: { word: "Covered", colour: GREY, width: 2 },
  expired: { word: "No answer", colour: GREY, dash: "3 11", width: 2 },
};

function place(person: Person, index: number) {
  const r = RINGS[person.tier - 1];
  const a = ((ANGLE[person.id] ?? index * 55) * Math.PI) / 180;
  return { x: C.x + r * Math.cos(a), y: C.y + r * Math.sin(a) };
}

// A gentle curve from Gerald to a person.
function link(to: { x: number; y: number }) {
  const mx = (C.x + to.x) / 2, my = (C.y + to.y) / 2;
  return `M ${C.x} ${C.y} Q ${mx - (to.y - C.y) * 0.18} ${my + (to.x - C.x) * 0.18} ${to.x} ${to.y}`;
}

const short = (text: string) => (text.length > 30 ? `${text.slice(0, 29)}…` : text);

function clock(ms: number) {
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

function useLiveState() {
  const [state, setState] = useState<State | null>(null);
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);
  // The request that was already there when this screen opened: no search replay for it.
  const [opened, setOpened] = useState<string | null>(null);
  useEffect(() => {
    let alive = true, busy = false, first = true;
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await fetch("/api/state", { cache: "no-store" });
        if (!r.ok) throw new Error();
        const next = (await r.json()) as State;
        if (alive) {
          if (first) setOpened(next.requests[next.requests.length - 1]?.id ?? "");
          first = false;
          setState(next);
          setOffline(false);
        }
      } catch {
        if (alive) setOffline(true);
      }
      busy = false;
    };
    poll();
    const a = setInterval(poll, 1000);
    const b = setInterval(() => setNow(Date.now()), 100);
    return () => { alive = false; clearInterval(a); clearInterval(b); };
  }, []);
  return { state, now, offline, opened };
}

function Graph({ state, request, focus, onFocus }: { state: State; request?: HelpRequest; focus: string | null; onFocus: (id: string) => void }) {
  const matching = request?.status === "matching";
  const wave = request ? Math.max(0, ...request.invites.map((i) => i.wave)) : 0;
  return (
    <svg viewBox="0 0 900 830" className="h-full max-h-[calc(100vh-150px)] w-full" role="group" aria-label="Gerald's circle. The list beside this picture gives the same information in words.">
      <defs>
        <radialGradient id="glow"><stop offset="0%" style={{ stopColor: BLUE }} stopOpacity="0.22" /><stop offset="100%" style={{ stopColor: BLUE }} stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx={C.x} cy={C.y} r={300} fill="url(#glow)" />
      {RINGS.map((r) => <circle key={r} cx={C.x} cy={C.y} r={r} fill="none" stroke={INK} strokeOpacity={0.12} strokeWidth={2} />)}
      {["Family", "Friends and neighbours", "Community"].map((label, i) => (
        <text key={label} x={C.x + 8} y={C.y - RINGS[i] - 8} fontSize={15} fill={GREY} opacity={i === 0 ? 0 : 1}>{label}</text>
      ))}

      {matching && [0, 0.8, 1.6].map((d) => (
        <circle key={d} className="ripple" style={{ animationDelay: `${d}s` }} cx={C.x} cy={C.y} r={340} fill="none" stroke={BLUE} strokeWidth={4} />
      ))}
      {request && wave > 0 && <circle key={`${request.id}-${wave}`} className="burst" cx={C.x} cy={C.y} r={360} fill="none" stroke={BLUE} strokeWidth={10} />}

      {state.people.map((p, index) => {
        const invite = request?.invites.find((i) => i.personId === p.id);
        if (!invite) return null;
        const look = LOOK[invite.status];
        const to = place(p, index);
        return (
          <g key={`${request!.id}-${p.id}-${invite.status === "accepted" ? "yes" : "line"}`} className="grow" style={{ animationDelay: `${(index % 3) * 0.12}s` }}>
            <path d={link(to)} fill="none" stroke={look.colour} strokeWidth={look.width} strokeDasharray={look.dash} strokeLinecap="round" opacity={focus && focus !== p.id ? 0.25 : 1} className={invite.status === "asked" ? "march" : undefined} />
            {(invite.status === "asked" || invite.status === "accepted") && [0, 0.7].map((delay) => (
              // The signal travels out while asking, and back to Gerald once someone says yes.
              <circle key={`${invite.status}-${delay}`} className="signal" r={7} fill={look.colour} opacity={focus && focus !== p.id ? 0.25 : 1}>
                <animateMotion dur="1.4s" begin={`${delay}s`} repeatCount="indefinite" path={link(to)} keyPoints={invite.status === "accepted" ? "1;0" : "0;1"} keyTimes="0;1" calcMode="linear" />
              </circle>
            ))}
          </g>
        );
      })}

      {state.people.map((p, index) => {
        const { x, y } = place(p, index);
        const invite = request?.invites.find((i) => i.personId === p.id);
        const candidate = request?.candidates.find((c) => c.personId === p.id);
        const ruledOut = !!candidate && !candidate.eligible;
        const look = invite ? LOOK[invite.status] : undefined;
        const word = look?.word ?? (ruledOut ? short(candidate.reasons[0] ?? "Ruled out") : request ? "Not asked yet" : p.relationship);
        const yes = invite?.status === "accepted";
        const faded = ruledOut || invite?.status === "covered" || invite?.status === "expired";
        return (
          <g key={p.id} className="node" opacity={focus ? (focus === p.id ? 1 : 0.3) : faded ? 0.5 : 1} role="button" tabIndex={0} aria-pressed={focus === p.id} onMouseDown={(e) => e.preventDefault()} aria-label={`${p.name}, ${p.relationship}: ${word}`} onClick={() => onFocus(p.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFocus(p.id); } }}>
            {yes && <circle className="halo" style={{ transformOrigin: `${x}px ${y}px` }} cx={x} cy={y} r={44} fill="none" stroke={GREEN} strokeWidth={6} />}
            <g key={invite?.status ?? "idle"} className={invite ? "pop" : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
              <circle cx={x} cy={y} r={44} fill={yes ? GREEN : CARD} stroke={look?.colour ?? (ruledOut ? GREY : INK)} strokeWidth={invite ? 6 : 3} strokeDasharray={ruledOut ? "6 7" : undefined} />
              <text x={x} y={y + 10} textAnchor="middle" fontSize={30} fontWeight={800} fill={yes ? BG : INK}>{p.name[0]}</text>
            </g>
            <text x={x} y={y + 70} textAnchor="middle" fontSize={22} fontWeight={800} fill={INK} stroke={BG} strokeWidth={6} paintOrder="stroke">{p.name}</text>
            <text x={x} y={y + 92} textAnchor="middle" fontSize={17} fontWeight={600} fill={look?.colour ?? GREY} stroke={BG} strokeWidth={6} paintOrder="stroke">{word}</text>
          </g>
        );
      })}

      <circle cx={C.x} cy={C.y} r={66} fill={CORE} />
      <text x={C.x} y={C.y + 2} textAnchor="middle" fontSize={26} fontWeight={800} fill="#fff">{state.elder.name}</text>
      <text x={C.x} y={C.y + 28} textAnchor="middle" fontSize={17} fill="#fff">{state.elder.age}</text>
    </svg>
  );
}

export default function NetworkPage() {
  const { state, now, offline, opened } = useLiveState();
  const [searched, setSearched] = useState<string | null>(null);
  const [dark, setDark] = useState(true);
  const [picked, setPicked] = useState<{ id: string; requestId: string } | null>(null);
  if (!state) return <main className="net dark min-h-screen p-8 text-2xl font-bold">{offline ? "Cannot reach the server." : "Loading the circle…"}</main>;

  const request = state.requests[state.requests.length - 1];
  // A highlight belongs to one request, so a new request or a reset clears it.
  const requestId = request?.id ?? "";
  const focus = picked?.requestId === requestId ? picked.id : null;
  const toggleFocus = (id: string) => setPicked(focus === id ? null : { id, requestId });
  // A new request plays the search once. Any answer ends it at once, and reduced motion skips it.
  const searching = !!request && request.status === "matching" && request.id !== opened && request.id !== searched
    && request.invites.every((i) => i.status === "asked")
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finishSearch = () => setSearched(requestId);
  const options = request?.candidates.filter((c) => c.eligible) ?? [];
  const ruledOut = request?.candidates.filter((c) => !c.eligible) ?? [];
  const name = (id: string) => state.people.find((p) => p.id === id)?.name ?? id;
  const yes = request?.invites.find((i) => i.status === "accepted");
  const elapsed = request ? (request.acceptedAt ?? now) - request.createdAt : 0;
  const headline = !request ? `${state.elder.name}'s circle is ready`
    : searching ? "Searching Gerald’s circle…"
    : request.status === "matching" ? "Asking the right people…"
    : request.status === "unfilled" ? "Nobody yet: alert the family"
    : request.status === "done" ? "Done ✓"
    : `${yes ? name(yes.personId) : "Someone"} said yes`;
  const gaps = circleGaps(state.people);

  return (
    <main className={`net ${dark ? "dark" : ""} flex min-h-screen flex-col gap-3 p-5`}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 key={headline} className="rise text-4xl font-extrabold tracking-tight" aria-live="polite">{headline}</h1>
          <p className="mt-1 text-xl text-[var(--n-grey)]">{request ? `“${request.originalText}”` : "Ask once. Someone you trust says yes."}</p>
          {offline && <p className="font-bold text-[var(--n-orange)]">Connection lost. Showing the last update.</p>}
        </div>
        <button type="button" onClick={() => setDark(!dark)} className="press ml-auto rounded-full border-2 border-[var(--n-line)] px-4 py-2 text-sm font-bold">{dark ? "Light view" : "Stage view"}</button>
        <div className={`rounded-3xl border-[3px] px-6 py-2 text-right transition-colors duration-500 ${request?.acceptedAt ? "border-[var(--n-green)] bg-[var(--n-green)] text-[var(--n-bg)]" : "border-[var(--n-ink)] bg-[var(--n-card)]"}`}>
          <p className="text-sm font-bold">{request?.acceptedAt ? "First yes in" : "Help clock"}</p>
          <p className="text-6xl font-extrabold tabular-nums tracking-tight">{!request ? "0:00.0" : request.status === "unfilled" ? "—" : clock(elapsed)}</p>
          <p className="text-xs">Demo measurement</p>
        </div>
      </header>

      <div className="grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="relative flex flex-col">
          <div className="relative">
            <div className={`transition-opacity duration-300 ${searching ? "opacity-0" : "opacity-100"}`} inert={searching}>
              <Graph state={state} request={request} focus={focus} onFocus={toggleFocus} />
            </div>
            {searching && <SearchWeb key={request.id} people={state.people} candidates={request.candidates} rest={state.people.map(place)} onDone={finishSearch} />}
          </div>
          {searching && <button type="button" onClick={finishSearch} className="press absolute right-0 bottom-0 rounded-full border-2 border-[var(--n-line)] bg-[var(--n-card)] px-4 py-2 text-sm font-bold">Skip (Esc)</button>}
          <ul className="pointer-events-none absolute bottom-0 left-0 rounded-2xl border border-[var(--n-line)] bg-[var(--n-card)] px-3 py-2 text-sm font-bold">
            {(["asked", "accepted", "declined"] as const).map((s) => (
              <li key={s} className="flex items-center gap-2">
                <svg width="34" height="8" aria-hidden="true"><line x1="3" y1="4" x2="31" y2="4" stroke={LOOK[s].colour} strokeWidth="5" strokeDasharray={s === "asked" ? "8 7" : s === "declined" ? "1 8" : undefined} strokeLinecap="round" /></svg>
                {LOOK[s].word}
              </li>
            ))}
          </ul>
        </div>
        <aside className="flex flex-col gap-3 overflow-y-auto lg:max-h-[calc(100vh-150px)]">
          {!request && <><h2 className="text-xl font-extrabold">Why each person</h2><p className="text-[var(--n-grey)]">Reasons appear as soon as Gerald asks.</p></>}
          {searching && (
            <>
              <h2 className="text-xl font-extrabold">Looking across {state.people.length} people</h2>
              <p className="text-[var(--n-grey)]">Checking who is able to help with this.</p>
              {state.people.map((p, i) => <div key={p.id} className="seek h-[58px] shrink-0 rounded-2xl bg-[var(--n-card)]" style={{ animationDelay: `${i * 0.09}s` }} />)}
            </>
          )}
          {request && !searching && (
            [["Who can help", options], ["Ruled out", ruledOut]] as const
          ).map(([title, list]) => list.length > 0 && (
            <section key={`${request.id}-${title}`} className="flex flex-col gap-2">
              <h2 className="flex items-baseline justify-between text-xl font-extrabold">{title}<span className="text-sm text-[var(--n-grey)]">{list.length} of {request.candidates.length}</span></h2>
              {list.map((c, i) => {
                const invite = request.invites.find((x) => x.personId === c.personId);
                const person = state.people.find((p) => p.id === c.personId);
                return (
                  <button type="button" key={c.personId} onClick={() => toggleFocus(c.personId)} aria-pressed={focus === c.personId} className={`rise press shrink-0 rounded-2xl border-2 bg-[var(--n-card)] px-4 py-2 text-left ${focus === c.personId ? "border-[var(--n-blue)]" : "border-[var(--n-line)]"} ${c.eligible ? "" : "opacity-75"}`} style={{ animationDelay: `${(c.eligible ? i : i + options.length) * 0.07}s` }}>
                    <span className="flex justify-between gap-2 font-bold">
                      <span>{name(c.personId)}</span>
                      <span style={{ color: invite ? LOOK[invite.status].colour : GREY }}>{invite ? LOOK[invite.status].word : c.eligible ? "Next in line" : "Ruled out"}</span>
                    </span>
                    {person && <span className="block text-sm">{person.relationship} · {person.km} km</span>}
                    <span className="block text-sm text-[var(--n-grey)]">{c.reasons.join(" · ")}{c.score > 0 && ` · score ${Math.round(c.score)}`}</span>
                  </button>
                );
              })}
            </section>
          ))}
          {gaps.map((g) => <p key={g} className="rounded-2xl border-[3px] border-[var(--n-orange)] bg-[var(--n-card)] p-3 font-bold text-[var(--n-orange)]">{g}</p>)}
          {request?.thankYou && <p className="rise rounded-2xl bg-[var(--n-core)] p-4 text-lg font-bold text-white">💛 “{request.thankYou}”</p>}
          {state.log.length > 0 && (
            <ol className="text-sm text-[var(--n-grey)]">{state.log.slice(-5).map((line, i) => <li key={`${i}-${line}`}>{line}</li>)}</ol>
          )}
        </aside>
      </div>
    </main>
  );
}
