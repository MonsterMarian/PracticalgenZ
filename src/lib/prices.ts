import { addDays, daysBetween, today } from "@/lib/days";
import type { Item } from "@/lib/foods";
import type { Price, Shop } from "@/lib/model";

const FRESH = 30;
const VALID = 90;
const SALE_DAYS = 7;

export const perGram = (p: Pick<Price, "czk" | "g">): number => p.czk / p.g;
const confirmed = (p: Price): string => p.seen ?? p.at;
const age = (p: Price, now: number) => daysBetween(confirmed(p), today(now));
const newest = (prices: Price[]) => [...prices].sort((a, b) => confirmed(b).localeCompare(confirmed(a)))[0] as Price | undefined;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const saleValid = (p: Price, now: number) => Boolean(p.sale) && (p.until ?? addDays(p.at, SALE_DAYS)) >= today(now);

export interface Quote {
  /** Kč za gram. */
  perG: number;
  /** Datum, když je cena starší než 30 dní. */
  since?: string;
  /** Starší než 90 dní, jiná není. */
  old?: true;
  sale?: true;
}

function quoteOf(p: Price, now: number): Quote {
  const days = age(p, now);
  return { perG: perGram(p), ...(days > FRESH ? { since: confirmed(p) } : {}), ...(days > VALID ? { old: true as const } : {}) };
}

/** Platná akce ve zvoleném obchodě → nejnovější běžná cena v něm → medián všech obchodů → stará cena. */
export function quote(prices: Price[], shop?: Shop, now = Date.now()): Quote | undefined {
  const sale = newest(prices.filter((p) => p.shop === shop && saleValid(p, now)));
  if (sale) return { perG: perGram(sale), sale: true };
  const normal = prices.filter((p) => !p.sale);
  const recent = normal.filter((p) => age(p, now) <= VALID);
  const here = newest(recent.filter((p) => p.shop === shop));
  if (here) return quoteOf(here, now);
  const last = newest(recent);
  if (last) return { ...quoteOf(last, now), perG: median(recent.map(perGram)) };
  const old = newest(normal);
  return old && quoteOf(old, now);
}

export const activeSales = (prices: Price[], now = Date.now()): Price[] => prices.filter((p) => saleValid(p, now));

/** Nejnovější běžná cena z každého obchodu, od nejlevnější. */
export function byShop(prices: Price[]): Price[] {
  const shops = new Set(prices.filter((p) => !p.sale).map((p) => p.shop));
  return [...shops]
    .map((shop) => newest(prices.filter((p) => p.shop === shop && !p.sale)) as Price)
    .sort((a, b) => perGram(a) - perGram(b));
}

/** Kolik gramů v kolika kusech se kupuje: známé balení, jinak tolik, co minule. Několik kusů ovoce nebo pečiva jsou opravdu kusy. */
export function portionOf(item: Pick<Item, "ref" | "packG" | "unitG">, qty: number, prices: Price[]): { g?: number; count: number } {
  const last = item.unitG && qty > 1 ? undefined : newest(prices.filter((p) => p.ref === item.ref))?.g;
  const pack = item.packG ?? last;
  return pack ? { g: pack, count: qty } : { g: item.unitG && item.unitG * qty, count: 1 };
}

/** Obvyklá cena stejného množství, když nová vybočuje o víc než 50 %. Chytí překlep i cenu za kilo. */
export function suspicious(next: Pick<Price, "czk" | "g" | "sale">, prices: Price[], now = Date.now()): number | undefined {
  const usual = quote(prices.filter((p) => !p.sale), undefined, now);
  if (!usual || next.sale) return undefined;
  const expected = usual.perG * next.g;
  return Math.abs(next.czk - expected) > expected * 0.5 ? expected : undefined;
}

const CZK = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });
export const czk = (x: number): string => `${CZK.format(x >= 100 ? Math.round(x) : Math.round(x * 10) / 10)} Kč`;
