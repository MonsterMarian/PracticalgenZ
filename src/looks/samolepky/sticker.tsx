"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import art from "@/lib/food-art.json";
import type { Item } from "@/lib/foods";
import { czk } from "@/lib/prices";
import type { Quality } from "@/lib/quality";
import { linesOf } from "@/lib/lines";

export type Look = Pick<Item, "name" | "img" | "icon">;

/** Střed, šířka a výška kresby v podílech plátna. Písmeno a fotka zaberou zhruba tři čtvrtiny. */
const EXTENTS = art as unknown as Record<string, [number, number, number, number]>;
export const extentOf = (item: Look) => (item.icon && EXTENTS[item.icon]) || ([0.5, 0.5, 0.74, 0.74] as const);

/**
 * Samolepka: kresba potraviny, u neznámého výrobku jeho fotka, u volného textu první písmeno.
 * `left` je, kolik zbývá: snědený kus je vykousnutý. `blank` je věc, která chybí celá. `real` ukáže fotku vždycky.
 */
export function Picture({ item, left = 1, blank, real, className = "size-14" }: { item: Look; left?: number; blank?: boolean; real?: boolean; className?: string }) {
  const img = real || !item.icon || item.icon === "neznamy" ? item.img : undefined;
  const [photo, setPhoto] = useState(false);
  const [missing, setMissing] = useState(false);
  const [cx, , width] = extentOf(item);
  const eaten = (cx - width / 2 + (1 - left) * width) * 100;
  const layer = (className: string) => (
    <span className={`absolute inset-0 flex items-center justify-center ${className}`}>
      {photo ? null : item.icon && !missing ? (
        <img src={`/food/${item.icon}.svg`} alt="" decoding="async" draggable={false} onError={() => setMissing(true)} className="size-full" />
      ) : (
        <span className="display grid size-[72%] -rotate-4 place-items-center rounded-[18%] bg-paper text-[40cqw] leading-none text-paper-ink">{item.name.slice(0, 1).toUpperCase()}</span>
      )}
      {img ? <img src={img} alt="" loading="lazy" draggable={false} onLoad={() => setPhoto(true)} className={`photo absolute max-h-[92%] max-w-[92%] ${photo ? "" : "opacity-0"}`} /> : null}
    </span>
  );
  return (
    <span aria-hidden data-sticker className={`relative block shrink-0 [container-type:size] ${className}`} style={{ "--eaten": `${eaten}%`, "--tooth": "6cqw" } as React.CSSProperties}>
      {blank || left < 0.995 ? layer("blank") : null}
      {blank || left < 0.005 ? null : layer(left < 0.995 ? "bitten" : "")}
    </span>
  );
}

/** Samolepka oříznutá na svůj skutečný tvar: stojí na spodní hraně a nahoře po ní nezbývá díra. */
export function Cutout({ item, left }: { item: Look; left?: number }) {
  const [cx, cy, w, h] = extentOf(item);
  const size = 1 / Math.max(w, h);
  return (
    <span className="relative block w-full" style={{ aspectRatio: 1 / (h * size) }}>
      <span className="absolute aspect-square" style={{ width: `${size * 100}%`, left: `${(w / 2 - cx) * size * 100}%`, top: `${((h / 2 - cy) / h) * 100}%` }}>
        <Picture item={item} left={left} className="size-full" />
      </span>
    </span>
  );
}

const GRADES = ["bg-danger-fill text-white", "bg-[#f0641e] text-paper-ink", "bg-[#ffc21f] text-paper-ink", "bg-[#8fd13f] text-paper-ink", "bg-[#0c7a42] text-white"];

/** Kvalita 0–100 jako kulatá nálepka. Velikost určuje písmo. */
export function Score({ quality, className = "text-base" }: { quality: Quality; className?: string }) {
  return (
    <span role="img" aria-label={`Kvalita ${quality.score} ze 100: ${quality.word}`} className={`score display ${GRADES[quality.grade]} ${className}`}>
      <span aria-hidden>{quality.score}</span>
    </span>
  );
}

export function Price({ value, className = "text-2xl" }: { value: number; className?: string }) {
  return <span className={`display whitespace-nowrap leading-none ${className}`}>{czk(value)}</span>;
}

// --- nápis od kraje ke kraji ---------------------------------------------------------------------

/** Šířky písma v %, při kterých se nápis změří. Mezi nimi se dopočítá. */
const STRETCHES = [60, 80, 100, 125, 150];
const measured = new Map<string, number[]>();
let ruler: HTMLElement | undefined;

/** Šířka řádku při velikosti písma 1 px, pro každou šířku písma jedna. */
function measure(line: string): number[] {
  const known = measured.get(line);
  if (known) return known;
  if (!ruler) {
    ruler = document.createElement("div");
    ruler.ariaHidden = "true";
    ruler.style.cssText = "position:fixed;top:-999px;left:0;visibility:hidden";
    for (const stretch of STRETCHES) {
      const span = document.createElement("span");
      span.className = "fit";
      span.style.cssText = `font-size:100px;font-stretch:${stretch}%;transition:none`;
      ruler.append(span);
    }
    document.body.append(ruler);
  }
  const spans = [...ruler.children];
  for (const span of spans) span.textContent = line;
  const widths = spans.map((span) => span.getBoundingClientRect().width / 100);
  measured.set(line, widths);
  return widths;
}

let loaded = false;
let loading: Promise<void> | undefined;
const waiting = new Set<() => void>();
/** Dokud se písmo nestáhne, měřilo by se náhradní. */
function watchFont(fn: () => void): () => void {
  waiting.add(fn);
  loading ??= document.fonts.load(`900 100px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display")}`, "Aěšů").then(() => {
    measured.clear();
    loaded = true;
    for (const tell of waiting) tell();
  });
  return () => void waiting.delete(fn);
}

function fitLine(line: string, width: number, most: number): { fontSize: number; fontStretch: string } {
  const widths = measure(line);
  const last = STRETCHES.length - 1;
  if (widths[0] * most >= width) return { fontSize: width / widths[0], fontStretch: `${STRETCHES[0]}%` };
  if (widths[last] * most <= width) return { fontSize: most, fontStretch: `${STRETCHES[last]}%` };
  const want = width / most;
  const i = widths.findIndex((w) => w > want);
  const share = (want - widths[i - 1]) / (widths[i] - widths[i - 1]);
  return { fontSize: most, fontStretch: `${STRETCHES[i - 1] + share * (STRETCHES[i] - STRETCHES[i - 1])}%` };
}

/** Řádek je vysoký jen jako velká písmena. O kolik písma přesáhne nožička nebo háček: */
const DROP = 0.18;
const DROPS = /[gjpqyýQ,;]/;
const RISES = /[ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/;

/** Každý řádek si vezme takovou šířku písma, aby zaplnil celý prostor. `tall` je největší písmo jako podíl šířky. */
export function Lettering({ text, tall = 0.36, most = 3, as: Tag = "span", className = "" }: {
  text: string; tall?: number; most?: number; as?: "span" | "h1" | "h2" | "p"; className?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [width, setWidth] = useState(0);
  useSyncExternalStore(watchFont, () => loaded, () => false);
  useLayoutEffect(() => {
    if (!ref.current) return;
    setWidth(ref.current.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const lines = linesOf(text, most).map((line) => ({ line, style: width ? fitLine(line, width, width * tall) : undefined }));
  return (
    <Tag ref={ref} className={`block w-full ${className}`}>
      {lines.map(({ line, style }, i) => {
        const above = lines[i - 1];
        const gap = above ? 0.07 + (above.style && style && DROPS.test(above.line) ? (DROP * above.style.fontSize) / style.fontSize : 0) : 0;
        return (
          <span
            key={i} className="fit"
            style={{ ...(style ?? { visibility: "hidden" }), paddingTop: `${gap + (RISES.test(line) ? DROP : 0)}em`, paddingBottom: i === lines.length - 1 && DROPS.test(line) ? `${DROP}em` : 0 }}
          >
            {line}{" "}
          </span>
        );
      })}
    </Tag>
  );
}