"use client";
import { useEffect, useState } from "react";
import { circleGaps } from "@/lib/match";
import type { HelpRequest, Invite, Person, State } from "@/lib/types";
import "./network.css";

const C = { x: 450, y: 400 };
const RINGS = [175, 252, 318];
// Fixed positions: ring by tier, angle by person.
const ANGLE: Record<string, number> = { priya: -90, nikki: -20, sam: 200, ade: 150, jo: 90, lee: 30 };

const INK = "#1a1a1a", BLUE = "#0b3d91", GREEN = "#146c2e", ORANGE = "#9a4a00", GREY = "#595959";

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

const short = (text: string) => (text.length > 30 ? `${text.slice(0, 29)}…` : text);

function clock(ms: number) {
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

function useLiveState() {
  const [state, setState] = useState<State | null>(null);
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true, busy = false;
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await fetch("/api/state", { cache: "no-store" });
        if (!r.ok) throw new Error();
        const next = (await r.json()) as State;
        if (alive) { setState(next); setOffline(false); }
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
  return { state, now, offline };
}

function Graph({ state, request }: { state: State; request?: HelpRequest }) {
  const matching = request?.status === "matching";
  const wave = request ? Math.max(0, ...request.invites.map((i) => i.wave)) : 0;
  return (
    <svg viewBox="0 0 900 830" className="h-full max-h-[calc(100vh-150px)] w-full" role="img" aria-label="Gerald's circle. The list beside this picture gives the same information in words.">
      <defs>
        <radialGradient id="glow"><stop offset="0%" stopColor="#0b3d91" stopOpacity="0.16" /><stop offset="100%" stopColor="#0b3d91" stopOpacity="0" /></radialGradient>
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
            <line x1={C.x} y1={C.y} x2={to.x} y2={to.y} stroke={look.colour} strokeWidth={look.width} strokeDasharray={look.dash} strokeLinecap="round" className={invite.status === "asked" ? "march" : undefined} />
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
          <g key={p.id} className="node" opacity={faded ? 0.5 : 1}>
            {yes && <circle className="halo" style={{ transformOrigin: `${x}px ${y}px` }} cx={x} cy={y} r={44} fill="none" stroke={GREEN} strokeWidth={6} />}
            <g key={invite?.status ?? "idle"} className={invite ? "pop" : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
              <circle cx={x} cy={y} r={44} fill={yes ? GREEN : "#ffffff"} stroke={look?.colour ?? (ruledOut ? GREY : INK)} strokeWidth={invite ? 6 : 3} strokeDasharray={ruledOut ? "6 7" : undefined} />
              <text x={x} y={y + 10} textAnchor="middle" fontSize={30} fontWeight={800} fill={yes ? "#ffffff" : INK}>{p.name[0]}</text>
            </g>
            <text x={x} y={y + 70} textAnchor="middle" fontSize={22} fontWeight={800} fill={INK} stroke="#fffbf5" strokeWidth={6} paintOrder="stroke">{p.name}</text>
            <text x={x} y={y + 92} textAnchor="middle" fontSize={17} fontWeight={600} fill={look?.colour ?? GREY} stroke="#fffbf5" strokeWidth={6} paintOrder="stroke">{word}</text>
          </g>
        );
      })}

      <circle cx={C.x} cy={C.y} r={66} fill={BLUE} />
      <text x={C.x} y={C.y + 2} textAnchor="middle" fontSize={26} fontWeight={800} fill="#fff">{state.elder.name}</text>
      <text x={C.x} y={C.y + 28} textAnchor="middle" fontSize={17} fill="#fff">{state.elder.age}</text>
    </svg>
  );
}

export default function NetworkPage() {
  const { state, now, offline } = useLiveState();
  if (!state) return <main className="p-8 text-2xl font-bold">{offline ? "Cannot reach the server." : "Loading the circle…"}</main>;

  const request = state.requests[state.requests.length - 1];
  const name = (id: string) => state.people.find((p) => p.id === id)?.name ?? id;
  const yes = request?.invites.find((i) => i.status === "accepted");
  const elapsed = request ? (request.acceptedAt ?? now) - request.createdAt : 0;
  const headline = !request ? `${state.elder.name}'s circle is ready`
    : request.status === "matching" ? "Finding the right person…"
    : request.status === "unfilled" ? "Nobody yet: alert the family"
    : request.status === "done" ? "Done ✓"
    : `${yes ? name(yes.personId) : "Someone"} said yes`;
  const gaps = circleGaps(state.people);

  return (
    <main className="net flex min-h-screen flex-col gap-3 p-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 key={headline} className="rise text-4xl font-extrabold tracking-tight" aria-live="polite">{headline}</h1>
          <p className="mt-1 text-xl text-muted">{request ? `“${request.originalText}”` : "Ask once. Someone you trust says yes."}</p>
          {offline && <p className="font-bold text-no">Connection lost. Showing the last update.</p>}
        </div>
        <div className={`rounded-3xl border-[3px] px-6 py-2 text-right transition-colors duration-500 ${request?.acceptedAt ? "border-yes bg-yes text-white" : "border-foreground bg-white"}`}>
          <p className="text-sm font-bold">{request?.acceptedAt ? "First yes in" : "Help clock"}</p>
          <p className="text-6xl font-extrabold tabular-nums tracking-tight">{!request ? "0:00.0" : request.status === "unfilled" ? "—" : clock(elapsed)}</p>
          <p className="text-xs">Demo measurement</p>
        </div>
      </header>

      <div className="grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Graph state={state} request={request} />
        <aside className="flex flex-col gap-3 overflow-y-auto lg:max-h-[calc(100vh-150px)]">
          <h2 className="text-xl font-extrabold">Why each person</h2>
          {!request && <p className="text-muted">Reasons appear as soon as Gerald asks.</p>}
          {request?.candidates.map((c, i) => {
            const invite = request.invites.find((x) => x.personId === c.personId);
            return (
              <div key={`${request.id}-${c.personId}`} className="rise rounded-2xl border-2 border-foreground/15 bg-white px-4 py-2" style={{ animationDelay: `${i * 0.06}s` }}>
                <p className="flex justify-between gap-2 font-bold">
                  <span>{name(c.personId)}</span>
                  <span style={{ color: invite ? LOOK[invite.status].colour : GREY }}>{invite ? LOOK[invite.status].word : c.eligible ? "Waiting" : "Ruled out"}</span>
                </p>
                <p className="text-sm text-muted">{c.reasons.join(" · ")}{c.score > 0 && ` · score ${Math.round(c.score)}`}</p>
              </div>
            );
          })}
          {gaps.map((g) => <p key={g} className="rounded-2xl border-[3px] border-no bg-white p-3 font-bold text-no">{g}</p>)}
          {request?.thankYou && <p className="rise rounded-2xl bg-brand p-4 text-lg font-bold text-white">💛 “{request.thankYou}”</p>}
          {state.log.length > 0 && (
            <ol className="text-sm text-muted">{state.log.slice(-5).map((line, i) => <li key={`${i}-${line}`}>{line}</li>)}</ol>
          )}
        </aside>
      </div>
    </main>
  );
}
