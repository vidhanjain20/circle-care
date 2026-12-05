"use client";
import { useEffect, useRef, useState } from "react";
import type { HelpRequest, Invite, State } from "@/lib/types";
import { canListen, canSpeak, listen, speak } from "@/lib/voice";
import { loadProfile, MOCK_PROFILE, saveProfile, type ElderProfile } from "./profile";
import { MOCK_VOLUNTEERS } from "./mockVolunteers";
import ProfileView from "./ProfileView";
import { Btn, Card, FOCUS } from "./ui";

type View = "home" | "confirm" | "request" | "outcome" | "profile";

const TILES = [
  { icon: "🛒", label: "Shopping", text: "Could someone pick up some shopping for me?" },
  { icon: "🪜", label: "Reach something", text: "Could someone visit and reach something down from a high shelf?" },
  { icon: "💬", label: "A chat", text: "I'd like a chat, could someone call me?" },
  { icon: "🛋️", label: "Come and sit with me", text: "Could someone visit and sit with me for a while?" },
];
const THANKS = ["Thank you so much!", "Thank you, that really helped.", "Thank you, see you soon."];
const SIZES = [{ label: "A", px: 22 }, { label: "A+", px: 26 }, { label: "A++", px: 30 }];
const DAY = 86_400_000;

const STATUS_WORDS: Record<Invite["status"], string> = {
  asked: "pending",
  declined: "can't today",
  expired: "pending",
  covered: "someone else is helping",
  accepted: "would love to",
};

type Outcome = { msg: string };
type Resp =
  | { kind: "request"; id: string }
  | { kind: "clarify"; question: string }
  | { kind: "outcome"; msg: string };

async function parseResp(res: Response): Promise<Resp> {
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 429)
    return { kind: "outcome", msg: "You've asked 5 times today. Please ring Priya if you need more help." };
  if (typeof body.needsClarification === "string") return { kind: "clarify", question: body.needsClarification };
  if (res.ok && typeof body.id === "string") return { kind: "request", id: body.id };
  return { kind: "outcome", msg: "Something went wrong. Please try again." };
}

export default function ElderPage() {
  const [state, setState] = useState<State | null>(null);
  const [now, setNow] = useState(0);
  const [view, setView] = useState<View>("home");
  const [text, setText] = useState("");
  const [reqId, setReqId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkin, setCheckin] = useState<"open" | "good">("open");
  const [profile, setProfile] = useState<ElderProfile>(MOCK_PROFILE);
  const [sizeChoice, setSizeChoice] = useState<number | null>(null);
  const [readChoice, setReadChoice] = useState<boolean | null>(null);
  const [micOk, setMicOk] = useState(false);
  const [speakOk, setSpeakOk] = useState(false);
  const [listening, setListening] = useState<"ask" | "thanks" | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [thanksText, setThanksText] = useState("");
  const [thanksSent, setThanksSent] = useState<Record<string, string>>({});
  const [thanksBusy, setThanksBusy] = useState(false);
  const [thanksErr, setThanksErr] = useState(false);
  const spoken = useRef(new Set<string>());
  const micSession = useRef(0);
  const stopRef = useRef<(() => void) | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const [focusArea, setFocusArea] = useState(false);

  // Load device-only things after mount (avoids hydration mismatch).
  useEffect(() => {
    const t = setTimeout(() => {
      setProfile(loadProfile());
      setMicOk(canListen());
      setSpeakOk(canSpeak());
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Poll state every second.
  useEffect(() => {
    let alive = true;
    let inFlight = false; // never let an older reply arrive after a newer one
    let logLength = 0;
    const tick = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const r = await fetch("/api/state", { cache: "no-store" });
        if (r.ok && alive) {
          const next = (await r.json()) as State;
          if (next.log.length < logLength) {
            // The log only grows, so a shorter one means the demo was reset.
            micSession.current++;
            stopRef.current?.();
            setListening(null);
            setView("home");
            setReqId(null);
            setOutcome(null);
            setNotice(null);
            setText("");
            setThanksText("");
            setThanksErr(false);
            setCheckin("open");
          }
          logLength = next.log.length;
          setState(next);
          setNow(Date.now());
        }
      } catch {
        /* keep last known state */
      }
      inFlight = false;
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const request: HelpRequest | undefined = state?.requests.find((r) => r.id === reqId);
  const people = state?.people ?? [];
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id;

  const acc = profile.accessibility;
  const sizeIdx = sizeChoice ?? (acc.sight ? 1 : 0);
  const readAloud = (readChoice ?? acc.sight) && speakOk;
  const tall = acc.dexterity;

  const accepter = request?.invites.find((i) => i.status === "accepted");
  const accepterName = accepter ? nameOf(accepter.personId) : "Someone";
  const headline = request?.reachOut ? `${accepterName} is coming over`
    : request?.kind === "call" ? `${accepterName} would love to talk to you`
    : `${accepterName} would love to help, and is coming`;
  const doneLine = `${accepterName} ${request?.reachOut ? "has visited" : "has helped"}. Would you like to say thank you?`;

  // Someone offering a visit. It only reaches Gerald once a real person has offered.
  const offer = state?.requests.find((r) => r.reachOut && r.status === "accepted" && !r.welcome);
  const offerer = offer ? nameOf(offer.invites.find((i) => i.status === "accepted")!.personId) : "";
  const offerLine = offer ? `${offerer} would like to pay you a visit` : "";
  useEffect(() => {
    if (!offer?.id || spoken.current.has(`${offer.id}:offer`)) return;
    spoken.current.add(`${offer.id}:offer`);
    if (readAloud) speak(offerLine);
  }, [offer?.id, offerLine, readAloud]);

  // Speak each (request, status) line once only.
  const status = request?.status;
  const requestId = request?.id;
  useEffect(() => {
    if (!requestId || (status !== "accepted" && status !== "done")) return;
    const key = `${requestId}:${status}`;
    if (spoken.current.has(key)) return;
    spoken.current.add(key);
    if (readAloud) speak(status === "accepted" ? headline : doneLine);
  }, [requestId, status, readAloud, headline, doneLine]);

  useEffect(() => {
    if (focusArea && view === "home" && areaRef.current) {
      areaRef.current.focus();
      const t = setTimeout(() => setFocusArea(false), 0);
      return () => clearTimeout(t);
    }
  }, [focusArea, view]);

  // swap for Maron's daysSinceContact from lib/checkin once built
  const contacts = people.map((p) => p.lastContactAt).filter((x): x is number => typeof x === "number");
  const days = contacts.length && now ? Math.floor((now - Math.max(...contacts)) / DAY) : 0;
  const quiet = days >= 5;

  // Drop any live microphone session so it cannot change the screen later.
  const cancelMic = () => {
    micSession.current++;
    stopRef.current?.();
    stopRef.current = null;
    setListening(null);
  };

  const goHome = () => {
    cancelMic();
    setView("home");
    setReqId(null);
    setOutcome(null);
    setNotice(null);
    setText("");
    setThanksText("");
    setThanksErr(false);
  };

  const handle = (r: Resp) => {
    if (r.kind === "request") {
      setReqId(r.id);
      setText("");
      setNotice(null);
      setView("request");
    } else if (r.kind === "clarify") {
      setNotice(r.question);
      setView("home");
      setFocusArea(true);
    } else {
      setOutcome({ msg: r.msg });
      setView("outcome");
    }
  };

  const send = async (t: string) => {
    if (busy) return;
    cancelMic();
    setBusy(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t }),
      });
      handle(await parseResp(res));
    } catch {
      handle({ kind: "outcome", msg: "Something went wrong. Please try again." });
    }
    setBusy(false);
  };

  const answerCheckin = async (answer: "good" | "company") => {
    if (busy) return;
    cancelMic();
    setBusy(true);
    try {
      const res = await fetch("/api/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      if (answer === "good") {
        if (res.ok) setCheckin("good");
        else handle({ kind: "outcome", msg: "Something went wrong. Please try again." });
      } else handle(await parseResp(res));
    } catch {
      handle({ kind: "outcome", msg: "Something went wrong. Please try again." });
    }
    setBusy(false);
  };

  const answerOffer = async (id: string, answer: "yes" | "no") => {
    if (busy) return;
    cancelMic();
    setBusy(true);
    try {
      const res = await fetch(`/api/requests/${id}/welcome`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer }) });
      if (!res.ok) handle({ kind: "outcome", msg: "Something went wrong. Please try again." });
      else if (answer === "yes") handle({ kind: "request", id });
      else handle({ kind: "outcome", msg: "That's fine. Maybe another day." });
    } catch {
      handle({ kind: "outcome", msg: "Something went wrong. Please try again." });
    }
    setBusy(false);
  };

  const sendThanks = async (t: string) => {
    if (!request || !t.trim() || thanksBusy) return;
    setThanksBusy(true);
    setThanksErr(false);
    try {
      const res = await fetch(`/api/requests/${request.id}/thanks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t.trim().slice(0, 200) }),
      });
      if (res.ok) setThanksSent((s) => ({ ...s, [request.id]: accepterName }));
      else setThanksErr(true);
    } catch {
      setThanksErr(true);
    }
    setThanksBusy(false);
  };

  const startMic = (target: "ask" | "thanks") => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    setMicNote(null);
    let latest = "";
    const setter = target === "ask" ? setText : setThanksText;
    setListening(target);
    const session = ++micSession.current;
    stopRef.current = listen({
      onText: (t) => {
        if (session !== micSession.current) return;
        latest = t;
        setter(t);
      },
      onEnd: () => {
        if (session !== micSession.current) return;
        setListening(null);
        stopRef.current = null;
        if (latest.trim()) {
          if (target === "ask") setView("confirm");
        }
      },
      onError: (m) => {
        if (session !== micSession.current) return;
        if (m !== "aborted" && m !== "no-speech") setMicNote("I couldn't hear that. You can type instead.");
      },
    });
  };

  const updateProfile = (p: ElderProfile) => {
    setProfile(p);
    saveProfile(p);
  };

  const gap = tall ? "gap-8" : "gap-6";
  const asked = request?.invites.filter((i) => i.status === "asked").map((i) => nameOf(i.personId)) ?? [];
  const askedLine =
    asked.length === 0
      ? "Asking people who might be able to help…"
      : `Asking ${asked.length > 1 ? asked.slice(0, -1).join(", ") + " and " + asked[asked.length - 1] : asked[0]}…`;

  const volunteerCard = () => {
    if (!accepter) return null;
    const person = people.find((p) => p.id === accepter.personId);
    const v = MOCK_VOLUNTEERS[accepter.personId];
    return (
      <Card>
        <p className="inline-block rounded-lg border-[3px] border-[#24332d] px-2 text-[0.8em] font-bold mb-2">Demo profile</p>
        <h2 className="text-[1.3em] font-bold">{accepterName}</h2>
        <p>{v?.relationship ?? person?.relationship ?? ""}</p>
        {v && (
          <dl className="mt-3 flex flex-col gap-2">
            <div><dt className="font-bold">How far away</dt><dd>{v.approxDistance}</dd></div>
            <div><dt className="font-bold">Happy to help with</dt><dd>{v.tasksHappyToDo.join(", ")}</dd></div>
            <div><dt className="font-bold">When they are free</dt><dd>{v.availability}</dd></div>
            {v.certificates.length > 0 && (
              <div>
                <dt className="font-bold">Certificates</dt>
                <dd>
                  {v.certificates.map((c) => (
                    <span key={c.name} className="mr-2">
                      {c.name}{" "}
                      <span className="rounded-lg border-[3px] border-[#24332d] px-2 text-[0.75em] font-bold">self-reported</span>
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        )}
      </Card>
    );
  };

  const youAsked = acc.memory && request && !request.reachOut ? (
    <p className="rounded-xl border-[3px] border-[#24332d] bg-white p-4"><span className="font-bold">You asked:</span> {request.originalText}</p>
  ) : null;

  const backBtn = (
    <Btn tall={tall} variant="secondary" onClick={goHome}>
      <span aria-hidden>🏠</span> Back to start
    </Btn>
  );

  const hints: string[] = [];
  if (acc.sight) hints.push("Bigger writing and spoken replies are on because you told us about your sight.");
  if (acc.dexterity) hints.push("Bigger buttons are on because you told us about hand tremors.");
  if (acc.memory) hints.push("We show what you asked because you told us about memory.");

  // Short status line for screen readers (not the whole screen, which would re-read as Gerald types).
  const announce =
    view === "outcome" ? outcome?.msg ?? ""
    : offer && view === "home" ? offerLine
    : view !== "request" || !request ? ""
    : request.status === "accepted" ? headline
    : request.status === "done" ? (request && thanksSent[request.id] ? `Thank you sent to ${thanksSent[request.id]}` : doneLine)
    : request.status === "unfilled" ? "Nobody could come just now. Please ring Priya."
    : askedLine;

  let body: React.ReactNode;
  if (view === "profile") {
    body = <ProfileView profile={profile} onChange={updateProfile} onBack={() => setView("home")} tall={tall} />;
  } else if (view === "confirm") {
    body = (
      <div className={`flex flex-col ${gap}`}>
        <h1 className="text-[1.8em] font-extrabold">Send this?</h1>
        <p className="text-[1.4em] font-bold leading-snug rounded-2xl border-[3px] border-[#24332d] bg-white p-5">{text}</p>
        <Btn tall={tall} disabled={busy} onClick={() => send(text.trim())}><span aria-hidden>✅</span> Yes, send it</Btn>
        <Btn tall={tall} variant="secondary" onClick={() => setView("home")}><span aria-hidden>✏️</span> No, change it</Btn>
      </div>
    );
  } else if (view === "outcome") {
    body = (
      <div className={`flex flex-col ${gap}`}>
        <h1 className="text-[1.6em] font-extrabold leading-snug">{outcome?.msg}</h1>
        {backBtn}
      </div>
    );
  } else if (offer && view === "home") {
    body = (
      <div className={`flex flex-col ${gap}`}>
        <h1 className="text-[2.2em] font-extrabold leading-tight">{offerLine}</h1>
        <Btn tall={tall} disabled={busy} onClick={() => answerOffer(offer.id, "yes")}><span aria-hidden>🫖</span> Yes, why not</Btn>
        <Btn tall={tall} variant="secondary" disabled={busy} onClick={() => answerOffer(offer.id, "no")}>Not today</Btn>
      </div>
    );
  } else if (view === "request") {
    const st = request?.status;
    const sentTo = request ? thanksSent[request.id] : undefined;
    if (st === "unfilled") {
      body = (
        <div className={`flex flex-col ${gap}`}>
          <h1 className="text-[1.6em] font-extrabold leading-snug">Nobody could come just now. Please ring Priya.</h1>
          {youAsked}
          {backBtn}
        </div>
      );
    } else if (st === "accepted") {
      body = (
        <div className={`flex flex-col ${gap}`}>
          <h1 className="text-[2.6em] font-extrabold leading-tight">{headline}</h1>
          {youAsked}
          {volunteerCard()}
        </div>
      );
    } else if (st === "done" && sentTo) {
      body = (
        <div className={`flex flex-col ${gap}`}>
          <h1 className="text-[1.8em] font-extrabold leading-snug">Thank you sent to {sentTo} ✓</h1>
          {backBtn}
        </div>
      );
    } else if (st === "done") {
      body = (
        <div className={`flex flex-col ${gap}`}>
          <h1 className="text-[1.8em] font-extrabold leading-snug">{accepterName} has helped. Would you like to say thank you?</h1>
          {THANKS.map((t) => (
            <Btn key={t} tall={tall} disabled={thanksBusy} onClick={() => sendThanks(t)}><span aria-hidden>💛</span> {t}</Btn>
          ))}
          <Card>
            <h2 className="text-[1.3em] font-bold mb-3">Say it yourself</h2>
            {micOk && (
              <Btn tall={tall} variant="secondary" className="mb-3" onClick={() => startMic("thanks")} aria-pressed={listening === "thanks"}>
                <span aria-hidden>🎤</span> {listening === "thanks" ? "Listening… tap to stop" : "Speak your thanks"}
              </Btn>
            )}
            <label className="block">
              <span className="sr-only">Your thank-you message</span>
              <textarea
                rows={3}
                maxLength={200}
                value={thanksText}
                onChange={(e) => setThanksText(e.target.value)}
                className={`w-full rounded-xl border-[3px] border-[#24332d] bg-white p-3 text-[1em] text-[#24332d] ${FOCUS}`}
              />
            </label>
            <Btn tall={tall} className="mt-3" disabled={!thanksText.trim() || thanksBusy} onClick={() => sendThanks(thanksText)}>
              <span aria-hidden>📨</span> Send thank you
            </Btn>
          </Card>
          {thanksErr && <p className="font-bold">Something went wrong. Please try again.</p>}
        </div>
      );
    } else {
      body = (
        <div className={`flex flex-col ${gap}`}>
          <h1 className="text-[1.8em] font-extrabold leading-snug">{askedLine}</h1>
          {youAsked}
          {request && request.invites.length > 0 && (
            <ul className="flex flex-col gap-2">
              {request.invites.map((i) => (
                <li key={i.personId} className="rounded-xl border-[3px] border-[#24332d] bg-white p-4 flex justify-between gap-3">
                  <span className="font-bold">{nameOf(i.personId)}</span>
                  <span>{STATUS_WORDS[i.status]}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[1.15em]">You don&apos;t need to do anything. I&apos;ll tell you when someone says yes.</p>
        </div>
      );
    }
  } else {
    body = (
      <div className={`flex flex-col ${gap}`}>
        {notice && (
          <p role="alert" className="rounded-2xl border-[3px] border-[#24332d] bg-[#fce8cd] p-4 font-bold">{notice}</p>
        )}
        <Card>
          {checkin === "good" ? (
            <p className="text-[1.3em] font-bold">Lovely, glad to hear it.</p>
          ) : (
            <>
              <h2 className="text-[1.4em] font-bold mb-4">
                {quiet ? "It's been a quiet week. Would you like some company?" : "How are you today?"}
              </h2>
              <div className="flex flex-col gap-3">
                <Btn tall={tall} variant="secondary" disabled={busy} onClick={() => answerCheckin("good")}><span aria-hidden>🙂</span> I&apos;m good</Btn>
                <Btn tall={tall} disabled={busy} onClick={() => answerCheckin("company")}><span aria-hidden>🫖</span> I&apos;d like company</Btn>
              </div>
            </>
          )}
        </Card>

        <section aria-labelledby="need">
          <h2 id="need" className="text-[1.6em] font-extrabold mb-3">What do you need?</h2>
          <div className={`grid grid-cols-1 sm:grid-cols-2 ${tall ? "gap-5" : "gap-4"}`}>
            {TILES.map((t) => (
              <button
                key={t.label}
                type="button"
                disabled={busy}
                onClick={() => send(t.text)}
                style={{ minHeight: tall ? 120 : 96 }}
                className={`rounded-2xl border-[3px] border-[#24332d] bg-white p-4 flex flex-col items-center justify-center gap-2 font-bold text-[1.1em] text-center disabled:opacity-60 ${FOCUS}`}
              >
                <span aria-hidden className="text-[2em]">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="own" className={`flex flex-col ${tall ? "gap-5" : "gap-4"}`}>
          <h2 id="own" className="text-[1.6em] font-extrabold">Or tell me in your own words</h2>
          {micOk ? (
            <Btn tall={tall} variant="secondary" onClick={() => startMic("ask")} aria-pressed={listening === "ask"}>
              <span aria-hidden className="text-[1.5em]">🎤</span> {listening === "ask" ? "Listening… tap to stop" : "Tap and speak"}
            </Btn>
          ) : (
            <p>Typing works too. Just write what you need below.</p>
          )}
          {micNote && <p className="font-bold">{micNote}</p>}
          <label className="block">
            <span className="sr-only">What do you need?</span>
            <textarea
              ref={areaRef}
              rows={4}
              maxLength={500}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={`w-full rounded-xl border-[3px] border-[#24332d] bg-white p-4 text-[1.1em] text-[#24332d] ${FOCUS}`}
            />
          </label>
          <Btn tall={tall} disabled={!text.trim()} onClick={() => setView("confirm")}><span aria-hidden>➡️</span> Next</Btn>
        </section>
      </div>
    );
  }

  return (
    <div style={{ colorScheme: "light", background: "#FFFDF7", color: "#24332d", fontSize: SIZES[sizeIdx].px }} className="min-h-screen leading-snug">
      <main className="mx-auto max-w-[640px] px-4 py-6 flex flex-col gap-6">
        <header className="flex flex-col gap-4">
          {view === "home" && <p className="text-[2em] font-extrabold" role="heading" aria-level={1}>Hello {profile.name}</p>}
          <div className="flex flex-wrap gap-3 items-center">
            <div role="group" aria-label="Text size" className="flex gap-2">
              {SIZES.map((s, i) => (
                <button
                  key={s.label}
                  type="button"
                  aria-pressed={sizeIdx === i}
                  aria-label={`Text size ${s.label}`}
                  onClick={() => setSizeChoice(i)}
                  style={{ minHeight: tall ? 80 : 64, minWidth: 64 }}
                  className={`rounded-xl border-[3px] border-[#24332d] font-bold px-3 ${sizeIdx === i ? "bg-[#24332d] text-white" : "bg-white"} ${FOCUS}`}
                >
                  {sizeIdx === i ? "✓ " : ""}{s.label}
                </button>
              ))}
            </div>
            {speakOk && (
              <button
                type="button"
                role="switch"
                aria-checked={readAloud}
                onClick={() => setReadChoice(!readAloud)}
                style={{ minHeight: tall ? 80 : 64 }}
                className={`rounded-xl border-[3px] border-[#24332d] font-bold px-3 ${readAloud ? "bg-[#24332d] text-white" : "bg-white"} ${FOCUS}`}
              >
                <span aria-hidden>🔊</span> Read replies aloud: {readAloud ? "on" : "off"}
              </button>
            )}
          </div>
          {view === "home" && !offer && (
            <Btn tall={tall} variant="secondary" onClick={() => setView("profile")}><span aria-hidden>👤</span> My details</Btn>
          )}
          {view === "home" && !offer && hints.length > 0 && (
            <ul className="text-[0.8em] list-disc pl-6">{hints.map((h) => <li key={h}>{h}</li>)}</ul>
          )}
        </header>
        <p className="sr-only" aria-live="polite">{announce}</p>
        {body}
      </main>
    </div>
  );
}
