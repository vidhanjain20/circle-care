"use client";
import { useEffect, useRef, useState } from "react";
import type { HelpRequest, Invite, State } from "@/lib/types";
import { canListen, canSpeak, listen, speak } from "@/lib/voice";
import { loadProfile, MOCK_PROFILE, saveProfile, type ElderProfile } from "./profile";
import { MOCK_VOLUNTEERS } from "./mockVolunteers";
import ProfileView from "./ProfileView";
import { Btn, Card, FOCUS } from "./ui";
import { Icon, Pill, Shell, Tile, Timeline, Welcome } from "../ui/kit";

type View = "home" | "confirm" | "request" | "outcome" | "profile";

const TILES = [
  { icon: "bag", tone: "green", label: "Shopping", line: "Someone picks it up", text: "Could someone pick up some shopping for me?" },
  { icon: "chat", tone: "peach", label: "A chat", line: "Hear a friendly voice", text: "I'd like a chat, could someone call me?" },
  { icon: "reach", tone: "lavender", label: "Reach something", line: "From a high shelf", text: "Could someone visit and reach something down from a high shelf?" },
  { icon: "seat", tone: "sky", label: "Sit with me", line: "Some company at home", text: "Could someone visit and sit with me for a while?" },
] as const;
const THANKS = ["Thank you so much!", "Thank you, that really helped.", "Thank you, see you soon."];
const SIZES = [{ label: "A", px: 18 }, { label: "A+", px: 20 }, { label: "A++", px: 24 }];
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
  const [comfort, setComfort] = useState(false);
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
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/avatars/${accepter.personId}.svg`} alt="" width={64} height={64} className="h-16 w-16 rounded-full" />
          <div><h2 className="text-[1.3em] font-bold">{accepterName}</h2><p className="text-muted">{v?.relationship ?? person?.relationship ?? ""} · demo profile</p></div>
        </div>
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
                      <span className="rounded-full bg-sky px-2 text-[0.75em] font-bold text-deep">self-reported</span>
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
    <p className="rounded-2xl bg-sky p-4 text-deep"><span className="font-bold">You asked:</span> {request.originalText}</p>
  ) : null;

  const backBtn = (
    <Btn tall={tall} variant="secondary" onClick={goHome}>
      <Icon name="home" /> Back to start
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
        <p className="text-[1.4em] font-bold leading-snug rounded-3xl bg-sky p-6 text-deep">{text}</p>
        <Btn tall={tall} disabled={busy} onClick={() => send(text.trim())}>Yes, send it</Btn>
        <Btn tall={tall} variant="secondary" onClick={() => setView("home")}>No, change it</Btn>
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
    const who = offer.invites.find((i) => i.status === "accepted")!.personId;
    body = (
      <div className={`flex flex-col ${gap}`}>
        <div className="rounded-3xl bg-peach p-6 text-center text-deep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/avatars/${who}.svg`} alt="" width={96} height={96} className="mx-auto h-24 w-24 rounded-full border-4 border-white" />
          <h1 className="mt-4 font-display text-[1.9em] leading-tight">{offerLine}</h1>
        </div>
        <Btn tall={tall} disabled={busy} onClick={() => answerOffer(offer.id, "yes")}><Icon name="check" /> Yes, why not</Btn>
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
          <h1 className="font-display text-[2.2em] leading-tight text-deep">{headline}</h1>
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
            <Btn key={t} tall={tall} disabled={thanksBusy} onClick={() => sendThanks(t)}>{t}</Btn>
          ))}
          <Card>
            <h2 className="text-[1.3em] font-bold mb-3">Say it yourself</h2>
            {micOk && (
              <Btn tall={tall} variant="secondary" className="mb-3" onClick={() => startMic("thanks")} aria-pressed={listening === "thanks"}>
                <Icon name="mic" /> {listening === "thanks" ? "Listening… tap to stop" : "Speak your thanks"}
              </Btn>
            )}
            <label className="block">
              <span className="sr-only">Your thank-you message</span>
              <textarea
                rows={3}
                maxLength={200}
                value={thanksText}
                onChange={(e) => setThanksText(e.target.value)}
                className={`w-full rounded-2xl border-2 border-[#6f7f77] bg-white p-3 text-[1em] text-[#24332d] ${FOCUS}`}
              />
            </label>
            <Btn tall={tall} className="mt-3" disabled={!thanksText.trim() || thanksBusy} onClick={() => sendThanks(thanksText)}>
              Send thank you
            </Btn>
          </Card>
          {thanksErr && <p className="font-bold">Something went wrong. Please try again.</p>}
        </div>
      );
    } else {
      const sentAt = request ? new Date(request.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
      body = (
        <div className={`flex flex-col ${gap}`}>
          <div><h1 className="font-display text-[1.9em] leading-tight text-deep">Asking your circle</h1>{request && <p className="text-muted">“{request.originalText}”</p>}</div>
          <Timeline steps={[
            { title: "Sent", line: sentAt, done: !!request },
            { title: request?.invites.length ? `Asked ${request.invites.length} people` : "Choosing who to ask", line: request?.invites.map((x) => nameOf(x.personId)).join(", ") ?? "", done: !!request?.invites.length },
            { title: "Waiting for a reply", line: "We'll tell you here", done: false },
          ]} />
          {request && request.invites.length > 0 && (
            <ul className="flex flex-col gap-2">
              {request.invites.map((x) => (
                <li key={x.personId} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/avatars/${x.personId}.svg`} alt="" width={44} height={44} className="h-11 w-11 rounded-full" />
                  <span className="flex-1 font-bold">{nameOf(x.personId)}</span>
                  <Pill tone={x.status === "asked" || x.status === "expired" ? "sky" : "grey"}>{STATUS_WORDS[x.status]}</Pill>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted">You don&apos;t need to do anything.</p>
        </div>
      );
    }
  } else {
    const today = now ? new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "Today";
    body = (
      <div className={`flex flex-col ${gap}`}>
        <Welcome photo over={today} greeting={`Hello, ${profile.name}!`} line="We’re here for you." />
        {notice && <p role="alert" className="rounded-2xl bg-peach p-4 font-bold text-deep">{notice}</p>}

        <section className="rounded-3xl border border-line bg-[#eef5ef]">
          <button type="button" aria-expanded={comfort} onClick={() => setComfort(!comfort)} className={`flex w-full items-center gap-4 rounded-3xl p-4 text-left ${FOCUS}`}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mint text-deep"><Icon name="sliders" /></span>
            <span className="flex-1"><span className="block font-bold text-deep">Make Circle comfortable for you</span><span className="block text-[0.8em] text-muted">Text size, reading aloud and your details</span></span>
            <Icon name="arrow" className={`h-5 w-5 transition-transform ${comfort ? "rotate-90" : ""}`} />
          </button>
          {comfort && (
            <div className="flex flex-col gap-3 px-4 pb-4">
              <div role="group" aria-label="Text size" className="flex gap-2">
                {SIZES.map((size, i) => (
                  <button key={size.label} type="button" aria-pressed={sizeIdx === i} aria-label={`Text size ${size.label}`} onClick={() => setSizeChoice(i)} style={{ minHeight: tall ? 80 : 64 }} className={`flex-1 rounded-2xl border-2 font-bold ${sizeIdx === i ? "border-brand bg-brand text-white" : "border-[#6f7f77] bg-white"} ${FOCUS}`}>{size.label}</button>
                ))}
              </div>
              {speakOk && <Btn tall={tall} variant="secondary" role="switch" aria-checked={readAloud} onClick={() => setReadChoice(!readAloud)}>Read replies aloud: {readAloud ? "on" : "off"}</Btn>}
              <Btn tall={tall} variant="secondary" onClick={() => setView("profile")}><Icon name="person" /> My details</Btn>
              {hints.map((h) => <p key={h} className="text-[0.8em] text-muted">{h}</p>)}
            </div>
          )}
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className={`flex flex-col ${gap}`}>
            <section aria-labelledby="need">
              <h2 id="need" className="mb-3 text-[1.3em] font-bold">How can we help today?</h2>
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${tall ? "gap-4" : "gap-3"}`}>
                {TILES.map((t) => <Tile key={t.label} tone={t.tone} icon={t.icon} title={t.label} line={t.line} disabled={busy} onClick={() => send(t.text)} />)}
              </div>
            </section>
            <Card>
              <section aria-labelledby="own" className="flex flex-col gap-4">
                <h2 id="own" className="text-[1.15em] font-bold">Or tell us in your own words</h2>
                {micOk ? (
                  <Btn tall={tall} variant="secondary" onClick={() => startMic("ask")} aria-pressed={listening === "ask"}><Icon name="mic" /> {listening === "ask" ? "Listening… tap to stop" : "Tap and speak"}</Btn>
                ) : (
                  <p>Typing works too. Just write what you need below.</p>
                )}
                {micNote && <p className="font-bold">{micNote}</p>}
                <label className="block">
                  <span className="sr-only">What do you need?</span>
                  <textarea ref={areaRef} rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="I’m out of milk" className={`w-full rounded-2xl border-2 border-[#6f7f77] bg-white p-4 ${FOCUS}`} />
                </label>
                <Btn tall={tall} disabled={!text.trim()} onClick={() => setView("confirm")}>Next <Icon name="arrow" /></Btn>
              </section>
            </Card>
          </div>
          <section className="rounded-3xl border border-line bg-[#eef5ef] p-5">
            <p className="flex items-center gap-2 text-[0.75em] font-bold text-brand"><Icon name="heart" className="h-4 w-4" />Daily check-in</p>
            {checkin === "good" ? (
              <p className="mt-2 text-[1.15em] font-bold">Lovely, glad to hear it.</p>
            ) : (
              <>
                <h2 className="mt-2 mb-3 text-[1.1em] font-bold">{quiet ? "It’s been a quiet week. Would you like some company?" : "How are you today?"}</h2>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={() => answerCheckin("good")} className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-mint p-2 text-center text-[0.8em] font-bold text-deep active:scale-[0.97] ${FOCUS}`}><Icon name="smile" />I’m good</button>
                  <button type="button" disabled={busy} onClick={() => answerCheckin("company")} className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-peach p-2 text-center text-[0.8em] font-bold text-deep active:scale-[0.97] ${FOCUS}`}><Icon name="chat" />I’d like company</button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <Shell current="/elder" title="Your care space">
      <div style={{ fontSize: SIZES[sizeIdx].px }} className="leading-snug">
        <main className="mx-auto flex max-w-[1080px] flex-col gap-6 px-4 py-5 lg:px-10">
          <p className="sr-only" aria-live="polite">{announce}</p>
          <div className={view === "home" && !offer ? "" : "mx-auto w-full max-w-[640px]"}>{body}</div>
        </main>
      </div>
    </Shell>
  );
}
