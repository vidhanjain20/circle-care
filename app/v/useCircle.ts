"use client";
// BACKUP screens. Shared polling for the volunteer and family pages.
import { useCallback, useEffect, useRef, useState } from "react";
import type { State } from "@/lib/types";

export function useCircle() {
  const [state, setState] = useState<State | null>(null);
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const next = (await r.json()) as State;
      if (turn !== latest.current) return; // a newer reply is on its way
      setState(next);
      setNow(Date.now());
      setOffline(false);
    } catch {
      if (turn === latest.current) setOffline(true);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const every = setInterval(refresh, 1500);
    return () => { clearTimeout(first); clearInterval(every); };
  }, [refresh]);

  return { state, now, offline, refresh };
}

export const BUTTON = "min-h-14 w-full rounded-2xl border-2 px-5 py-3 text-lg font-bold transition-transform duration-100 active:scale-[0.97] disabled:opacity-60 focus-visible:outline-[6px] focus-visible:outline-offset-2 focus-visible:outline-brand";
export const CARD = "rounded-3xl border border-line bg-white p-5 shadow-[0_6px_20px_#1843330a]";
