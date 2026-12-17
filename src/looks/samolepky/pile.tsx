"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { extentOf, Picture, type Look } from "@/looks/samolepky/sticker";
import { still } from "@/lib/feel";
import { bag, BELLY, bodyOf, GRAVITY, pan, poseOf, RIM, settle, step, STEPS_PER_SECOND, type Body, type Vessel } from "@/lib/pile";

export interface Thing {
  id: string;
  item: Look;
  /** Plocha jako podíl plochy celé nádoby. Věc, která váží dvakrát tolik, je dvakrát větší. */
  area: number;
  label: string;
  onClick?: (from: Element) => void;
  blank?: boolean;
  mark?: string;
}

/** Kde byla věc naposledy na obrazovce, aby odtud do hromady přiletěla. */
export type Launches = React.RefObject<Map<string, DOMRect>>;

const REST_PX = 0.05;
const REST_FRAMES = 24;
const MAX_STEPS = 5;
/** Menší náklon telefonu hromadu nebudí. */
const LEAN_STEP = 0.06;

interface Placed extends Body {
  size: number;
  el: HTMLElement;
  extent: readonly [number, number, number, number];
}

export function Pile({ things, vessel, launches, tilts, className = "" }: {
  things: Thing[]; vessel: (width: number, height: number, lean: number) => Vessel; launches?: Launches;
  /** Hromada se sesype podle toho, jak člověk nakloní telefon. */
  tilts?: boolean; className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const placed = useRef(new Map<string, Placed>());
  const sync = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let [width, height, lean, frame, last, quiet, seen] = [0, 0, 0, 0, 0, 0, false];
    let inside = vessel(1, 1, 0);
    const bodies = () => [...placed.current.values()];

    const draw = () => {
      for (const b of bodies()) {
        const { x, y, angle } = poseOf(b);
        b.el.style.transform = `translate(${x - b.extent[0] * b.size}px, ${y - b.extent[1] * b.size}px) rotate(${angle}rad)`;
        b.el.style.visibility = "visible";
      }
    };
    const run = (now: number) => {
      const steps = Math.min(MAX_STEPS, Math.max(1, Math.round(((now - last) / 1000) * STEPS_PER_SECOND)));
      last = now;
      let moved = 0;
      for (let i = 0; i < steps; i++) moved = step(bodies(), inside);
      draw();
      quiet = moved < REST_PX ? quiet + 1 : 0;
      frame = quiet < REST_FRAMES ? requestAnimationFrame(run) : 0;
    };
    const wake = () => {
      if (still()) {
        settle(bodies(), inside);
        draw();
        return;
      }
      quiet = 0;
      if (frame || !seen) return;
      last = performance.now();
      frame = requestAnimationFrame(run);
    };

    sync.current = () => {
      if (!width || !seen) return;
      const old = placed.current;
      const next = new Map<string, Placed>();
      let arriving = 0;
      for (const node of el.querySelectorAll<HTMLElement>("[data-thing]")) {
        const id = node.dataset.thing ?? "";
        const extent = node.dataset.extent?.split(" ").map(Number) as unknown as Placed["extent"];
        const size = Math.sqrt((Number(node.dataset.area) * width * height) / (extent[2] * extent[3]));
        const [w, h] = [extent[2] * size, extent[3] * size];
        const before = old.get(id);
        const launch = launches?.current.get(id);
        let body: Body;
        if (before) body = { ...bodyOf(w, h, 0, 0, 0), ends: before.ends };
        else if (launch) {
          // Hodí se obloukem tak, aby nad dnem dopadla zhruba doprostřed.
          const box = el.getBoundingClientRect();
          const [x, y] = [launch.x + launch.width / 2 - box.x, launch.y + launch.height / 2 - box.y];
          const steps = Math.sqrt((2 * Math.max(40, height * 0.6 - y)) / GRAVITY);
          body = bodyOf(w, h, x, y, 0, [(width * (0.35 + 0.3 * ((next.size * 0.618) % 1)) - x) / steps, 0]);
          launches?.current.delete(id);
        } else {
          const [x, y] = inside.enter(arriving, Math.max(w, h));
          body = bodyOf(w, h, x, y, ((arriving * 0.37 + 0.2) % 1) * 1.6 - 0.8);
          arriving += 1;
        }
        node.style.width = node.style.height = `${size}px`;
        next.set(id, { ...body, size, extent, el: node });
      }
      placed.current = next;
      wake();
    };

    const resized = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      inside = vessel(width, height, lean);
      sync.current();
    });
    resized.observe(el);
    // Co se hází z dálky, musí letět, i když je nádoba ještě pod okrajem obrazovky.
    const watched = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) sync.current();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }, launches ? { root: el.closest(".place"), rootMargin: "400% 0px" } : undefined);
    watched.observe(el);
    const tilt = (e: DeviceOrientationEvent) => {
      const now = Math.sin((Math.max(-60, Math.min(60, e.gamma ?? 0)) * Math.PI) / 180);
      if (Math.abs(now - lean) < LEAN_STEP || !seen || still()) return;
      lean = now;
      inside = vessel(width, height, lean);
      wake();
    };
    if (tilts) window.addEventListener("deviceorientation", tilt);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      watched.disconnect();
      window.removeEventListener("deviceorientation", tilt);
    };
  }, [vessel, launches, tilts]);

  useEffect(() => sync.current());

  return (
    <div ref={root} className={className}>
      {things.map((t) => {
        const extent = extentOf(t.item);
        const [cx, cy, w, h] = extent;
        const Tag = t.onClick ? "button" : "span";
        return (
          <Tag
            key={t.id} data-thing={t.id} data-area={t.area} data-extent={extent.join(" ")} aria-label={t.onClick ? t.label : undefined} onClick={(e: React.MouseEvent) => t.onClick?.(e.currentTarget)}
            {...(t.onClick ? { type: "button" as const } : { "aria-hidden": true })}
            className="invisible absolute left-0 top-0 block will-change-transform"
            style={{ transformOrigin: `${cx * 100}% ${cy * 100}%`, clipPath: `inset(${(cy - h / 2) * 100}% ${(1 - cx - w / 2) * 100}% ${(1 - cy - h / 2) * 100}% ${(cx - w / 2) * 100}%)` }}
          >
            <Picture item={{ name: t.item.name, icon: t.item.icon }} blank={t.blank} className="size-full" />
            {t.mark ? <span className="flag display absolute left-1/2 top-1/2 -translate-1/2 text-lg">{t.mark}</span> : null}
          </Tag>
        );
      })}
    </div>
  );
}

// --- síťovka ---------------------------------------------------------------------------------------

const THREADS = 9;

/** Provázky z jednoho okraje na druhý, po obou úhlopříčkách. */
function netPath(width: number, height: number): string {
  const [cx, depth] = [width / 2, height - RIM];
  const rows = Math.max(3, Math.round((depth / width) * THREADS * 1.5));
  let path = "";
  for (const lean of [1, -1]) {
    for (let thread = -rows; thread < THREADS + rows; thread++) {
      let drawing = false;
      for (let k = 0; k <= rows * 3; k++) {
        const v = k / (rows * 3);
        const u = ((thread + lean * v * rows) / THREADS) * 2 - 1;
        if (u < -1.001 || u > 1.001) {
          drawing = false;
          continue;
        }
        const t = v ** 0.85;
        const x = cx + Math.sin((u * Math.PI) / 2) * cx * (1 - t ** BELLY) ** (1 / BELLY);
        path += `${drawing ? "L" : "M"}${x.toFixed(1)} ${(RIM + t * depth).toFixed(1)}`;
        drawing = true;
      }
    }
  }
  return path;
}

/** Síťovka, do které padají věci. */
export function Bag({ things, height, launches }: { things: Omit<Thing, "area">[]; height: number; launches?: Launches }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const area = Math.min(0.1, 0.6 / Math.max(1, things.length));
  return (
    <div ref={ref} className="relative mx-auto w-full max-w-84" style={{ height }}>
      <Pile things={things.map((t) => ({ ...t, area }))} vessel={bag} launches={launches} className="absolute inset-0" />
      {width ? (
        <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full overflow-visible text-ink" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M4 ${RIM}C${width * 0.16} -34 ${width * 0.34} -62 ${width / 2} -62S${width * 0.84} -34 ${width - 4} ${RIM}`} strokeWidth="5" />
          <path d={netPath(width, height)} strokeWidth="1.75" />
          <path d={`M2 ${RIM}Q${width / 2} ${RIM + 10} ${width - 2} ${RIM}`} strokeWidth="6" />
        </svg>
      ) : null}
    </div>
  );
}

// --- pánev -----------------------------------------------------------------------------------------

/** Na čem se vaří: pánev má ucho až za okraj obrazovky, plech je hranatý, studené jídlo je na talíři. */
export type Ware = "pan" | "tray" | "plate";

export function Pan({ ware, things, className = "" }: { ware: Ware; things: { id: string; item: Look; blank?: boolean }[]; className?: string }) {
  const area = Math.min(0.17, 0.52 / Math.max(1, things.length));
  const [base, inner] = ware === "plate" ? ["bg-paper", "border-[#e5dcf0]"] : ["bg-night", "border-white/15"];
  return (
    <div aria-hidden data-sticker className={`relative aspect-square ${className}`}>
      {ware === "pan" ? <span className="absolute left-[92%] top-1/2 h-[15%] w-[60vw] -translate-y-1/2 bg-night" /> : null}
      <span className={`absolute inset-0 ${base} ${ware === "tray" ? "rounded-[12%]" : "rounded-full"}`} />
      <span className={`absolute inset-[7%] border-3 ${inner} ${ware === "tray" ? "rounded-[8%]" : "rounded-full"}`} />
      <Pile things={things.map((t) => ({ ...t, label: t.item.name, area }))} vessel={pan} className="absolute inset-0" />
    </div>
  );
}
