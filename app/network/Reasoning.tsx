"use client";
/* eslint-disable @next/next/no-img-element -- small local avatars */
// The working-out, step by step, beside the web. Every line comes from the real matching result.
import { useEffect, useState } from "react";
import { plainReasons, ruleFor, scoreParts } from "@/lib/explain";
import type { HelpRequest, State } from "@/lib/types";
import { STEPS } from "./Circle";

const KIND = { errand: "an errand", call: "a chat", visit: "a visit", health_support: "help with a device" } as const;
const PART = ["#28634e", "#2b5f93", "#8a4b00", "#6a52a3"];

export default function Reasoning({ state, request }: { state: State; request: HelpRequest }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const tick = setInterval(() => setT((performance.now() - start) / 1000), 100);
    return () => clearInterval(tick);
  }, []);
  const person = (id: string) => state.people.find((p) => p.id === id)!;
  const best = request.candidates.filter((c) => c.eligible).sort((a, b) => b.score - a.score);
  const head = (text: string) => <p className="text-sm font-bold text-brand">{text}</p>;

  return (
    <section className="flex flex-col gap-3" aria-label="How Circle is working this out">
      <div className="rise rounded-2xl bg-mint p-3">
        {head(request.reachOut ? "1 · A quiet week (simulated)" : "1 · Understanding the words")}
        <p className="text-lg font-bold">{request.reachOut ? "Gerald has not asked for anything." : `“${request.originalText}”`}</p>
        {t > 0.7 && <p className="rise">{request.reachOut ? <>Circle looks for someone to offer <b>a visit</b>.</> : <>This is <b>{KIND[request.kind]}</b>.</>}</p>}
      </div>
      {t > STEPS.open && <div className="rise rounded-2xl bg-sky p-3">{head("2 · Choosing the rule")}<p>{ruleFor(request.kind)}</p></div>}
      {t > STEPS.check && t < STEPS.score && (
        <div>
          {head("3 · Checking each person")}
          {state.people.map((p, i) => {
            const at = STEPS.check + i * STEPS.each;
            const c = request.candidates.find((x) => x.personId === p.id);
            if (t < at || !c) return null;
            const decided = t > at + STEPS.each * 0.7;
            return (
              <div key={p.id} className="rise flex items-center gap-3 py-1.5">
                <img src={`/avatars/${p.id}.svg`} alt="" width={36} height={36} className={`h-9 w-9 rounded-full ${decided && !c.eligible ? "opacity-50 grayscale" : ""}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{p.name} <span className="font-normal text-muted">· {p.km} km · layer {p.tier}</span></span>
                  <span className={`block text-sm ${decided ? (c.eligible ? "text-yes" : "text-no") : "text-muted"}`}>{!decided ? "checking…" : c.eligible ? "✓ can help" : `✕ ${plainReasons(c, p, request.kind)[0]}`}</span>
                </span>
              </div>
            );
          })}
        </div>
      )}
      {t > STEPS.score && (
        <div>
          {head(`4 · Putting ${best.length} in order`)}
          {best.map((c, i) => {
            const parts = scoreParts(c, person(c.personId), request.kind);
            return (
              <div key={c.personId} className="rise py-1.5" style={{ animationDelay: `${i * 0.2}s` }}>
                <p className="flex justify-between font-bold"><span>{i + 1}. {person(c.personId).name}</span><span>{Math.round(c.score)}</span></p>
                <div className="flex h-3 overflow-hidden rounded-full bg-foreground/10">
                  {parts.map((part, j) => <span key={part.label} title={`${part.label}: ${part.value}`} className="grow-bar block h-full" style={{ width: `${part.value}%`, background: PART[j], animationDelay: `${i * 0.2 + j * 0.12}s` }} />)}
                </div>
              </div>
            );
          })}
          {best.length === 0 && <p className="font-bold text-no">Nobody fits this rule today.</p>}
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">{["Trust", "Nearness", "Free now", "Fair turn"].map((label, j) => <span key={label}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: PART[j] }} />{label}</span>)}</p>
        </div>
      )}
      {t > STEPS.ask && request.invites.length > 0 && (
        <div className="rise rounded-2xl bg-peach p-3">
          {head(`5 · Pinpointed and ${request.reachOut ? "invited" : "asked"}: ${request.invites.map((i) => person(i.personId).name).join(", ")}`)}
          <p className="text-sm whitespace-pre-line">{request.invites[0].message.split("\n\n")[0]}</p>
        </div>
      )}
      <p className="text-xs text-muted">A replay of how fixed rules chose who to ask. Demo data.</p>
    </section>
  );
}
