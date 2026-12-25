import { addDays, daysBetween, today } from "@/lib/days";
import { foodById, resolve, type Item } from "@/lib/foods";
import { change, newKey, refOf, type Change, type Move, type Place, type Product, type Ref, type Stock } from "@/lib/model";

/** Balení v lednici i s tím, co z něj zbývá. */
export interface Pack {
  key: string;
  stock: Stock;
  item: Item;
  left: number;
  opened?: string;
  /** Datum spotřeby, po otevření zkrácené. */
  expires?: string;
}

export interface Tile {
  ref: Ref;
  item: Item;
  /** Nejdřív to, co dřív končí. */
  packs: Pack[];
  left: number;
  expires?: string;
}

const LAST = "9999";
const EMPTY_G = 0.5;

/** Zbývá = původní množství + součet pohybů, takže se ubrání dvou lidí offline jen sečtou. */
export function packsOf(
  stock: Record<string, Stock>, moves: Record<string, Move>, products: Record<string, Product>,
): Pack[] {
  const sums = new Map<string, number>();
  const opened = new Map<string, string>();
  for (const m of Object.values(moves)) {
    sums.set(m.stock, (sums.get(m.stock) ?? 0) + m.g);
    if (m.g < 0 && m.at < (opened.get(m.stock) ?? LAST)) opened.set(m.stock, m.at);
  }
  return Object.entries(stock)
    .flatMap(([key, s]): Pack[] => {
      const item = resolve(refOf(s), products);
      const left = s.g + (sums.get(key) ?? 0);
      if (!item || left <= EMPTY_G) return [];
      const openedAt = opened.get(key);
      // V mrazáku otevření nic nezkracuje.
      const afterOpening = openedAt && item.open !== undefined && s.place !== "mrazak"
        ? addDays(today(Date.parse(openedAt)), item.open) : undefined;
      // Starší verze datum spotřeby samy odhadovaly. Takový odhad se neukazuje, jen datum z obalu (a uvařené jídlo).
      const guessed = !item.product?.dish && s.expires === defaultExpiry(item, s.place, Date.parse(s.at));
      const expires = [guessed ? undefined : s.expires, afterOpening].filter((d): d is string => Boolean(d)).sort()[0];
      return [{ key, stock: s, item, left, opened: openedAt, expires }];
    })
    .sort((a, b) => (a.expires ?? LAST).localeCompare(b.expires ?? LAST) || a.stock.at.localeCompare(b.stock.at));
}

export function tilesOf(packs: Pack[]): Tile[] {
  const tiles = new Map<string, Tile>();
  for (const p of packs) {
    // Moje a Společné stejného výrobku jsou dvě dlaždice, jinak by se snědlo cizí.
    const id = `${p.item.ref}|${p.stock.owner ?? ""}|${p.stock.place}`;
    const tile = tiles.get(id);
    if (tile) {
      tile.packs.push(p);
      tile.left += p.left;
    } else tiles.set(id, { ref: p.item.ref, item: p.item, packs: [p], left: p.left, expires: p.expires });
  }
  return [...tiles.values()];
}

/** Na cizí „Moje“ nesahají recepty ani upozornění. */
export const usable = (packs: Pack[], uid: string): Pack[] => packs.filter((p) => !p.stock.owner || p.stock.owner === uid);

/** Ubere z balení popořadě. Víc, než zbývá, neubere. */
export function take(packs: Pack[], g: number, type: Move["type"], by: string, at: string): Change[] {
  const changes: Change[] = [];
  let rest = g;
  for (const p of packs) {
    const part = Math.min(rest, p.left);
    if (part <= 0) continue;
    changes.push(change("move", newKey(), { stock: p.key, type, g: -part, by, at }));
    rest -= part;
  }
  return changes;
}

export function defaultExpiry(item: Item, place: Place, now = Date.now()): string | undefined {
  // Domácí mrazák prodlouží život skoro čemukoli aspoň na tři měsíce.
  if (place === "mrazak") return addDays(today(now), Math.max(90, item.shelf ?? 0));
  return item.shelf === undefined ? undefined : addDays(today(now), item.shelf);
}

export interface Freshness {
  label: string;
  tone: "danger" | "warn";
}

/** Kolik zbývá, krátce na cenovku. */
export function daysLeft(expires: string, now = Date.now()): string {
  const days = daysBetween(today(now), expires);
  if (days < 0) return "prošlé";
  if (days < 2) return days ? "zítra" : "dnes";
  if (days < 5) return `${days} dny`;
  return days <= 60 ? `${days} dní` : `${Math.round(days / 30)} měs.`;
}

/** Jen to, co končí do tří dnů. */
export function freshness(expires: string | undefined, now = Date.now()): Freshness | undefined {
  if (!expires) return undefined;
  const days = daysBetween(today(now), expires);
  return days > 3 ? undefined : { label: daysLeft(expires, now), tone: days < 1 ? "danger" : "warn" };
}

/** Jak moc to spěchá: 0 dnes nebo prošlé, 1 zítra, 2 do tří dnů, 3 do týdne, 4 počká. */
export function urgency(expires: string | undefined, now = Date.now()): 0 | 1 | 2 | 3 | 4 {
  if (!expires) return 4;
  const days = daysBetween(today(now), expires);
  return days < 1 ? 0 : days < 2 ? 1 : days < 4 ? 2 : days < 8 ? 3 : 4;
}

/** Na 500 g vloček se počítá na gramy, na vejce po kusech, na načaté balení zlomkem. */
export function formatAmount(g: number, item: Pick<Item, "unitG" | "packG" | "flags" | "product">): string {
  if (item.product?.dish && item.unitG) return `${(Math.round((g / item.unitG) * 2) / 2).toLocaleString("cs-CZ")} porce`;
  if (item.unitG) {
    const pieces = Math.round((g / item.unitG) * 2) / 2;
    if (pieces >= 0.5 && Math.abs(pieces * item.unitG - g) < item.unitG * 0.1) return `${String(pieces).replace(".", ",")} ks`;
  }
  return formatGrams(g, item.flags.has("d"));
}

export function formatGrams(g: number, liquid = false): string {
  const [small, big] = liquid ? ["ml", "l"] : ["g", "kg"];
  if (g >= 1000) return `${String(Math.round(g / 10) / 100).replace(".", ",")} ${big}`;
  return `${g < 10 ? String(Math.round(g * 10) / 10).replace(".", ",") : Math.round(g)} ${small}`;
}

/** Stejná nebo zaměnitelná potravina: „sýr“ v receptu vezme eidam i goudu. */
export function matchesFood(item: Item, foodId: string): boolean {
  if (item.product?.dish || !item.food) return false;
  const group = foodById(foodId)?.group;
  return item.food.id === foodId || (group !== undefined && item.food.group === group);
}

export interface Waste {
  value: number;
  unpriced: number;
}

const worth = (s: Stock, g: number) => (s.paid === undefined ? undefined : (s.paid / s.g) * g);

function total(values: (number | undefined)[]): Waste {
  return values.reduce<Waste>(
    (sum, v) => (v === undefined ? { ...sum, unpriced: sum.unpriced + 1 } : { ...sum, value: sum.value + v }),
    { value: 0, unpriced: 0 },
  );
}

export const fridgeValue = (packs: Pack[]): Waste => total(packs.map((p) => worth(p.stock, p.left)));

export function wasted(stock: Record<string, Stock>, moves: Record<string, Move>, now = Date.now()): Waste {
  const since = new Date(now - 30 * 86_400_000).toISOString();
  return total(
    Object.values(moves)
      .filter((m) => m.type === "waste" && m.at >= since && stock[m.stock])
      .map((m) => worth(stock[m.stock], -m.g)),
  );
}
