"use client";
// Gerald's circle as free-floating portraits joined by thick ribbons.
// Every position is a spring, so searching, answering and dragging flow into one another.
import { useEffect, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { HelpRequest, Invite, State } from "@/lib/types";

export const SEARCH_MS = 3800;
export const LOOK: Record<Invite["status"], { word: string; colour: string; dash?: string; width: number }> = {
  asked: { word: "Asked", colour: "#0b3d91", dash: "26 20", width: 13 },
  accepted: { word: "Said yes ✓", colour: "#146c2e", width: 22 },
  declined: { word: "Can't today", colour: "#9a4a00", dash: "1 24", width: 13 },
  covered: { word: "Covered", colour: "#595959", width: 0 },
  expired: { word: "No answer", colour: "#595959", width: 0 },
};

const HOME = { x: 450, y: 385 };
// Loose, uneven seats. People are placed by hand so nothing looks like a diagram.
const SEAT: Record<string, [number, number]> = {
  priya: [368, 104], nikki: [705, 232], lee: [722, 548], jo: [462, 650], ade: [172, 575], sam: [180, 232],
};
const BLOB = ["#c9d8ef", "#f4cbb2", "#cfe3c8"];

type Body = { x: number; y: number; vx: number; vy: number };
type Props = { state: State; request?: HelpRequest; searching: boolean; focus: string | null; onFocus: (id: string) => void; onSearchDone: () => void };

function seat(id: string, i: number): [number, number] {
  return SEAT[id] ?? [HOME.x + Math.cos(i * 2.4) * 290, HOME.y + Math.sin(i * 2.4) * 260];
}

function ribbon(b: Body, sway: number) {
  const dx = b.x - HOME.x, dy = b.y - HOME.y;
  const nx = -dy * sway, ny = dx * sway;
  return `M ${HOME.x} ${HOME.y} C ${HOME.x + dx * 0.3 + nx} ${HOME.y + dy * 0.3 + ny}, ${HOME.x + dx * 0.7 - nx} ${HOME.y + dy * 0.7 - ny}, ${b.x} ${b.y}`;
}

export default function Circle(props: Props) {
  const live = useRef(props);
  const bodies = useRef(new Map<string, Body>());
  const nodes = useRef(new Map<string, SVGGElement>());
  const paths = useRef(new Map<string, SVGPathElement>());
  const drag = useRef<{ id: string; dx: number; dy: number; moved: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => { live.current = props; });

  const searchKey = props.searching ? props.request?.id : null;
  const searchStart = useRef(0);
  useEffect(() => {
    if (!searchKey) return;
    searchStart.current = performance.now();
    const end = () => live.current.onSearchDone();
    const timer = setTimeout(end, SEARCH_MS);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") end(); };
    window.addEventListener("keydown", key);
    return () => { clearTimeout(timer); window.removeEventListener("keydown", key); };
  }, [searchKey]);

  useLayoutEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, previous = performance.now();
    const tick = (time: number) => {
      const { state, request, searching } = live.current;
      const dt = Math.min(Math.max(time - previous, 0) / 1000, 1 / 30);
      previous = time;
      const t = Math.max(0, time - searchStart.current) / 1000;
      const progress = Math.min(1, t / (SEARCH_MS / 1000));
      state.people.forEach((p, i) => {
        const [sx, sy] = seat(p.id, i);
        let b = bodies.current.get(p.id);
        if (!b) bodies.current.set(p.id, (b = { x: sx, y: sy, vx: 0, vy: 0 }));
        const invite = request?.invites.find((x) => x.personId === p.id);
        const out = request?.candidates.some((c) => c.personId === p.id && !c.eligible);
        // Where this person is heading: closer when they say yes, further when they cannot help.
        const pull = invite?.status === "accepted" ? 0.66 : invite?.status === "declined" ? 1.06 : out ? 1.07 : 1;
        let tx = HOME.x + (sx - HOME.x) * pull, ty = HOME.y + (sy - HOME.y) * pull, response = 0.55, damping = 0.9;
        if (searching) {
          // One continuous swirl that tightens, opens and loosens, each person on their own path.
          const base = Math.atan2(sy - HOME.y, sx - HOME.x);
          const turn = Math.sin(progress * Math.PI) * 3.4 + Math.sin(t * 2.3 + i * 1.7) * 0.45;
          const reach = 235 + Math.sin(t * 3.6 + i * 2.2) * 85 - Math.sin(progress * Math.PI * 3) * 45;
          tx = HOME.x + Math.cos(base + turn) * reach * 1.15;
          ty = HOME.y + Math.sin(base + turn) * reach * 0.95;
          response = 0.5; damping = 0.75;
        }
        const held = drag.current?.id === p.id;
        if (!held) {
          if (still.matches) { b.x = tx; b.y = ty; b.vx = b.vy = 0; }
          else {
            const k = (2 * Math.PI / response) ** 2, c = 2 * damping * Math.sqrt(k);
            for (let n = 0; n < 3; n++) {
              b.vx += (k * (tx - b.x) - c * b.vx) * (dt / 3);
              b.vy += (k * (ty - b.y) - c * b.vy) * (dt / 3);
              b.x += b.vx * (dt / 3);
              b.y += b.vy * (dt / 3);
            }
          }
        }
        nodes.current.get(p.id)?.setAttribute("transform", `translate(${b.x} ${b.y})`);
        const sway = searching ? Math.sin(t * 4 + i) * 0.34 : (i % 2 ? 0.13 : -0.13) - (b.vx + b.vy) * 0.00012;
        paths.current.get(p.id)?.setAttribute("d", ribbon(b, sway));
      });
      frame = requestAnimationFrame(tick);
    };
    tick(previous);
    return () => cancelAnimationFrame(frame);
  }, []);

  const point = (e: ReactPointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  };
  const { state, request, searching, focus } = props;

  return (
    <svg ref={svg} viewBox="0 20 900 765" className="h-full max-h-[calc(100vh-165px)] w-full touch-none select-none" role="group" aria-label="Gerald's circle. The list beside this picture gives the same information in words.">
      <defs><clipPath id="face"><circle r="54" /></clipPath><clipPath id="elder"><circle r="82" /></clipPath></defs>
      {/* Soft flat shapes behind the circle, like cut paper. */}
      <path d="M170 160C330 40 640 60 770 220S800 600 620 690 230 720 130 580 40 260 170 160Z" fill={BLOB[0]} opacity="0.28" />
      <path d="M300 215C440 160 640 235 640 390S540 585 390 560 235 470 232 375 220 247 300 215Z" fill={BLOB[1]} opacity="0.32" />

      {state.people.map((p) => {
        const invite = request?.invites.find((x) => x.personId === p.id);
        const look = invite && LOOK[invite.status];
        const dim = focus && focus !== p.id ? 0.15 : 1;
        return (
          <path key={p.id} ref={(el) => { if (el) paths.current.set(p.id, el); }} fill="none" strokeLinecap="round"
            stroke={searching ? "#0b3d91" : look?.colour ?? "#0b3d91"}
            strokeWidth={searching ? 16 : look?.width ?? 0}
            strokeDasharray={searching ? undefined : look?.dash}
            opacity={(searching ? 0.2 : 1) * dim}
            className={`ribbon ${!searching && invite?.status === "asked" ? "march" : ""}`} />
        );
      })}

      {state.people.map((p) => {
        const invite = request?.invites.find((x) => x.personId === p.id);
        const candidate = request?.candidates.find((c) => c.personId === p.id);
        const out = !searching && !!candidate && !candidate.eligible;
        const look = invite && LOOK[invite.status];
        const word = searching ? p.relationship : look?.word ?? (out ? candidate.reasons[0] ?? "Ruled out" : request ? (request.status === "matching" ? "Next in line" : "Not needed") : p.relationship);
        const short = word.length > 28 ? `${word.slice(0, 27)}…` : word;
        const quiet = !searching && (out || invite?.status === "covered" || invite?.status === "expired");
        return (
          <g key={p.id} ref={(el) => { if (el) nodes.current.set(p.id, el); }} className="person" role="button" tabIndex={0}
            aria-pressed={focus === p.id} aria-label={`${p.name}, ${p.relationship}: ${word}`}
            opacity={focus && focus !== p.id ? 0.3 : 1}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); props.onFocus(p.id); } }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              const at = point(e), b = bodies.current.get(p.id)!;
              drag.current = { id: p.id, dx: b.x - at.x, dy: b.y - at.y, moved: 0 };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== p.id) return;
              const at = point(e), b = bodies.current.get(p.id)!;
              const x = at.x + d.dx, y = at.y + d.dy;
              d.moved += Math.hypot(x - b.x, y - b.y);
              b.vx = (x - b.x) * 30; b.vy = (y - b.y) * 30; b.x = x; b.y = y;
            }}
            onPointerUp={() => { if (drag.current && drag.current.moved < 8) props.onFocus(p.id); drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}>
            <g className="portrait">
              <circle className="ring" r="68" fill="none" stroke="#1a1a1a" strokeWidth="4" />
              <circle r="62" fill={!searching && look && !quiet ? look.colour : "#ffffff"} />
              <image href={`/avatars/${p.id}.svg`} x="-54" y="-54" width="108" height="108" clipPath="url(#face)" className={quiet ? "faded" : undefined} />
              {!searching && invite?.status === "accepted" && <g key="yes" className="badge"><circle cx="42" cy="-42" r="21" fill="#146c2e" stroke="#fffbf5" strokeWidth="5" /><path d="M33 -42l6 7 12-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>}
            </g>
            <g className="label" textAnchor="middle" paintOrder="stroke">
              <text y="92" fontSize="25" fontWeight="800" fill="#1a1a1a" stroke="#fffbf5" strokeWidth="7">{p.name}</text>
              <text y="115" fontSize="18" fontWeight="600" fill={searching ? "#595959" : look?.colour ?? "#595959"} stroke="#fffbf5" strokeWidth="6">{short}</text>
            </g>
          </g>
        );
      })}

      <g transform={`translate(${HOME.x} ${HOME.y})`}>
        <circle r="92" fill="#0b3d91" />
        <image href="/avatars/gerald.svg" x="-82" y="-82" width="164" height="164" clipPath="url(#elder)" />
        <rect x="-76" y="66" width="152" height="40" rx="20" fill="#0b3d91" />
        <text y="93" textAnchor="middle" fontSize="23" fontWeight="800" fill="#fff">{state.elder.name}, {state.elder.age}</text>
      </g>
    </svg>
  );
}
