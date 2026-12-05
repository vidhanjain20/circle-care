// Browser-only voice helpers. Safe to import from a client component.

type RecAlt = { transcript: string };
type RecResult = { isFinal: boolean; 0: RecAlt; length: number };
type RecEvent = { resultIndex: number; results: { length: number; [i: number]: RecResult } };
type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
};
type RecCtor = new () => Rec;
type WinWithRec = Window & { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };

function recCtor(): RecCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as WinWithRec;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function canListen(): boolean {
  return !!recCtor();
}

export function listen(opts: {
  onText(text: string, final: boolean): void;
  onEnd(): void;
  onError(msg: string): void;
}): () => void {
  const Ctor = recCtor();
  if (!Ctor) {
    opts.onError("Listening is not supported here.");
    opts.onEnd();
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = "en-GB";
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => {
    let text = "";
    let final = false;
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      if (e.results[i].isFinal) final = true;
    }
    opts.onText(text.trim(), final);
  };
  rec.onerror = (e) => opts.onError(e.error || "error");
  rec.onend = () => opts.onEnd();
  try {
    rec.start();
  } catch {
    opts.onError("Could not start the microphone.");
    opts.onEnd();
  }
  return () => {
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  };
}

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speak(text: string): void {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  u.rate = 0.9;
  const voice = synth.getVoices().find((v) => v.lang === "en-GB" || v.lang === "en_GB");
  if (voice) u.voice = voice;
  synth.speak(u);
}
