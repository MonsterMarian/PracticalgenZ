"use client";

import { useState } from "react";
import type { Item } from "@/lib/foods";
import type { Quality } from "@/lib/quality";

/** Fotka výrobku, jinak kresba potraviny, u volného textu jeho první písmeno. */
export function Picture({ item, className = "size-10" }: { item: Pick<Item, "name" | "img" | "icon">; className?: string }) {
  const [photo, setPhoto] = useState(false);
  const [missing, setMissing] = useState(false);
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center ${className}`}>
      {photo ? null : item.icon && !missing ? (
        <img src={`/food-regal/${item.icon}.svg`} alt="" decoding="async" onError={() => setMissing(true)} className="size-full object-contain" />
      ) : <span className="text-lg font-semibold text-muted">{item.name.slice(0, 1).toUpperCase()}</span>}
      {item.img ? <img src={item.img} alt="" loading="lazy" onLoad={() => setPhoto(true)} className={`absolute max-h-full max-w-full rounded-md bg-white ${photo ? "" : "opacity-0"}`} /> : null}
    </span>
  );
}

const LEVELS = { danger: "bg-danger-fill/45", warn: "bg-warn-fill/40", calm: "bg-foreground/12" };

/** Dlaždice s věcí je zároveň hladina: jak vysoko sahá, tolik jí zbývá, a barva říká, jestli spěchá. */
export function Tile({ item, share = 0, tone, faded, className = "size-13" }: {
  item: Pick<Item, "name" | "img" | "icon">; share?: number; tone?: "danger" | "warn"; faded?: boolean; className?: string;
}) {
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-control ${className}`}>
      <span className={`absolute inset-x-0 bottom-0 transition-[height] duration-500 ease-snap ${LEVELS[tone ?? "calm"]}`} style={{ height: `${Math.min(1, share) * 100}%` }} />
      <Picture item={item} className={`size-[76%] ${faded ? "opacity-35 grayscale" : ""}`} />
    </span>
  );
}

const GRADES = ["bg-danger-fill", "bg-warn-fill", "bg-[#e3c21c]", "bg-[#8fc93a]", "bg-[#23a455]"];

/** Kvalita: číslo a barevná tečka. */
export function Score({ quality, className = "text-sm" }: { quality: Quality; className?: string }) {
  return (
    <span role="img" aria-label={`Kvalita ${quality.score} ze 100: ${quality.word}`} className={`inline-flex items-center gap-[0.35em] font-medium tabular-nums ${className}`}>
      <span aria-hidden className={`size-[0.6em] rounded-full ${GRADES[quality.grade]}`} />
      <span aria-hidden>{quality.score}</span>
    </span>
  );
}