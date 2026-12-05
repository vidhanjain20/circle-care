"use client";
/* eslint-disable @next/next/no-img-element -- small local illustrations */
import { useEffect, useState } from "react";
import { plainGap, plainReasons } from "@/lib/explain";
import { circleGaps } from "@/lib/match";
import type { State } from "@/lib/types";
import Circle, { LOOK } from "./Circle";
import Reasoning from "./Reasoning";
import { Brand } from "../ui/kit";
import "./network.css";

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

export default function NetworkPage() {
  const { state, now, offline, opened } = useLiveState();
  const [searched, setSearched] = useState<string | null>(null);
  const [replay, setReplay] = useState<{ id: string; run: number; on: boolean }>({ id: "", run: 0, on: false });
  const [picked, setPicked] = useState<{ id: string; requestId: string } | null>(null);
  if (!state) return <main className="net min-h-screen p-8 text-2xl font-bold">{offline ? "Cannot reach the server." : "Loading the circle…"}</main>;

  const request = state.requests[state.requests.length - 1];
  // A highlight belongs to one request, so a new request or a reset clears it.
  const requestId = request?.id ?? "";
  const focus = picked?.requestId === requestId ? picked.id : null;
  const toggleFocus = (id: string) => setPicked(focus === id ? null : { id, requestId });
  // A new request plays the working-out once. Any answer ends it at once; reduced motion skips it.
  const first = !!request && request.status === "matching" && request.id !== opened && request.id !== searched
    && request.invites.every((i) => i.status === "asked")
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const searching = !!request && (first || (replay.on && replay.id === requestId));
  const finishSearch = () => { setSearched(requestId); setReplay((r) => ({ ...r, on: false })); };
  const playAgain = () => setReplay((r) => ({ id: requestId, run: r.run + 1, on: true }));
  const options = request?.candidates.filter((c) => c.eligible) ?? [];
  const ruledOut = request?.candidates.filter((c) => !c.eligible) ?? [];
  const name = (id: string) => state.people.find((p) => p.id === id)?.name ?? id;
  const yes = request?.invites.find((i) => i.status === "accepted");
  const elapsed = request ? (request.acceptedAt ?? now) - request.createdAt : 0;
  const headline = !request ? `${state.elder.name}'s circle is ready`
    : searching ? "Working out who to ask…"
    : request.welcome === "no" ? "Not today, and that's fine"
    : request.status === "matching" ? (request.reachOut ? "Inviting people to pop in…" : "Asking the right people…")
    : request.status === "unfilled" ? "Nobody yet: alert the family"
    : request.status === "done" ? "Done ✓"
    : request.welcome === "yes" ? `${yes ? name(yes.personId) : "Someone"} is coming over`
    : `${yes ? name(yes.personId) : "Someone"} would love to ${request.reachOut ? "visit" : request.kind === "call" ? "chat" : "help"}`;
  const canReachOut = !searching && request?.status !== "matching" && !(request?.reachOut && request.status === "accepted");
  const reachOut = () => { fetch("/api/reachout", { method: "POST" }).catch(() => {}); };
  const gaps = circleGaps(state.people).map(plainGap);

  return (
    <main className="net flex min-h-screen flex-col gap-3 px-8 py-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="mr-auto self-center"><Brand /></div>
        <div className="order-first w-full md:order-none md:w-auto md:flex-1">
          <h1 key={headline} className="rise font-display text-4xl text-deep" aria-live="polite">{headline}</h1>
          <p className="mt-1 text-xl text-muted">{!request ? "Ask once. Someone you trust says yes." : request.reachOut ? "Gerald did not ask. People are invited to offer a visit." : `“${request.originalText}”`}</p>
          {offline && <p className="font-bold text-no">Connection lost. Showing the last update.</p>}
        </div>
        <div className="text-right">
          <p className={`text-7xl font-extrabold tabular-nums leading-none tracking-tight ${request?.acceptedAt ? "text-yes" : ""}`}>{!request ? "0:00.0" : request.status === "unfilled" ? "—" : clock(elapsed)}</p>
          <p className="mt-1 text-base font-bold">{request?.acceptedAt ? (request.reachOut ? "to the first offer" : "from ask to first yes") : "help clock"} <span className="font-normal text-muted">· demo measurement</span></p>
        </div>
      </header>

      <div className="grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div className="relative flex flex-col">
          <Circle state={state} request={request} searching={searching} run={replay.run} focus={focus} onFocus={toggleFocus} onSearchDone={finishSearch} />
          {searching ? (
            <button type="button" onClick={finishSearch} className="press absolute right-0 bottom-0 rounded-full bg-foreground px-5 py-2 text-sm font-bold text-background">Skip (Esc)</button>
          ) : request && (
            <ul className="pointer-events-none absolute bottom-0 left-0 rounded-2xl bg-background/90 px-3 py-2 text-sm font-bold">
              {(["asked", "accepted", "declined"] as const).map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <svg width="46" height="14" aria-hidden="true"><line x1="7" y1="7" x2="39" y2="7" stroke={LOOK[k].colour} strokeWidth="9" strokeDasharray={k === "asked" ? "12 10" : k === "declined" ? "1 14" : undefined} strokeLinecap="round" /></svg>
                  {LOOK[k].word}
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="flex flex-col gap-3 overflow-y-auto lg:max-h-[calc(100vh-150px)]">
          {!request && <p className="text-lg text-muted">When Gerald asks, you will see who can help and why.</p>}
          {searching && request && <Reasoning key={`${requestId}:${replay.run}`} state={state} request={request} />}
          {request && !searching && <button type="button" onClick={playAgain} className="press self-start rounded-full bg-brand px-5 py-2 font-bold text-white">▶ Show the working-out</button>}
          {request && !searching && (
            [["Who can help", options], ["Not this time", ruledOut]] as const
          ).map(([title, list]) => list.length > 0 && (
            <section key={`${request.id}-${title}`} className="flex flex-col">
              <h2 className="mb-1 text-xl font-extrabold tracking-tight">{title} <span className="font-normal text-muted">{list.length}</span></h2>
              {list.map((c, i) => {
                const invite = request.invites.find((x) => x.personId === c.personId);
                const person = state.people.find((p) => p.id === c.personId);
                return (
                  <button type="button" key={c.personId} onClick={() => toggleFocus(c.personId)} aria-pressed={focus === c.personId} className={`rise press flex shrink-0 items-center gap-3 rounded-2xl px-2 py-2 text-left ${focus === c.personId ? "bg-foreground/10" : ""}`} style={{ animationDelay: `${(c.eligible ? i : i + options.length) * 0.07}s` }}>
                    <img src={`/avatars/${c.personId}.svg`} alt="" width={52} height={52} className={`h-13 w-13 rounded-full ${c.eligible ? "" : "opacity-50 grayscale"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2 font-extrabold">
                        <span>{name(c.personId)}</span>
                        <span className="text-sm" style={{ color: invite ? LOOK[invite.status].colour : "#595959" }}>{invite ? LOOK[invite.status].word : c.eligible ? (request.status === "matching" ? "Next in line" : "Not needed") : ""}</span>
                      </span>
                      {person && !c.eligible && <span className="block text-sm">{person.relationship} · {person.km} km</span>}
                      <span className="block text-sm text-muted">{(person ? plainReasons(c, person, request.kind) : c.reasons).join(" · ")}{c.score > 0 && ` · score ${Math.round(c.score)}`}</span>
                    </span>
                  </button>
                );
              })}
            </section>
          ))}
          {canReachOut && <button type="button" onClick={reachOut} className="press self-start rounded-full border-2 border-brand bg-white px-5 py-2 font-bold text-brand">Simulate a quiet week</button>}
          {gaps.map((g) => <p key={g} className="rounded-2xl border-[3px] border-no bg-white p-3 font-bold text-no">{g}</p>)}
          {request?.thankYou && <p className="rise rounded-2xl bg-brand p-4 text-lg font-bold text-white">“{request.thankYou}”<span className="block text-sm font-normal">Gerald says thank you</span></p>}
          {!searching && state.log.length > 0 && (
            <ol className="text-sm text-muted">{state.log.slice(-5).map((line, i) => <li key={`${i}-${line}`}>{line}</li>)}</ol>
          )}
        </aside>
      </div>
    </main>
  );
}
