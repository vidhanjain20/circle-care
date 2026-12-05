"use client";
// Gerald's circle as a living web that opens outwards in layers of trust.
// While searching it replays, step by step, the fixed rules that chose who to ask.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { plainReasons } from "@/lib/explain";
import type { HelpRequest, Invite, State } from "@/lib/types";

/** Seconds at which each part of the replay starts. */
export const STEPS = { open: 0.9, check: 2.6, each: 0.65, score: 6.5, pin: 7.6, ask: 8.2, end: 10.6 };
export const SEARCH_MS = STEPS.end * 1000;

export const LOOK: Record<Invite["status"], { word: string; colour: string; dash?: number[]; width: number }> = {
  asked: { word: "Asked", colour: "#2b5f93", dash: [12, 9], width: 5 },
  accepted: { word: "Said yes ✓", colour: "#1d6b45", width: 10 },
  declined: { word: "Can't today", colour: "#8a4b00", dash: [1, 11], width: 5 },
  covered: { word: "Covered", colour: "#55615b", width: 0 },
  expired: { word: "No answer", colour: "#55615b", width: 0 },
};

const SX = 1.55, SY = 0.88; // the web is wider than it is tall
const LAYERS = [
  { tier: 1, name: "1 · Family", radius: 132, edge: 185, fill: "#eae2f7", ink: "#4b3a78" },
  { tier: 2, name: "2 · Friends and neighbours", radius: 232, edge: 282, fill: "#dfebfa", ink: "#1f4a77" },
  { tier: 3, name: "3 · Community", radius: 328, edge: 376, fill: "#ddefe3", ink: "#184333" },
];
const FACT_RADIUS = 408;
const ANGLE: Record<string, number> = { priya: -2.2, nikki: -0.45, sam: 2.75, lee: 0.5, ade: 1.8, jo: -1.2 };

type Kind = "elder" | "person" | "fact";
type Node = { id: string; kind: Kind; label: string; tier: number; angle: number; x: number; y: number; vx: number; vy: number; seen: number; pop: number; born: number };
type Link = { a: string; b: string };
type Props = { state: State; request?: HelpRequest; searching: boolean; run: number; focus: string | null; onFocus: (id: string) => void; onSearchDone: () => void };

const FACTS: [string, string, (p: State["people"][number]) => boolean][] = [
  ["free", "Free today", (p) => p.available],
  ["near", "Within 2 km", (p) => p.km <= 2],
  ["far", "Lives far away", (p) => p.km > 25],
  ["visit", "Can visit", (p) => p.tier < 3 || p.dbsChecked],
  ["pro", "Professional (demo)", (p) => p.verifiedProfessional],
  ["quiet", "Not asked lately", (p) => !p.lastAskedAt || Date.now() - p.lastAskedAt > 72 * 3_600_000],
];

const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

export default function Circle(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  const recentre = useRef(() => {});
  const options = useRef({ layers: true, facts: true });
  const [moved, setMoved] = useState(false);
  const [show, setShow] = useState({ layers: true, facts: true });
  useLayoutEffect(() => { live.current = props; options.current = show; });

  const searchKey = props.searching ? `${props.request?.id}:${props.run}` : null;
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

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = new Map<string, Node>();
    const faces = new Map<string, HTMLImageElement>();
    const camera = { x: 0, y: 0, zoom: 0.8 };
    let links: Link[] = [];
    let manual = false, hover: string | null = null, frame = 0, previous = performance.now(), lastKey = "";
    let ripple = performance.now() + 2200;
    let hold: { id: string | null; sx: number; sy: number; moved: number } | null = null;

    const sync = (time: number) => {
      const state = live.current.state;
      const add = (id: string, kind: Kind, label: string, tier: number, angle: number, delay: number) => {
        const n = nodes.get(id);
        if (n) { n.label = label; return; }
        // Everything is born at Gerald and opens outwards, one after another.
        nodes.set(id, { id, kind, label, tier, angle, x: Math.cos(angle) * 8, y: Math.sin(angle) * 8, vx: 0, vy: 0, seen: 1, pop: 0, born: still ? 0 : time + delay });
      };
      add("elder", "elder", `${state.elder.name}, ${state.elder.age}`, 0, 0, 0);
      state.people.forEach((p, i) => add(p.id, "person", p.name, p.tier, ANGLE[p.id] ?? i * 1.05, 150 + p.tier * 260 + i * 70));
      const facts = FACTS.filter(([, , has]) => state.people.some(has));
      facts.forEach(([id, label], i) => add(id, "fact", label, 4, -1.75 + i * 1.047, 1250 + i * 90));
      links = [
        ...state.people.map((p) => ({ a: "elder", b: p.id })),
        ...facts.flatMap(([id, , has]) => state.people.filter(has).map((p) => ({ a: p.id, b: id }))),
      ];
    };

    const simulate = (t: number, time: number) => {
      const { request, searching } = live.current;
      const list = [...nodes.values()].filter((n) => n.born <= time);
      // At the start of a replay the web draws in, then opens again layer by layer.
      const openness = (tier: number) => (!searching || still ? 1 : t < STEPS.open ? 0.12 : 0.12 + 0.88 * ease((t - STEPS.open - (tier - 1) * 0.3) / 0.8));
      for (const n of list) {
        if (hold?.id === n.id) { n.vx = n.vy = 0; continue; }
        if (n.kind === "elder") { n.vx = (n.vx - n.x * 0.1) * 0.7; n.vy = (n.vy - n.y * 0.1) * 0.7; n.x += n.vx; n.y += n.vy; continue; }
        let fx = 0, fy = 0;
        const ex = n.x / SX, ey = n.y / SY, r = Math.hypot(ex, ey) || 1;
        const accepted = !searching && request?.invites.some((i) => i.personId === n.id && i.status === "accepted");
        const target = (accepted ? 190 : n.kind === "fact" ? FACT_RADIUS : LAYERS[n.tier - 1].radius) * openness(n.tier);
        const radial = (target - r) * (n.kind === "fact" ? 0.02 : 0.032);
        fx += (ex / r) * radial * SX; fy += (ey / r) * radial * SY;
        for (const m of list) {
          if (m === n) continue;
          const dx = n.x - m.x || 0.4, dy = n.y - m.y || 0.4, d = Math.max(Math.hypot(dx, dy), 18);
          const room = m.kind === "elder" ? 140 : m.kind === "person" && n.kind === "person" ? 125 : 78;
          const push = (n.kind === "person" && m.kind === "person" ? 5200 : 2200) / (d * d) + Math.max(0, room - d) * 0.045;
          fx += (dx / d) * push; fy += (dy / d) * push;
        }
        // Gentle pull back to its own side, plus a slow orbit so the web never freezes.
        let turn = n.angle - Math.atan2(ey, ex);
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        fx += -(ey / r) * turn * 0.35; fy += (ex / r) * turn * 0.35;
        if (!still) {
          fx += Math.sin(time / 1400 + n.angle * 7) * 0.05; fy += Math.cos(time / 1900 + n.angle * 5) * 0.05;
          if (searching) { const spin = 0.006 * Math.max(0, 1 - t / STEPS.score) * (n.tier % 2 ? 1 : -1); fx += -n.y * spin; fy += n.x * spin; }
        }
        n.vx = (n.vx + fx) * 0.83; n.vy = (n.vy + fy) * 0.83;
        const speed = Math.hypot(n.vx, n.vy);
        if (speed > 15) { n.vx *= 15 / speed; n.vy *= 15 / speed; }
        n.x += n.vx; n.y += n.vy;
      }
    };

    const size = () => el.getBoundingClientRect();
    const screen = (n: { x: number; y: number }) => ({ x: (n.x - camera.x) * camera.zoom + size().width / 2, y: (n.y - camera.y) * camera.zoom + size().height / 2 });
    const world = (x: number, y: number) => ({ x: (x - size().width / 2) / camera.zoom + camera.x, y: (y - size().height / 2) / camera.zoom + camera.y });

    const draw = (time: number) => {
      sync(time);
      const { state, request, searching, focus, run } = live.current;
      const key = searching ? `${request?.id}:${run}` : "";
      if (key && key !== lastKey && !still) for (const n of nodes.values()) { n.vx += (Math.random() - 0.5) * 16; n.vy += (Math.random() - 0.5) * 16; }
      lastKey = key;
      const t = searching ? Math.max(0, time - searchStart.current) / 1000 : 99;
      const steps = Math.min(3, Math.max(1, Math.round((time - previous) / 16.7)));
      previous = time;
      for (let i = 0; i < steps; i++) simulate(t, time);

      const box = size(), ratio = window.devicePixelRatio || 1;
      if (el.width !== Math.round(box.width * ratio) || el.height !== Math.round(box.height * ratio)) { el.width = Math.round(box.width * ratio); el.height = Math.round(box.height * ratio); }
      const reach = options.current.facts ? FACT_RADIUS : LAYERS[2].edge;
      if (!manual) {
        const fit = Math.min(1.35, (box.width - 140) / (reach * 2 * SX), (box.height - 60) / (reach * 2 * SY));
        const k = still ? 1 : 0.07;
        let to = { x: 0, y: 0, zoom: fit };
        if (searching && !still && t > STEPS.pin) { // home in on Gerald and the people about to be asked
          const chosen = [nodes.get("elder")!, ...(request?.invites ?? []).map((i) => nodes.get(i.personId)).filter((n): n is Node => !!n)];
          const xs = chosen.map((n) => n.x), ys = chosen.map((n) => n.y);
          const w = Math.max(...xs) - Math.min(...xs) + 240, h = Math.max(...ys) - Math.min(...ys) + 230;
          to = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 + 12, zoom: Math.min(1.45, box.width / w, box.height / h) };
        }
        camera.x += (to.x - camera.x) * k; camera.y += (to.y - camera.y) * k; camera.zoom += (to.zoom - camera.zoom) * k;
      }
      const z = camera.zoom, big = Math.max(z, 0.94); // text and faces stay readable on a projector
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, box.width, box.height);
      const centre = screen({ x: 0, y: 0 });
      const ring = (radius: number) => { ctx.beginPath(); ctx.ellipse(centre.x, centre.y, Math.max(0, radius * SX * z), Math.max(0, radius * SY * z), 0, 0, Math.PI * 2); };
      const text = (value: string, x: number, y: number, px: number, weight: number, colour: string, alpha = 1, family = '"Atkinson Hyperlegible", system-ui') => {
        ctx.globalAlpha = alpha; ctx.font = `${weight} ${px}px ${family}`; ctx.textAlign = "center"; ctx.lineJoin = "round";
        ctx.lineWidth = 4; ctx.strokeStyle = "#fffdf7"; ctx.strokeText(value, x, y); ctx.fillStyle = colour; ctx.fillText(value, x, y); ctx.globalAlpha = 1;
      };

      // Layers of trust, opening outwards.
      if (options.current.layers) {
        for (const layer of [...LAYERS].reverse()) {
          const grown = still ? 1 : searching ? ease((t - STEPS.open - (layer.tier - 1) * 0.3) / 0.8) : ease((time - (nodes.get("elder")!.born) - layer.tier * 260) / 900);
          const breathe = still ? 0 : Math.sin(time / 1100 - layer.tier * 0.9) * 3;
          ctx.globalAlpha = 0.62 * grown; ctx.fillStyle = layer.fill; ring(layer.edge * grown + breathe); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // A ripple keeps travelling out from Gerald, waking each person it passes.
      if (!still) {
        if (time > ripple + 3200) ripple = time + (searching ? 100 : 1400);
        const k = (time - ripple) / 3200;
        if (k > 0 && k < 1) {
          const radius = ease(k) * FACT_RADIUS;
          ctx.globalAlpha = (1 - k) * 0.35; ctx.strokeStyle = "#28634e"; ctx.lineWidth = (1 - k) * 5 + 1; ring(radius); ctx.stroke(); ctx.globalAlpha = 1;
          for (const n of nodes.values()) { const r = Math.hypot(n.x / SX, n.y / SY); if (n.kind !== "elder" && Math.abs(r - radius) < 12 && n.pop < 0.05) n.pop = 1; }
        }
      }

      const order = request?.candidates.filter((c) => c.eligible).sort((a, b) => b.score - a.score).map((c) => c.personId) ?? [];
      const index = Math.floor((t - STEPS.check) / STEPS.each);
      const current = searching && index >= 0 && index < state.people.length ? state.people[index].id : null;
      const checked = new Set(state.people.filter((_, i) => !searching || t > STEPS.check + (i + 0.7) * STEPS.each).map((p) => p.id));
      const spot = hover ?? focus;
      const near = new Set<string>();
      if (spot) { near.add(spot); for (const l of links) { if (l.a === spot) near.add(l.b); if (l.b === spot) near.add(l.a); } if (nodes.get(spot)?.kind === "person") near.add("elder"); }
      for (const n of nodes.values()) {
        const out = n.kind === "person" && checked.has(n.id) && request?.candidates.some((c) => c.personId === n.id && !c.eligible);
        const pinned = searching && t > STEPS.pin && n.id !== "elder" && !request?.invites.some((i) => i.personId === n.id);
        const goal = spot ? (near.has(n.id) ? 1 : 0.13) : pinned ? 0.14 : current ? (n.id === current || n.id === "elder" || n.kind === "person" || links.some((l) => l.a === current && l.b === n.id) ? 1 : 0.35) : out ? 0.55 : 1;
        n.seen += (goal - n.seen) * 0.14; n.pop *= 0.93;
      }
      const alive = (n: Node) => (still ? 1 : ease((time - n.born) / 420));
      const stroke = (p: { x: number; y: number }, q: { x: number; y: number }, colour: string, width: number, alpha: number, dash: number[] = [], offset = 0, bend = 0) => {
        ctx.globalAlpha = alpha; ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.setLineDash(dash); ctx.lineDashOffset = offset;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo((p.x + q.x) / 2 - (q.y - p.y) * bend, (p.y + q.y) / 2 + (q.x - p.x) * bend, q.x, q.y); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      };
      const dot = (p: { x: number; y: number }, q: { x: number; y: number }, colour: string, k: number, radius: number, alpha = 1) => {
        ctx.globalAlpha = Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * alpha; ctx.fillStyle = colour;
        ctx.beginPath(); ctx.arc(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k, radius, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      };

      // Threads of the web.
      for (const [i, l] of links.entries()) {
        const a = nodes.get(l.a)!, b = nodes.get(l.b)!;
        if (!options.current.facts && b.kind === "fact") continue;
        if (b.born > time) continue;
        const lit = (spot && (l.a === spot || l.b === spot)) || (current && (l.a === current || l.b === current));
        const p = screen(a), q = screen(b), main = l.a === "elder";
        stroke(p, q, lit ? "#28634e" : "#6f7f77", lit ? 2.6 : main ? 1.7 : 1, alive(b) * Math.min(a.seen, b.seen) * (lit ? 0.95 : main ? 0.42 : 0.24), [], 0, main ? 0 : 0.07);
        if (!still && (searching || i % 4 === 0)) dot(p, q, "#28634e", (time / (searching ? 620 : 2600) + i * 0.173) % 1, lit ? 4.5 : searching ? 2.8 : 2.2, searching ? 1 : 0.5);
      }
      const elder = nodes.get("elder")!, home = screen(elder);

      // The agent's probe: out to one person at a time.
      if (current) {
        const n = nodes.get(current)!, p = screen(n), k = ((t - STEPS.check) % STEPS.each) / STEPS.each;
        stroke(home, p, "#28634e", 4, 0.9, [3, 10], -time / 14);
        dot(home, p, "#184333", ease(k * 1.5), 9);
        ctx.strokeStyle = "#28634e"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, (52 + Math.sin(time / 90) * 3) * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, k * 1.25)); ctx.stroke();
      }
      // Messages flying to the people being asked.
      if (searching && t > STEPS.ask) for (const i of request?.invites ?? []) {
        const n = nodes.get(i.personId); if (!n) continue;
        const k = ease((t - STEPS.ask) / 1.1), p = screen(n);
        stroke(home, { x: home.x + (p.x - home.x) * k, y: home.y + (p.y - home.y) * k }, LOOK.asked.colour, 6, 1, [12, 9], -time / 20);
        dot(home, p, LOOK.asked.colour, Math.min(0.97, k), 11);
      }
      if (!searching) for (const i of request?.invites ?? []) {
        const n = nodes.get(i.personId), look = LOOK[i.status];
        if (!n || !look.width) continue;
        stroke(home, screen(n), look.colour, look.width * big, n.seen, look.dash, i.status === "asked" && !still ? -time / 26 : 0);
        if (!still && i.status !== "declined") for (const k of [0, 0.5]) dot(i.status === "asked" ? home : screen(n), i.status === "asked" ? screen(n) : home, look.colour, (time / 1100 + k) % 1, 7);
      }

      // Pinpoint: a target closes onto each person being asked, then onto whoever says yes.
      const yes = request?.invites.find((i) => i.status === "accepted");
      const targets = searching ? (t > STEPS.pin ? request?.invites ?? [] : []) : yes ? [yes] : request?.status === "matching" ? request.invites.filter((i) => i.status === "asked") : [];
      const labels: (() => void)[] = [];
      targets.forEach((invite, i) => {
        const n = nodes.get(invite.personId);
        if (!n) return;
        const arrive = searching && !still ? ease((t - STEPS.pin - i * 0.18) / 0.55) : 1;
        if (arrive <= 0) return;
        const p = screen(n), colour = yes && !searching ? LOOK.accepted.colour : "#184333";
        const radius = (31 * big * (yes && !searching ? 1.2 : 1) + 17) * (1 + (1 - arrive) * 2.4);
        const spin = still ? 0 : time / 900 + i;
        ctx.globalAlpha = arrive; ctx.strokeStyle = colour; ctx.lineWidth = 3.5; ctx.lineCap = "round";
        for (let q = 0; q < 4; q++) {
          ctx.beginPath(); ctx.arc(p.x, p.y, radius, spin + (q * Math.PI) / 2, spin + (q * Math.PI) / 2 + 0.75); ctx.stroke();
          const a = (q * Math.PI) / 2;
          ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * (radius + 4), p.y + Math.sin(a) * (radius + 4)); ctx.lineTo(p.x + Math.cos(a) * (radius + 15), p.y + Math.sin(a) * (radius + 15)); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        labels.push(() => {
          const who = state.people.find((x) => x.id === n.id)!;
          const best = invite.personId === order[0];
          if (arrive > 0.9 && (searching ? best : !!yes)) {
            const call = request?.kind === "call";
          const title = yes && !searching ? `Pinpointed: ${who.name} ${call ? "said yes" : "is coming"}` : `Best match: ${who.name}`;
            const line = call ? "Can phone from anywhere · free today" : `${who.km} km away · free today`;
            ctx.font = `700 15px "Atkinson Hyperlegible", system-ui`;
            const width = Math.max(ctx.measureText(title).width, ctx.measureText(line).width) + 30;
            // Beside the target, on the side away from Gerald, so it never covers anyone's face.
            const right = p.x >= home.x, fits = right ? p.x + radius + 24 + width < box.width : p.x - radius - 24 - width > 0;
            const x = right === fits ? p.x + radius + 20 : p.x - radius - 20 - width;
            const y = Math.min(box.height - 58, Math.max(44, p.y - 26));
            ctx.fillStyle = "#184333"; ctx.beginPath(); ctx.roundRect(x, y, width, 52, 14); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.fillText(title, x + 15, y + 22);
            ctx.font = `400 13px "Atkinson Hyperlegible", system-ui`; ctx.fillStyle = "#ddefe3"; ctx.fillText(line, x + 15, y + 41);
          }
        });
      });
      for (const n of [...nodes.values()].sort((a, b) => (a.kind === "fact" ? 0 : 1) - (b.kind === "fact" ? 0 : 1))) {
        if (n.born > time || (n.kind === "fact" && !options.current.facts)) continue;
        const p = screen(n), grown = alive(n), fade = n.seen * grown;
        if (n.kind === "fact") {
          const lit = current && links.some((l) => l.a === current && l.b === n.id);
          const r = (lit || hover === n.id ? 11 : 6.5) * big * grown * (1 + n.pop * 0.7);
          ctx.globalAlpha = fade; ctx.fillStyle = lit || hover === n.id ? "#28634e" : "#8d9d95"; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
          text(n.label, p.x, p.y + r + 15, (lit ? 14 : 12) * big, lit ? 700 : 400, lit ? "#184333" : "#55615b", fade);
          continue;
        }
        const invite = request?.invites.find((i) => i.personId === n.id);
        const candidate = request?.candidates.find((c) => c.personId === n.id);
        const known = checked.has(n.id);
        const out = n.kind === "person" && known && candidate && !candidate.eligible;
        const look = !searching && invite ? LOOK[invite.status] : undefined;
        const lift = n.id === current ? 1.35 : hover === n.id ? 1.15 : look?.width === 10 ? 1.2 : 1;
        const r = (n.kind === "elder" ? 54 : 31) * big * lift * grown * (1 + n.pop * 0.16);
        const quiet = out || (!searching && (invite?.status === "covered" || invite?.status === "expired"));
        const edge = n.kind === "elder" ? "#28634e" : look && !quiet ? look.colour : n.id === current ? "#28634e" : searching && known && candidate?.eligible ? "#28634e" : "#ffffff";
        ctx.globalAlpha = fade; ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fffdf7"; ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2); ctx.fill();
        let face = faces.get(n.id);
        if (!face) { face = new Image(); face.src = `/avatars/${n.id === "elder" ? state.elder.id : n.id}.svg`; faces.set(n.id, face); }
        if (face.complete && face.naturalWidth && r > 1) {
          ctx.filter = quiet ? "grayscale(1) opacity(0.6)" : "none";
          ctx.drawImage(face, p.x - r, p.y - r, r * 2, r * 2); ctx.filter = "none";
        }
        ctx.globalAlpha = 1;
        const named = n.kind === "elder";
        text(n.label, p.x, p.y + r + 23 * big, (named ? 22 : 18) * big, named ? 400 : 700, "#24332d", Math.max(fade, 0.3) * grown, named ? '"DM Serif Display", Georgia, serif' : undefined);
        if (n.kind === "person" && request && candidate && known) {
          const word = out ? plainReasons(candidate, state.people.find((x) => x.id === n.id)!, request.kind)[0] : look ? look.word : searching ? (t > STEPS.score ? `Score ${Math.round(candidate.score)}` : "Can help") : request.status === "matching" ? "Next in line" : "Not needed";
          text(word, p.x, p.y + r + 40 * big, 13.5 * big, 700, out ? "#55615b" : look?.colour ?? "#184333", Math.max(fade, 0.45));
          const place = order.indexOf(n.id);
          if (searching && t > STEPS.score + 0.35 + place * 0.25 && place >= 0) {
            const pop = ease((t - STEPS.score - 0.35 - place * 0.25) / 0.35);
            ctx.fillStyle = place < 3 ? "#184333" : "#8d9d95"; ctx.beginPath(); ctx.arc(p.x + r * 0.82, p.y - r * 0.82, 15 * big * pop, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.font = `700 ${15 * big * pop}px "Atkinson Hyperlegible", system-ui`; ctx.textAlign = "center"; ctx.fillText(String(place + 1), p.x + r * 0.82, p.y - r * 0.82 + 5 * big);
          }
        }
      }
      for (const label of labels) label();
      frame = requestAnimationFrame(draw);
    };

    const at = (e: { clientX: number; clientY: number }) => { const b = size(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const pick = (x: number, y: number) => [...nodes.values()].reverse().find((n) => (options.current.facts || n.kind !== "fact") && Math.hypot(screen(n).x - x, screen(n).y - y) < (n.kind === "elder" ? 62 : n.kind === "person" ? 40 : 18))?.id ?? null;
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); const p = at(e); hold = { id: pick(p.x, p.y), sx: p.x, sy: p.y, moved: 0 }; };
    const move = (e: PointerEvent) => {
      const p = at(e);
      if (!hold) { hover = pick(p.x, p.y); el.style.cursor = hover ? "pointer" : "grab"; return; }
      hold.moved += Math.hypot(p.x - hold.sx, p.y - hold.sy);
      if (hold.id) { const n = nodes.get(hold.id)!, w = world(p.x, p.y); n.x = w.x; n.y = w.y; hover = hold.id; }
      else { camera.x -= (p.x - hold.sx) / camera.zoom; camera.y -= (p.y - hold.sy) / camera.zoom; manual = true; setMoved(true); }
      hold.sx = p.x; hold.sy = p.y; el.style.cursor = "grabbing";
    };
    const up = () => {
      if (hold && hold.moved < 6) {
        if (hold.id && nodes.get(hold.id)?.kind === "person") live.current.onFocus(hold.id);
        else if (!hold.id && live.current.focus) live.current.onFocus(live.current.focus);
      }
      if (hold && hold.moved >= 6) hover = null;
      hold = null;
    };
    const leave = () => { if (!hold) hover = null; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = at(e), before = world(p.x, p.y);
      camera.zoom = Math.min(2.4, Math.max(0.4, camera.zoom * Math.exp(-e.deltaY * 0.0015)));
      const after = world(p.x, p.y);
      camera.x += before.x - after.x; camera.y += before.y - after.y;
      manual = true; setMoved(true);
    };
    recentre.current = () => { manual = false; setMoved(false); };

    if (still) { sync(0); for (let i = 0; i < 500; i++) simulate(99, 1); }
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", leave);
    el.addEventListener("wheel", wheel, { passive: false });
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("pointerleave", leave);
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  const chip = "press rounded-full border-2 px-4 py-1.5 text-sm font-bold";
  return (
    <div className="relative h-[calc(100vh-150px)] min-h-[440px] w-full">
      <canvas ref={canvas} role="img" aria-label="Web of Gerald's circle in layers of trust. The panel beside it gives the same information in words." className="h-full w-full touch-none select-none" />
      {show.layers && (
        <ul className="pointer-events-none absolute top-0 left-0 flex flex-col gap-1 text-sm font-bold" aria-label="Layers of trust, from the middle outwards">
          {LAYERS.map((l) => <li key={l.tier} className="flex items-center gap-2 rounded-full px-3 py-0.5" style={{ background: l.fill, color: l.ink }}>{l.name}</li>)}
        </ul>
      )}
      <div className="absolute top-0 right-0 flex gap-2">
        {(["layers", "facts"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={show[k]} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))} className={`${chip} ${show[k] ? "border-brand bg-brand text-white" : "border-brand bg-white text-brand"}`}>{k === "layers" ? "Layers" : "Facts"}</button>
        ))}
        {moved && <button type="button" onClick={() => recentre.current()} className={`${chip} border-foreground bg-foreground text-background`}>Recentre</button>}
      </div>
    </div>
  );
}
