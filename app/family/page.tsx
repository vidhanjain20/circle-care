"use client";
/* eslint-disable @next/next/no-img-element -- small local illustrations */
// BACKUP family screen, written while Shelly's version was pending.
import { useState } from "react";
import { plainGap, QUIET_DAYS, wholeDays } from "@/lib/explain";
import { circleGaps } from "@/lib/match";
import type { HelpRequest } from "@/lib/types";
import { BUTTON, CARD, useCircle } from "../v/useCircle";
import { Icon, Pill, Shell, Welcome } from "../ui/kit";

export default function FamilyPage() {
  const { state, now, offline } = useCircle();
  const [invited, setInvited] = useState(false);
  if (!state) return <main className="p-6 text-xl font-bold">{offline ? "Cannot reach Circle." : "Loading…"}</main>;

  const helper = (r: HelpRequest) => state.people.find((p) => p.id === r.invites.find((i) => i.status === "accepted")?.personId)?.name ?? "Someone";
  const describe = (r: HelpRequest) =>
    r.welcome === "no" ? "Dad said not today to a visit"
    : r.reachOut && r.status === "matching" ? "Circle has invited people to pop in on Dad"
    : r.reachOut && r.status === "accepted" ? (r.welcome ? `${helper(r)} is visiting Dad` : `${helper(r)} offered to visit`)
    : r.status === "done" ? `Done: ${helper(r)} helped`
    : r.status === "accepted" ? `${helper(r)} would love to ${r.kind === "call" ? "chat with Dad" : "help"}`
    : r.status === "unfilled" ? "Nobody yet: please call Dad"
    : state.log.some((l) => l.includes(r.id)) ? "Everyone has been asked: please call Dad"
    : "Finding someone";
  const latest = state.requests[state.requests.length - 1];
  const gaps = circleGaps(state.people).map(plainGap);

  return (
    <Shell current="/family" title="Family view">
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4 lg:py-6">
      <Welcome over="Priya · demo" greeting="Today" line="How Dad is being looked after." />
      {offline && <p className="font-bold text-no">Connection lost. Showing the last update.</p>}

      <h2 className="text-xl font-bold">{latest ? "Latest" : "No requests from Dad today"}</h2>
      <p aria-live="polite" className="sr-only">{latest ? describe(latest) : ""}</p>
      {[...state.requests].reverse().map((r) => (
        <article key={r.id} className={`${CARD} flex items-start gap-4`}>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky text-deep"><Icon name={r.kind === "call" ? "chat" : r.reachOut ? "heart" : "bag"} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">{r.reachOut ? "A friendly visit" : `“${r.originalText}”`}</p>
            <p className="text-muted">{describe(r)}</p>
            {r.thankYou && <p className="text-muted">Dad said: “{r.thankYou}”</p>}
          </div>
          <Pill tone={r.status === "matching" ? "sky" : r.status === "unfilled" ? "peach" : "green"}>{r.status === "matching" ? "Waiting" : r.status === "unfilled" ? "Needs you" : r.status === "done" ? "Done" : "Arranged"}</Pill>
        </article>
      ))}

      {gaps.map((gap) => (
        <section key={gap} className={`${CARD} flex flex-col gap-3 border-l-8 border-l-no`}>
          <p className="text-lg font-bold text-no">{gap}</p>
          <button type="button" onClick={() => setInvited(true)} className={`${BUTTON} border-line bg-white`}>Invite someone</button>
          {invited && <p role="status" className="text-sm">Inviting is not built in this demo. Nothing was sent.</p>}
        </section>
      ))}

      <section className={CARD}>
        <h2 className="mb-2 text-xl font-bold">Last contact</h2>
        <ul className="flex flex-col gap-2">
          {state.people.filter((p) => p.lastContactAt !== undefined).map((p) => {
            const days = wholeDays([p], now);
            return (
              <li key={p.id} className="flex items-center gap-3">
                <img src={`/avatars/${p.id}.svg`} alt="" width={40} height={40} className="h-10 w-10 rounded-full" />
                <span className="flex-1 font-bold">{p.name}</span>
                <span className="text-muted">{days === null ? "no record" : days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}</span>
                {days !== null && days >= QUIET_DAYS && <Pill tone="peach">Quiet</Pill>}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
    </Shell>
  );
}
