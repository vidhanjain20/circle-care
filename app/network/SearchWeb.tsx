"use client";
// The search "web": silk threads open, close and jumble, then settle into Gerald's circle.
// It is a short visual of a decision the server has already made. It never delays an invite.
import { useEffect, useRef } from "react";
import type { Candidate, Person } from "@/lib/types";

type Point = { x: number; y: number };
type Body = Point & { vx: number; vy: number; angle: number; radius: number; ox: number; oy: number };

export const SEARCH_MS = 4200;
const W = 900, H = 830, CX = 450, CY = 400;
const SPOKES = 16;
const RINGS = [80, 135, 195, 255, 320, 385];

// Each act: when it starts, how open the web is, how much it twists and how far knots stray.
const ACTS = [
  { at: 0, open: 1.05, twist: 0, jumble: 6 },
  { at: 600, open: 0.34, twist: 0.9, jumble: 10 },
  { at: 1150, open: 1.18, twist: -0.45, jumble: 70 },
  { at: 1900, open: 0.55, twist: 0.65, jumble: 55 },
  { at: 2450, open: 1.1, twist: -0.2, jumble: 45 },
  { at: 3100, open: 1, twist: 0, jumble: 0 },
];

function body(angle: number, radius: number): Body {
  return { x: CX, y: CY, vx: 0, vy: 0, angle, radius, ox: 0, oy: 0 };
}

// A spring that can be re-aimed at any moment; velocity carries through each change.
function spring(b: Body, tx: number, ty: number, response: number, damping: number, dt: number) {
  const k = (2 * Math.PI / response) ** 2, c = 2 * damping * Math.sqrt(k);
  b.vx += (k * (tx - b.x) - c * b.vx) * dt;
  b.vy += (k * (ty - b.y) - c * b.vy) * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

export default function SearchWeb({ people, candidates, rest, onDone }: {
  people: Person[]; candidates: Candidate[]; rest: Point[]; onDone: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  const data = useRef({ people, candidates, rest });
  useEffect(() => { done.current = onDone; data.current = { people, candidates, rest }; });

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const knots = RINGS.flatMap((r, i) => Array.from({ length: SPOKES }, (_, s) => body((s / SPOKES) * Math.PI * 2 + (i % 2) * 0.06, r * (0.93 + ((s * 7 + i * 3) % 5) * 0.035))));
    const folk = data.current.rest.map((p) => body(Math.atan2(p.y - CY, p.x - CX), Math.hypot(p.x - CX, p.y - CY)));
    let act = -1, lastShuffle = 0, shift = 0, previous = performance.now(), frame = 0;
    const start = previous;

    const draw = (time: number) => {
      const t = time - start;
      const next = ACTS.reduce((found, a, i) => (t >= a.at ? i : found), 0);
      const a = ACTS[next];
      if (next !== act || time - lastShuffle > 210) {
        act = next;
        lastShuffle = time;
        shift = a.jumble ? shift + 1 + Math.floor(Math.random() * 3) : 0;
        for (const b of [...knots, ...folk]) {
          b.ox = (Math.random() - 0.5) * 2 * a.jumble;
          b.oy = (Math.random() - 0.5) * 2 * a.jumble;
        }
      }
      const settling = act === ACTS.length - 1;
      const steps = 4, dt = Math.min((time - previous) / 1000, 1 / 30) / steps;
      previous = time;
      for (let n = 0; n < steps; n++) {
        for (const b of knots) {
          const angle = b.angle + a.twist * (1.2 - b.radius / 500);
          spring(b, CX + Math.cos(angle) * b.radius * a.open + b.ox, CY + Math.sin(angle) * b.radius * a.open + b.oy, settling ? 0.42 : 0.38, settling ? 1 : 0.6, dt);
        }
        folk.forEach((b, i) => {
          // While jumbling, people trade places; when settling, each returns to their own ring.
          const seat = settling ? b : folk[(i + shift) % folk.length];
          const angle = seat.angle + a.twist * 0.8;
          const open = Math.max(a.open, 0.78); // people never pile up behind Gerald
          spring(b, CX + Math.cos(angle) * seat.radius * open + (settling ? 0 : b.ox * 0.5), CY + Math.sin(angle) * seat.radius * open + (settling ? 0 : b.oy * 0.5), settling ? 0.45 : 0.4, settling ? 1 : 0.68, dt);
        });
      }

      const box = el.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
      if (el.width !== Math.round(box.width * ratio) || el.height !== Math.round(box.height * ratio)) {
        el.width = Math.round(box.width * ratio);
        el.height = Math.round(box.height * ratio);
      }
      const css = getComputedStyle(el);
      const colour = (name: string) => css.getPropertyValue(name).trim();
      const ink = colour("--n-ink"), blue = colour("--n-blue"), grey = colour("--n-grey"), bg = colour("--n-bg"), card = colour("--n-card"), core = colour("--n-core");
      // Same fit as the SVG underneath (900 x 830, centred), so the web lands exactly on the graph.
      const scale = Math.min(box.width / W, box.height / H);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, box.width, box.height);
      ctx.translate((box.width - W * scale) / 2, (box.height - H * scale) / 2);
      ctx.scale(scale, scale);

      const quiet = Math.max(0, Math.min(1, (t - 3300) / 800)); // threads thin out as the answer appears
      const line = (p: Point, q: Point, alpha: number, width: number, stroke: string) => {
        ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.strokeStyle = stroke;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      };
      const web = 1 - quiet * 0.8;
      RINGS.forEach((_, i) => {
        for (let s = 0; s < SPOKES; s++) {
          const p = knots[i * SPOKES + s], q = knots[i * SPOKES + ((s + 1) % SPOKES)];
          // Silk sags toward the middle between spokes.
          ctx.globalAlpha = 0.3 * web; ctx.lineWidth = 1.2; ctx.strokeStyle = ink;
          ctx.beginPath(); ctx.moveTo(p.x, p.y);
          ctx.quadraticCurveTo((p.x + q.x) / 2 * 0.93 + CX * 0.07, (p.y + q.y) / 2 * 0.93 + CY * 0.07, q.x, q.y); ctx.stroke();
          line(i === 0 ? { x: CX, y: CY } : knots[(i - 1) * SPOKES + s], p, 0.2 * web, 1, ink);
        }
      });
      for (const k of knots) { ctx.globalAlpha = 0.45 * web; ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(k.x, k.y, 2, 0, Math.PI * 2); ctx.fill(); }

      const { people, candidates } = data.current;
      folk.forEach((b, i) => {
        const person = people[i];
        const candidate = candidates.find((c) => c.personId === person.id);
        const out = settling && candidate && !candidate.eligible;
        // Threads reach for whoever is nearest, then hold only on people who can help.
        const near = [...knots].sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)).slice(0, 3);
        if (!settling) for (const k of near) line(b, k, 0.9, 2.2, blue);
        if (!out) line({ x: CX, y: CY }, b, settling ? 0.45 + quiet * 0.5 : 0.65, settling ? 3 : 2, blue);
        ctx.globalAlpha = out ? 1 - quiet * 0.5 : 1;
        ctx.fillStyle = card; ctx.strokeStyle = out ? grey : settling ? blue : ink; ctx.lineWidth = settling && !out ? 6 : 3;
        ctx.setLineDash(out ? [6, 7] : []);
        ctx.beginPath(); ctx.arc(b.x, b.y, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.textAlign = "center"; ctx.fillStyle = ink; ctx.font = "800 30px system-ui";
        ctx.fillText(person.name[0], b.x, b.y + 10);
        ctx.font = "800 22px system-ui"; ctx.lineWidth = 6; ctx.strokeStyle = bg;
        ctx.strokeText(person.name, b.x, b.y + 70); ctx.fillText(person.name, b.x, b.y + 70);
        if (settling) {
          const word = out ? candidate.reasons[0] ?? "Ruled out" : "Can help";
          const short = word.length > 30 ? `${word.slice(0, 29)}…` : word;
          ctx.font = "600 17px system-ui"; ctx.fillStyle = out ? grey : blue;
          ctx.strokeText(short, b.x, b.y + 92); ctx.fillText(short, b.x, b.y + 92);
        }
      });
      ctx.globalAlpha = 1; ctx.fillStyle = core;
      ctx.beginPath(); ctx.arc(CX, CY, 66, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "800 26px system-ui"; ctx.fillText("Gerald", CX, CY + 8);

      if (t >= SEARCH_MS) done.current();
      else frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    // Frames pause in hidden tabs, so a timer guarantees the search always ends.
    const fallback = setTimeout(() => done.current(), SEARCH_MS + 300);
    const skip = (e: KeyboardEvent) => { if (e.key === "Escape") done.current(); };
    window.addEventListener("keydown", skip);
    return () => { cancelAnimationFrame(frame); clearTimeout(fallback); window.removeEventListener("keydown", skip); };
  }, []);

  return <canvas ref={canvas} onClick={() => done.current()} aria-hidden="true" className="web absolute inset-0 h-full w-full cursor-pointer" />;
}
