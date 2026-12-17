"use client";

import { useState } from "react";
import type { Item } from "@/lib/foods";
import { czk } from "@/lib/prices";
import type { Quality } from "@/lib/quality";

/** Fotka výrobku, jinak kresba potraviny, u volného textu jeho první písmeno. Stojí na spodní hraně. */
export function Picture({ item, className = "size-14" }: { item: Pick<Item, "name" | "img" | "icon">; className?: string }) {
  const [photo, setPhoto] = useState(false);
  const [missing, setMissing] = useState(false);
  return (
    <span aria-hidden className={`relative flex shrink-0 items-end justify-center ${className}`}>
      {photo ? null : item.icon && !missing ? (
        <img src={`/food-regal/${item.icon}.svg`} alt="" decoding="async" onError={() => setMissing(true)} className="size-full object-contain object-bottom" />
      ) : (
        <span className="display grid aspect-square h-3/4 -rotate-3 place-items-center rounded-sm bg-accent text-[1.75em] leading-none text-accent-foreground shadow-sm">
          {item.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      {item.img ? (
        <img
          src={item.img} alt="" loading="lazy" onLoad={() => setPhoto(true)}
          className={`absolute bottom-0 max-h-full max-w-full rounded-[0.3rem] bg-white shadow-[0_0_0_1px_rgb(10_30_24/0.1)] ${photo ? "" : "opacity-0"}`}
        />
      ) : null}
    </span>
  );
}

const GRADES = ["bg-danger-fill text-white", "bg-warn-fill text-accent-foreground", "bg-accent text-accent-foreground", "bg-[#8fc93a] text-accent-foreground", "bg-[#178048] text-white"];

/** Kvalita jako nálepka na ovoci. Velikost určuje písmo. */
export function Sticker({ quality, className = "text-lg" }: { quality: Quality; className?: string }) {
  return (
    <span role="img" aria-label={`Kvalita ${quality.score} ze 100: ${quality.word}`} className={`sticker display ${GRADES[quality.grade]} ${className}`}>
      <span aria-hidden>{quality.score}</span>
    </span>
  );
}

/** Cena jako na cenovce: velké koruny, haléře a měna v malém sloupci vedle. */
export function Price({ value, className = "text-3xl" }: { value: number; className?: string }) {
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  const whole = Math.floor(rounded);
  const rest = Math.round((rounded - whole) * 100);
  return (
    <span className={`display inline-flex whitespace-nowrap leading-[0.8] ${className}`}>
      <span aria-hidden>{whole.toLocaleString("cs-CZ")}</span>
      <span aria-hidden className="ml-[0.08em] flex flex-col gap-[0.18em] text-[0.42em] leading-[0.8]">{rest ? <span>{rest}</span> : null}<span>Kč</span></span>
      <span className="sr-only">{czk(value)}</span>
    </span>
  );
}

/** Dvojice čára, mezera. */
const BARS = [
  [2, 1], [1, 1], [3, 2], [1, 1], [1, 1], [4, 1], [2, 2], [1, 1], [1, 2], [3, 1], [2, 1], [1, 1], [1, 1], [2, 2], [4, 1], [1, 1], [2, 1], [1, 2], [3, 1],
  [1, 1], [1, 1], [2, 1], [3, 2], [1, 1], [2, 1], [1, 1], [4, 2], [1, 1], [1, 1], [2, 1], [3, 1], [1, 2], [1, 1], [2, 1], [4, 1], [1, 1], [2, 2], [1, 1], [3, 1], [1, 0],
];
const WIDTH = BARS.reduce((s, [bar, gap]) => s + bar + gap, 0);

/** Postup jako čárový kód: hotová část je plná, zbytek bledý. `intro` ho při prvním zobrazení postupně vytiskne. */
export function Barcode({ share, label, intro, className = "h-14" }: { share: number; label: string; intro?: boolean; className?: string }) {
  let x = 0;
  return (
    <svg viewBox={`0 0 ${WIDTH} 10`} preserveAspectRatio="none" role="img" aria-label={label} className={`block w-full ${className}`}>
      {BARS.map(([bar, gap], i) => {
        const left = x;
        x += bar + gap;
        const full = (left + bar / 2) / WIDTH <= share;
        return (
          <rect
            key={left} x={left} width={bar} height="10" fill="currentColor" opacity={full ? 1 : 0.2}
            style={{
              transition: `opacity 0.3s ${i * 8}ms`, transformOrigin: "50% 100%", transformBox: "fill-box",
              animation: intro ? `regal-grow-y 0.4s ${i * 12}ms var(--spring) backwards` : undefined,
            }}
          />
        );
      })}
    </svg>
  );
}
