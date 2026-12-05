"use client";
// Gerald's circle as a live force-directed graph, in the spirit of Obsidian's graph view.
// People, groups and facts are all real fields from the demo data; nothing is invented.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { plainReasons } from "@/lib/explain";
import type { HelpRequest, Invite, State } from "@/lib/types";

export const SEARCH_MS = 4800;
export const LOOK: Record<Invite["status"], { word: string; colour: string; dash?: number[]; width: number }> = {
  asked: { word: "Asked", colour: "#0b3d91", dash: [12, 9], width: 5 },
  accepted: { word: "Said yes ✓", colour: "#146c2e", width: 9 },
  declined: { word: "Can't today", colour: "#9a4a00", dash: [1, 11], width: 5 },
  covered: { word: "Covered", colour: "#595959", width: 0 },
  expired: { word: "No answer", colour: "#595959", width: 0 },
};

type Kind = "elder" | "hub" | "person" | "fact";
type Node = { id: string; kind: Kind; label: string; x: number; y: number; vx: number; vy: number; glow: number };
type Link = { a: string; b: string; length: number; strength: number };
type Props = { state: State; request?: HelpRequest; searching: boolean; focus: string | null; onFocus: (id: string) => void; onSearchDone: () => void };

const ROOM: Record<Kind, number> = { elder: 95, person: 68, hub: 42, fact: 40 };

const HUBS = [
  { id: "hub1", label: "Family", angle: -1.57 },
  { id: "hub2", label: "Friends and neighbours", angle: 0.5 },
  { id: "hub3", label: "Community", angle: 2.65 },
];

function graphOf(state: State) {
  const facts: [string, string, (p: State["people"][number]) => boolean][] = [
    ["free", "Free today", (p) => p.available],
    ["near", "Within 2 km", (p) => p.km <= 2],
    ["far", "Lives far away", (p) => p.km > 25],
    ["visit", "Can visit (demo check)", (p) => p.tier < 3 || p.dbsChecked],
    ["pro", "Professional (demo)", (p) => p.verifiedProfessional],
  ];
  const nodes: { id: string; kind: Kind; label: string; angle: number; reach: number }[] = [
    { id: "elder", kind: "elder", label: `${state.elder.name}, ${state.elder.age}`, angle: 0, reach: 0 },
    ...HUBS.map((h) => ({ id: h.id, kind: "hub" as const, label: h.label, angle: h.angle, reach: 130 })),
    ...state.people.map((p, i) => ({ id: p.id, kind: "person" as const, label: p.name, angle: HUBS[p.tier - 1].angle + ((i % 3) - 1) * 0.55, reach: 260 })),
    ...facts.filter(([, , has]) => state.people.some(has)).map(([id, label], i) => ({ id, kind: "fact" as const, label, angle: i * 1.31 + 0.4, reach: 390 })),
  ];
  const links: Link[] = [
    ...HUBS.map((h) => ({ a: "elder", b: h.id, length: 135, strength: 0.05 })),
    ...state.people.map((p) => ({ a: `hub${p.tier}`, b: p.id, length: 120, strength: 0.05 })),
    ...facts.flatMap(([id, , has]) => state.people.filter(has).map((p) => ({ a: p.id, b: id, length: 175, strength: 0.006 }))),
  ];
  return { nodes, links };
}

export default function Circle(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  const recentre = useRef(() => {});
  const [moved, setMoved] = useState(false);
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

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = new Map<string, Node>();
    const faces = new Map<string, HTMLImageElement>();
    const camera = { x: 0, y: 0, zoom: 1 };
    let manual = false, hover: string | null = null, frame = 0, previous = performance.now(), lastSearch = false;
    let hold: { id: string | null; sx: number; sy: number; moved: number } | null = null;
    let links: Link[] = [];

    const sync = () => {
      const g = graphOf(live.current.state);
      links = g.links;
      for (const n of g.nodes) {
        const existing = nodes.get(n.id);
        if (existing) existing.label = n.label;
        else nodes.set(n.id, { id: n.id, kind: n.kind, label: n.label, x: Math.cos(n.angle) * n.reach, y: Math.sin(n.angle) * n.reach * 0.8, vx: 0, vy: 0, glow: 1 });
        if ((n.kind === "person" || n.kind === "elder") && !faces.has(n.id)) {
          const img = new Image();
          img.src = `/avatars/${n.kind === "elder" ? live.current.state.elder.id : n.id}.svg`;
          faces.set(n.id, img);
        }
      }
    };

    const simulate = (t: number) => {
      const { request, searching } = live.current;
      const list = [...nodes.values()];
      const storm = searching ? Math.max(0, 1 - t / 1.7) : 0;
      const force = new Map(list.map((n) => [n.id, { x: -n.x * 0.0014, y: -n.y * 0.0036 }]));
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const dx = a.x - b.x || 0.5, dy = a.y - b.y || 0.5, d2 = Math.max(dx * dx + dy * dy, 400), d = Math.sqrt(d2);
        // Bigger nodes push harder, and anything overlapping is shoved apart.
        const charge = (a.kind === "elder" || b.kind === "elder" ? 2.1 : 1) * (a.kind === "fact" || b.kind === "fact" ? 7000 : 12500);
        const overlap = Math.max(0, ROOM[a.kind] + ROOM[b.kind] - d) * 0.06;
        const push = (charge * (1 + storm * 1.8)) / d2 + overlap;
        force.get(a.id)!.x += (dx / d) * push; force.get(a.id)!.y += (dy / d) * push;
        force.get(b.id)!.x -= (dx / d) * push; force.get(b.id)!.y -= (dy / d) * push;
      }
      const spring = (a: Node, b: Node, length: number, strength: number) => {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, pull = (d - length) * strength;
        force.get(a.id)!.x += (dx / d) * pull; force.get(a.id)!.y += (dy / d) * pull;
        force.get(b.id)!.x -= (dx / d) * pull; force.get(b.id)!.y -= (dy / d) * pull;
      };
      for (const l of links) spring(nodes.get(l.a)!, nodes.get(l.b)!, l.length * (searching ? 1 + 0.4 * Math.sin(t * 5 + l.length + l.b.length) * (1 - t / 5) : 1), l.strength);
      if (!searching) for (const i of request?.invites ?? []) {
        const n = nodes.get(i.personId);
        if (n && i.status === "accepted") spring(nodes.get("elder")!, n, 120, 0.09);
        if (n && i.status === "asked") spring(nodes.get("elder")!, n, 215, 0.018);
      }
      for (const n of list) {
        if (hold?.id === n.id) { n.vx = n.vy = 0; continue; }
        const f = force.get(n.id)!;
        if (searching) { // a swirl that winds down as the answer forms
          const spin = 0.011 * Math.max(0, 1 - t / 3.8) * (n.kind === "fact" ? -1 : 1);
          f.x += -n.y * spin; f.y += n.x * spin;
        }
        if (n.kind === "elder") { f.x -= n.x * 0.12; f.y -= n.y * 0.12; }
        n.vx = (n.vx + f.x) * 0.84; n.vy = (n.vy + f.y) * 0.84;
        const speed = Math.hypot(n.vx, n.vy);
        if (speed > 14) { n.vx *= 14 / speed; n.vy *= 14 / speed; }
        n.x += n.vx; n.y += n.vy;
      }
    };

    const size = () => el.getBoundingClientRect();
    const screen = (n: { x: number; y: number }) => ({ x: (n.x - camera.x) * camera.zoom + size().width / 2, y: (n.y - camera.y) * camera.zoom + size().height / 2 });
    const world = (x: number, y: number) => ({ x: (x - size().width / 2) / camera.zoom + camera.x, y: (y - size().height / 2) / camera.zoom + camera.y });

    const draw = (time: number) => {
      sync();
      const { state, request, searching, focus } = live.current;
      const t = searching ? Math.max(0, time - searchStart.current) / 1000 : 99;
      if (searching && !lastSearch && !still) for (const n of nodes.values()) { n.vx += (Math.random() - 0.5) * 26; n.vy += (Math.random() - 0.5) * 26; }
      lastSearch = searching;
      const steps = Math.min(3, Math.max(1, Math.round((time - previous) / 16.7)));
      previous = time;
      for (let i = 0; i < steps; i++) simulate(t);

      const box = size(), ratio = window.devicePixelRatio || 1;
      if (el.width !== Math.round(box.width * ratio) || el.height !== Math.round(box.height * ratio)) { el.width = Math.round(box.width * ratio); el.height = Math.round(box.height * ratio); }
      if (!manual) { // keep the whole graph in view, easing as it changes shape
        const xs = [...nodes.values()].map((n) => n.x), ys = [...nodes.values()].map((n) => n.y);
        const zoom = Math.min(1.35, (box.width - 190) / (Math.max(...xs) - Math.min(...xs)), (box.height - 170) / (Math.max(...ys) - Math.min(...ys)));
        const ease = still ? 1 : 0.07;
        camera.x += ((Math.max(...xs) + Math.min(...xs)) / 2 - camera.x) * ease;
        camera.y += ((Math.max(...ys) + Math.min(...ys)) / 2 + 12 - camera.y) * ease;
        camera.zoom += (zoom - camera.zoom) * ease;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, box.width, box.height);
      const z = camera.zoom;

      // While searching, people are checked one at a time.
      const checked = new Set(state.people.filter((_, i) => !searching || t > 1.3 + i * 0.38).map((p) => p.id));
      const current = searching ? state.people[Math.floor((t - 1.3) / 0.38) + 0]?.id : undefined;
      const spot = hover ?? focus;
      const near = new Set<string>();
      if (spot) { near.add(spot); for (const l of links) { if (l.a === spot) near.add(l.b); if (l.b === spot) near.add(l.a); } if (nodes.get(spot)?.kind === "person") near.add("elder"); }
      for (const n of nodes.values()) {
        const person = n.kind === "person";
        const out = person && checked.has(n.id) && request?.candidates.some((c) => c.personId === n.id && !c.eligible);
        const goal = spot ? (near.has(n.id) ? 1 : 0.12) : out && !searching ? 0.5 : 1;
        n.glow += (goal - n.glow) * 0.14;
      }

      const stroke = (a: Node, b: Node, colour: string, width: number, alpha: number, dash: number[] = [], offset = 0) => {
        const p = screen(a), q = screen(b);
        ctx.globalAlpha = alpha; ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round";
        ctx.setLineDash(dash); ctx.lineDashOffset = offset;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.setLineDash([]);
      };
      const pulse = (a: Node, b: Node, colour: string, at: number, radius: number) => {
        const p = screen(a), q = screen(b);
        ctx.globalAlpha = Math.sin(at * Math.PI); ctx.fillStyle = colour;
        ctx.beginPath(); ctx.arc(p.x + (q.x - p.x) * at, p.y + (q.y - p.y) * at, radius * z, 0, Math.PI * 2); ctx.fill();
      };

      for (const l of links) {
        const a = nodes.get(l.a)!, b = nodes.get(l.b)!;
        const lit = spot && (l.a === spot || l.b === spot);
        const checking = searching && (l.a === current || l.b === current);
        stroke(a, b, lit || checking ? "#0b3d91" : "#6b6258", (l.strength > 0.01 ? 2 : 1.2) * (lit || checking ? 1.8 : 1), Math.min(a.glow, b.glow) * (lit || checking ? 0.85 : l.strength > 0.01 ? 0.4 : 0.2));
        if (!still && searching) pulse(a, b, "#0b3d91", (time / 520 + l.b.length * 0.17 + l.a.length * 0.31) % 1, checking ? 5 : 2.6);
      }
      const elder = nodes.get("elder")!;
      if (!searching) for (const i of request?.invites ?? []) {
        const n = nodes.get(i.personId), look = LOOK[i.status];
        if (!n || !look.width) continue;
        stroke(elder, n, look.colour, look.width * z, n.glow, look.dash?.map((v) => v * z), i.status === "asked" && !still ? -time / 28 : 0);
        if (!still && (i.status === "asked" || i.status === "accepted")) for (const k of [0, 0.5]) pulse(i.status === "asked" ? elder : n, i.status === "asked" ? n : elder, look.colour, (time / 1100 + k) % 1, 7);
      }

      const label = (text: string, x: number, y: number, px: number, weight: number, colour: string, alpha: number) => {
        ctx.globalAlpha = alpha; ctx.font = `${weight} ${px}px system-ui`; ctx.textAlign = "center";
        ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = "#fffbf5"; ctx.strokeText(text, x, y);
        ctx.fillStyle = colour; ctx.fillText(text, x, y);
      };
      const order = request?.candidates.filter((c) => c.eligible).sort((a, b) => b.score - a.score).map((c) => c.personId) ?? [];
      const rank = (n: Node) => ({ fact: 0, hub: 1, person: 2, elder: 3 })[n.kind];
      for (const n of [...nodes.values()].sort((a, b) => rank(a) - rank(b))) {
        const p = screen(n);
        if (n.kind === "fact" || n.kind === "hub") {
          const r = (n.kind === "hub" ? 13 : 8) * z * (hover === n.id ? 1.4 : 1);
          ctx.globalAlpha = n.glow; ctx.fillStyle = hover === n.id ? "#0b3d91" : n.kind === "hub" ? "#b79f80" : "#9a9187";
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
          label(n.label, p.x, p.y + r + 15, Math.max(11, 13 * z), n.kind === "hub" ? 800 : 500, "#4a443d", n.glow);
          continue;
        }
        const invite = request?.invites.find((i) => i.personId === n.id);
        const candidate = request?.candidates.find((c) => c.personId === n.id);
        const done = checked.has(n.id);
        const out = n.kind === "person" && done && candidate && !candidate.eligible;
        const look = !searching && invite ? LOOK[invite.status] : undefined;
        const lift = n.id === current ? 1.28 : hover === n.id ? 1.14 : look?.word.startsWith("Said") ? 1.18 : 1;
        const r = (n.kind === "elder" ? 50 : 34) * z * lift;
        const quiet = out || (!searching && (invite?.status === "covered" || invite?.status === "expired"));
        const ring = n.kind === "elder" ? "#0b3d91" : look && !quiet ? look.colour : searching && done && candidate?.eligible ? "#0b3d91" : "#ffffff";
        ctx.globalAlpha = n.glow;
        ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(p.x, p.y, r + 6 * z, 0, Math.PI * 2); ctx.fill();
        const face = faces.get(n.id);
        ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.clip();
        ctx.filter = quiet ? "grayscale(1) opacity(0.55)" : "none";
        if (face?.complete && face.naturalWidth) ctx.drawImage(face, p.x - r, p.y - r, r * 2, r * 2);
        ctx.restore(); ctx.filter = "none";
        label(n.label, p.x, p.y + r + 22 * Math.max(z, 0.8), Math.max(13, (n.kind === "elder" ? 19 : 18) * z), 800, "#1a1a1a", Math.max(n.glow, 0.25));
        if (n.kind === "person" && request && done) {
          const word = out ? plainReasons(candidate, state.people.find((p) => p.id === n.id)!, request.kind)[0] : look ? look.word : searching ? "Can help" : request.status === "matching" ? "Next in line" : "Not needed";
          label(word.length > 30 ? `${word.slice(0, 29)}…` : word, p.x, p.y + r + 39 * Math.max(z, 0.8), Math.max(11, 13 * z), 700, out ? "#595959" : look?.colour ?? "#0b3d91", Math.max(n.glow, 0.25));
          const place = order.indexOf(n.id);
          if (searching && t > 3.8 && place >= 0) {
            ctx.globalAlpha = 1; ctx.fillStyle = "#1a1a1a"; ctx.beginPath(); ctx.arc(p.x + r * 0.8, p.y - r * 0.8, 14 * z, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.font = `800 ${15 * z}px system-ui`; ctx.textAlign = "center"; ctx.fillText(String(place + 1), p.x + r * 0.8, p.y - r * 0.8 + 5 * z);
          }
        }
      }
      if (searching) {
        const who = state.people.find((p) => p.id === current)?.name;
        const caption = t < 1.3 ? "Opening up the circle" : who ? `Checking ${who}: distance, availability, trust` : "Putting them in order";
        ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.font = "800 17px system-ui"; ctx.fillStyle = "#0b3d91"; ctx.fillText(caption, 4, 20);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };

    const at = (e: { clientX: number; clientY: number }) => { const b = size(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const pick = (x: number, y: number) => [...nodes.values()].reverse().find((n) => { const p = screen(n); return Math.hypot(p.x - x, p.y - y) < (n.kind === "elder" ? 56 : n.kind === "person" ? 40 : 18) * Math.max(camera.zoom, 0.8); })?.id ?? null;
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
      if (hold && hold.moved >= 6) hover = null; // let go of the highlight after a drag
      hold = null;
    };
    const leave = () => { if (!hold) hover = null; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = at(e), before = world(p.x, p.y);
      camera.zoom = Math.min(2.4, Math.max(0.45, camera.zoom * Math.exp(-e.deltaY * 0.0015)));
      const after = world(p.x, p.y);
      camera.x += before.x - after.x; camera.y += before.y - after.y;
      manual = true; setMoved(true);
    };
    recentre.current = () => { manual = false; setMoved(false); };

    sync();
    for (let i = 0; i < 350; i++) simulate(99); // arrive already settled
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

  return (
    <div className="relative h-[calc(100vh-165px)] min-h-[420px] w-full">
      <canvas ref={canvas} role="img" aria-label="Graph of Gerald's circle. The list beside it gives the same information in words." className="h-full w-full touch-none select-none" />
      {moved && <button type="button" onClick={() => recentre.current()} className="press absolute top-0 right-0 rounded-full bg-foreground px-4 py-2 text-sm font-bold text-background">Recentre</button>}
    </div>
  );
}
