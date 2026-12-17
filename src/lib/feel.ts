import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** Lehké ťuknutí: přepnutí, přidání, odškrtnutí. */
export const tick = (): void => {
  if (Capacitor.isNativePlatform()) void Haptics.impact({ style: ImpactStyle.Light });
};
/** Něco se dokončilo: uložený nákup, uvařené jídlo. */
export const thud = (): void => {
  if (Capacitor.isNativePlatform()) void Haptics.notification({ type: NotificationType.Success });
};

export const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Barvy míst ze samolepky/look.css v pořadí, jak jdou za sebou na cestě. `me` je mimo ni. */
export const COLORS = ["buy", "home", "cook", "day"] as const;
export type Color = (typeof COLORS)[number] | "me";

/** Obarví celou obrazovku. Prohlížeč při tom přepočítá úplně všechno, do skrolu to nepatří. */
export const paint = (color: Color): void => document.documentElement.style.setProperty("--field", `var(--${color})`);

/** Barva v půli cesty mezi dvěma místy. */
export function colorAt(at: number): string {
  const left = Math.floor(at);
  const share = Math.round((at - left) * 100);
  return share ? `color-mix(in oklab, var(--${COLORS[left]}), var(--${COLORS[left + 1]}) ${share}%)` : `var(--${COLORS[left]})`;
}

/** Rozpohybuje prvek z daného stavu do jeho skutečného. Křivka je `--spring` z look.css. */
export function springFrom(el: Element, from: Keyframe, duration = 480): void {
  if (still()) return;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--spring").trim();
  el.animate([{ ...from, offset: 0 }], { duration, easing });
}

/** Otevře list tak, že samolepka, na kterou se ťuklo, do něj sama přeletí. */
export function lift(from: Element, open: () => void): void {
  const sticker = from.querySelector<HTMLElement>("[data-sticker]");
  if (!sticker || still() || !("startViewTransition" in document)) return open();
  const flying = "sticker";
  let landed: HTMLElement | null = null;
  sticker.style.viewTransitionName = flying;
  const flight = document.startViewTransition(() => {
    sticker.style.viewTransitionName = "";
    flushSync(open);
    landed = document.querySelector<HTMLElement>("dialog[open] [data-landing] [data-sticker]");
    if (landed) landed.style.viewTransitionName = flying;
  });
  void flight.finished.finally(() => {
    if (landed) landed.style.viewTransitionName = "";
  });
}

const LEAVE_MS = 220;

/** React list odstraní hned, dolů proto odjede jeho kopie. Zůstává ve svém místě, aby měla jeho barvu. */
export function slideAway(sheet: HTMLDialogElement): void {
  const place = sheet.closest(".place");
  const copy = sheet.cloneNode(true) as HTMLDialogElement;
  const { scrollTop } = sheet.querySelector(".panel") ?? sheet;
  queueMicrotask(() => {
    if (sheet.isConnected || still() || !("showPopover" in copy)) return;
    for (const inner of copy.querySelectorAll("dialog")) inner.remove();
    copy.removeAttribute("open");
    copy.popover = "manual";
    copy.inert = true;
    copy.classList.add("leaving");
    (place?.isConnected ? place : document.body).append(copy);
    copy.showPopover();
    (copy.querySelector(".panel") ?? copy).scrollTo(0, scrollTop);
    copy.animate([{ transform: "translateY(100%)" }], { duration: LEAVE_MS, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)", fill: "forwards" })
      .finished.finally(() => copy.remove());
  });
}

/**
 * Potomek s `data-glide`, který po překreslení změnil místo, tam doklouže. Nový vyskočí.
 * Vrácený ref patří na společného předka s `position: relative`.
 */
export function useGlide<T extends HTMLElement>(): React.RefObject<T | null> {
  const ref = useRef<T>(null);
  const places = useRef<Map<string, [number, number]> | null>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const before = places.current;
    const after = new Map<string, [number, number]>();
    for (const el of root.querySelectorAll<HTMLElement>("[data-glide]")) {
      // Z rozložení, ne z obdélníku na obrazovce: ten by se měnil i běžící animací.
      let [x, y] = [0, 0];
      for (let node: HTMLElement | null = el; node && node !== root; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
      }
      const id = el.dataset.glide ?? "";
      const old = before?.get(id);
      after.set(id, [x, y]);
      if (old && (old[0] !== x || old[1] !== y)) springFrom(el, { transform: `translate(${old[0] - x}px, ${old[1] - y}px)`, zIndex: 2 });
      else if (before && !old) springFrom(el, { transform: "scale(0.6)", opacity: 0 });
    }
    places.current = after;
  });
  return ref;
}
