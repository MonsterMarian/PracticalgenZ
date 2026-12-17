import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { AppData } from "@/components/app-context";
import { today } from "@/lib/days";
import { pricesOf, type Item } from "@/lib/foods";
import { change, foodRef, newKey, productRef, type Change, type Place, type Ref, type Shop, type ShopItem } from "@/lib/model";
import { portionOf, quote } from "@/lib/prices";
import type { Need } from "@/lib/recipes";
import { exportAll } from "@/lib/store";
/** Nový kus doma. */
export function stockChange(app: AppData, item: Item, g: number, place: Place, mine: boolean, paid?: number, expires?: string): Change {
  return change("stock", newKey(), {
    ...(item.product ? { product: item.ref.slice(2) } : { food: item.ref.slice(2) }),
    g, place, owner: mine ? app.uid : null, by: app.uid, at: new Date().toISOString(),
    expires: expires || undefined, paid,
  });
}

/** Co se přineslo z obchodu a ještě to není v lednici. */
export interface Bought {
  ref: Ref;
  count: number;
  g?: number;
  mine?: boolean;
}

/** Cena balení předvyplněná z toho, co domácnost ví. */
export function knownPrice(app: AppData, item: Item, g: number, shop: Shop | undefined): number | undefined {
  const q = quote(pricesOf(item.ref, app.state.price, app.state.product), shop, app.now);
  return q ? Math.round(q.perG * g * 10) / 10 : undefined;
}

/** Položky nákupního seznamu, které tímhle padly. Stačí stejná obecná potravina. */
export function boughtChanges(app: AppData, items: Item[]): Change[] {
  return Object.entries(app.state.shop)
    .filter(([, s]) => items.some((i) => s.ref === i.ref || (i.food && s.ref === `f:${i.food.id}`)))
    .map(([key]) => change("shop", key, null));
}

export const WATER = foodRef("voda");

/** Co už má nový člověk za sebou: něco je doma a něco je zapsané. Sklenice vody se nepočítá. */
export const firstSteps = ({ state }: AppData): { stocked: boolean; logged: boolean } => ({
  stocked: Object.keys(state.stock).length > 0,
  logged: Object.values(state.eat).some((e) => e.ref !== WATER),
});

/** Stejná věc od víc lidí je jeden řádek. */
export interface Entry {
  ref: Ref;
  item: Item;
  rows: [string, ShopItem][];
  qty: number;
  g?: number;
  bought: boolean;
  cost?: number;
  sale: boolean;
}

export function entriesOf(app: AppData): Entry[] {
  const groups = new Map<Ref, [string, ShopItem][]>();
  for (const row of Object.entries(app.state.shop)) groups.set(row[1].ref, [...(groups.get(row[1].ref) ?? []), row]);
  return [...groups].flatMap(([ref, rows]): Entry[] => {
    const item = app.item(ref);
    if (!item) return [];
    const grams = rows.flatMap(([, r]) => r.g ?? []);
    const qty = rows.reduce((s, [, r]) => s + r.qty, 0);
    const g = grams.length ? grams.reduce((a, b) => a + b, 0) : undefined;
    const prices = pricesOf(ref, app.state.price, app.state.product);
    const price = quote(prices, app.settings.shop, app.now);
    const usual = portionOf(item, qty, prices);
    const weight = g ?? (usual.g ?? 0) * usual.count;
    return [{ ref, item, rows, qty, g, bought: rows.every(([, r]) => r.bought), cost: price && weight ? price.perG * weight : undefined, sale: Boolean(price?.sale) }];
  });
}

const OFTEN_DAYS = 60;

export function oftenBought(app: AppData): Item[] {
  const since = new Date(app.now - OFTEN_DAYS * 86_400_000).toISOString();
  const counts = new Map<Ref, number>();
  for (const s of Object.values(app.state.stock)) {
    if (s.at < since || (s.product && app.state.product[s.product]?.dish)) continue;
    const ref = s.product ? productRef(s.product) : foodRef(s.food ?? "");
    counts.set(ref, (counts.get(ref) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).map(([ref]) => ref);
  return [...new Set([...app.house.pinned, ...top])].slice(0, 12).flatMap((ref) => app.item(ref) ?? []);
}

/** Na seznam jde rovnou výrobek, který domácnost obvykle kupuje. */
export function usualRef({ state: { stock, product: products } }: AppData, need: Need): Ref {
  const food = need.item.food?.id ?? need.food;
  const last = Object.values(stock)
    .filter((s) => s.product && !products[s.product]?.dish && products[s.product]?.food === food)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  return last?.product ? productRef(last.product) : foodRef(food);
}

export async function exportFile(): Promise<void> {
  const name = `practic-genz-${today()}.json`;
  const data = exportAll();
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
    return;
  }
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}
