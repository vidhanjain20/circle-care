"use client";
/* eslint-disable @next/next/no-img-element -- small local illustrations */
// BACKUP volunteer screen, written while Shelly's version was pending.
import { useParams } from "next/navigation";
import { useState } from "react";
import { plainReasons, QUIET_DAYS, wholeDays } from "@/lib/explain";
import type { HelpRequest, Kind } from "@/lib/types";
import { BUTTON, CARD, useCircle } from "../useCircle";
import { Pill, Shell, Welcome } from "../../ui/kit";
import "../rise.css";

const ASK: Record<Kind, string> = {
  errand: "needs a hand",
  call: "would like a chat",
  visit: "would like a visit",
  health_support: "would like someone with him",
};

export default function VolunteerPage() {
  const { id } = useParams<{ id: string }>();
  const { state, now, offline, refresh } = useCircle();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [addresses, setAddresses] = useState<Record<string, string>>({});

  if (!state) return <main className="p-6 text-xl font-bold">{offline ? "Cannot reach Circle." : "Loading…"}</main>;
  const me = state.people.find((p) => p.id === id);
  if (!me) return <main className="p-6 text-xl font-bold">No one here by that name.</main>;

  const mine = state.requests.filter((r) => r.invites.some((i) => i.personId === id));
  const status = (r: HelpRequest) => r.invites.find((i) => i.personId === id)!.status;
  // A promise already made comes first; otherwise the newest request.
  const request = mine.find((r) => r.status === "accepted" && status(r) === "accepted") ?? mine[mine.length - 1];
  const invite = request?.invites.find((i) => i.personId === id);
  const [words, ...notes] = invite?.message.split("\n\n") ?? [];
  const mineAsCandidate = request?.candidates.find((c) => c.personId === id);
  const why = request && mineAsCandidate && plainReasons(mineAsCandidate, me, request.kind).join(", ");
  const elder = me.relationship === "daughter" ? "Dad" : state.elder.name;
  const quiet = wholeDays([me], now);
  const address = request ? addresses[request.id] ?? (typeof window === "undefined" ? "" : sessionStorage.getItem(`address:${request.id}`) ?? "") : "";

  const offered = !!request?.reachOut;
  async function showAddress() {
    await post(`/api/requests/${request!.id}/address`, { personId: id });
  }

  async function post(path: string, body: object) {
    setBusy(true);
    setProblem("");
    try {
      const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const reply = await r.json();
      if (!r.ok) setProblem(reply.error ?? "That did not work. Please try again.");
      else if (reply.address) {
        const rid = reply.request?.id ?? request!.id;
        sessionStorage.setItem(`address:${rid}`, reply.address);
        setAddresses((all) => ({ ...all, [rid]: reply.address }));
      }
    } catch {
      setProblem("No connection. Please try again.");
    }
    await refresh();
    setBusy(false);
  }
  const answer = (a: "yes" | "no") => post(`/api/requests/${request!.id}/respond`, { personId: id, answer: a });

  return (
    <Shell current={`/v/${me.id}`} title="Helper workspace">
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4 lg:py-6">
      <Welcome over="Your community, closer" greeting={`Hello, ${me.name}!`} line="A little kindness goes a long way." />
      {offline && <p className="font-bold text-no">Connection lost. Showing the last update.</p>}
      {problem && <p role="alert" className="font-bold text-no">{problem}</p>}

      <div aria-live="polite" className="flex flex-col gap-4">
        {!request && <div className={CARD}><h2 className="text-xl font-bold">Nothing needed right now</h2><p className="text-muted">New requests will appear here.</p></div>}

        {request && invite?.status === "asked" && (
          <article className={`${CARD} flex flex-col gap-3`}>
            <div className="flex items-center gap-3">
              <img src="/avatars/gerald.svg" alt="" width={56} height={56} className="h-14 w-14 rounded-full" />
              <p className="flex-1 font-bold">{elder}<span className="block text-sm font-normal text-muted">You are {elder === "Dad" ? "his daughter" : `his ${me.relationship}`}</span></p>
              <Pill tone="sky">Waiting for a reply</Pill>
            </div>
            <h2 className="text-2xl font-bold">{offered ? `Fancy popping in on ${elder}?` : `${elder} ${ASK[request.kind]}`}</h2>
            <p className="text-lg">{words}</p>
            {notes.length > 0 && <p className="rounded-2xl bg-peach p-4 whitespace-pre-line">{notes.join("\n\n")}</p>}
            {why && <p className="rounded-2xl bg-mint p-4 text-deep"><span className="block text-sm font-bold">Why you?</span>{why}</p>}
            <p className="text-sm text-muted">No rush. It stays pending until you answer or someone else says yes.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" disabled={busy} onClick={() => answer("yes")} className={`${BUTTON} border-brand bg-brand text-white`}>{offered ? "Yes, I'd love to" : "I can help"}</button>
              <button type="button" disabled={busy} onClick={() => answer("no")} className={`${BUTTON} border-line bg-white`}>{offered ? "Not right now" : "Not this time"}</button>
            </div>
          </article>
        )}

        {request && offered && invite?.status === "accepted" && request.status === "accepted" && (
          !request.welcome ? <h1 className="py-8 text-center text-3xl font-extrabold tracking-tight">Lovely. Checking {elder} fancies a visit…</h1> : (
            <>
              <h1 className="rise rounded-3xl bg-yes p-6 text-center text-3xl font-extrabold text-white">{elder} says come on over</h1>
              {address ? <p className={CARD}><span className="block text-sm font-bold text-yes">Only you were sent this</span>{address}</p>
                : <button type="button" disabled={busy} onClick={showAddress} className={`${BUTTON} border-brand bg-white text-brand`}>Show the address</button>}
            </>
          )
        )}
        {request && offered && request.welcome === "no" && invite?.status === "accepted" && <h1 className="text-3xl font-extrabold tracking-tight">Not today. Thank you for offering.</h1>}

        {request && !offered && invite?.status === "accepted" && request.status === "accepted" && (
          <>
            <div className="rise rounded-3xl bg-yes p-6 text-center text-white">
              <h1 className="text-3xl font-extrabold tracking-tight">You&apos;re the one</h1>
              <p className="text-5xl font-extrabold tabular-nums">{Math.max(0, Math.round(((request.acceptedAt ?? 0) - request.createdAt) / 1000))}s</p>
              <p className="text-sm">from ask to yes · demo measurement</p>
            </div>
            <p className={`${CARD} text-lg font-bold`}>{words}</p>
            {notes.length > 0 && <p className="rounded-3xl bg-peach p-5 whitespace-pre-line">{notes.join("\n\n")}</p>}
            {request.kind !== "call" && <p className={CARD}><span className="block text-sm font-bold text-yes">Only you were sent this</span>{address || "Address not available on this device."}</p>}
          </>
        )}

        {request && invite?.status === "accepted" && request.status === "done" && request.welcome !== "no" && (
          request.thankYou ? (
            <div className="rise py-10 text-center">
              <img src="/avatars/gerald.svg" alt="" width={128} height={128} className="mx-auto h-32 w-32 rounded-full" />
              <h1 className="mt-5 text-3xl font-extrabold tracking-tight">“{request.thankYou}”</h1>
              <p className="mt-2 text-muted">{state.elder.name}</p>
            </div>
          ) : <h1 className="text-3xl font-extrabold tracking-tight">Done. Thank you.</h1>
        )}

        {invite?.status === "covered" && <h1 className="text-3xl font-extrabold tracking-tight">Covered. Someone else is helping.</h1>}
        {invite?.status === "declined" && <h1 className="text-3xl font-extrabold tracking-tight">No problem. We&apos;ll ask someone else.</h1>}
        {invite?.status === "expired" && <h1 className="text-3xl font-extrabold tracking-tight">This request has closed.</h1>}
      </div>

      {quiet !== null && quiet >= QUIET_DAYS && (
        <section className={`${CARD} flex flex-col gap-3`}>
          <p className="text-lg font-bold">{quiet} days since you checked on {elder}. Say hello?</p>
          <button type="button" disabled={busy} onClick={() => post("/api/contact", { personId: id })} className={`${BUTTON} border-brand bg-white text-brand`}>I&apos;ve said hello</button>
        </section>
      )}

      <div className="flex flex-col gap-3">
        {request && invite?.status === "accepted" && request.status === "accepted" && (!offered || request.welcome === "yes") && (
          <button type="button" disabled={busy} onClick={() => post(`/api/requests/${request.id}/complete`, { personId: id })} className={`${BUTTON} min-h-20 border-yes bg-yes text-2xl text-white`}>Mark as done</button>
        )}
      </div>
    </main>
    </Shell>
  );
}
