import { defaultExpiry, freshness, matchesFood, take, type Pack } from "@/lib/fridge";
import { DISH_DAYS, ETHANOL_DENSITY, foodById, pricesOf, resolve, type Flag, type Item } from "@/lib/foods";
import {
  ALLERGENS, change, foodRef, newKey, NUTRIENTS, type Allergen, type Change, type Health, type Nutrients, type Price,
  type Product, type Recipe, type Shop,
} from "@/lib/model";
import type { StockNutrient, Targets } from "@/lib/nutrition";
import { quote } from "@/lib/prices";
import { mixQuality, type Quality } from "@/lib/quality";

export interface Need {
  /** Co se opravdu použije: když doma není přesně tahle surovina, její náhrada, která tam je. */
  item: Item;
  food: string;
  g: number;
  optional: boolean;
  staple: boolean;
  have: number;
  state: "have" | "low" | "missing";
  /** Balení, ze kterých se bude brát. */
  packs: Pack[];
}

export interface Matched {
  id: string;
  recipe: Recipe;
  needs: Need[];
  /** 0 = mám všechno, 1 = chybí jedna nebo dvě věci, 2 = ostatní. */
  group: 0 | 1 | 2;
  missing: Need[];
  /** Na porci. */
  n: Nutrients;
  portionG: number;
  mix: Item;
  quality?: Quality;
  toBuy: Cost;
  portionCost: Cost;
  score: number;
}

export interface Cost {
  czk: number;
  /** Ceny chybí u víc než 30 % hmotnosti, takže číslo je jen spodní odhad. */
  rough: boolean;
}

export interface Pantry {
  /** Jen společné a moje balení. */
  packs: Pack[];
  staples: string[];
  prices: Record<string, Price>;
  products: Record<string, Product>;
  shop?: Shop;
}

const ROUGH_SHARE = 0.3;
/** Kolik Kč za dokoupení už do řazení nepřidá nic. */
const EXPENSIVE = 150;

export function mixOf(parts: { item: Item; g: number }[]): Item {
  const total = parts.reduce((s, p) => s + p.g, 0) || 1;
  const per100 = (f: (i: Item) => number) => parts.reduce((s, p) => s + f(p.item) * p.g, 0) / total;
  const kcal = parts.reduce((s, p) => s + (p.item.n.kcal ?? 0) * p.g, 0);
  const flags = new Set<Flag>();
  // Do stropů a varování stačí, že to v jídle je. Druh jídla (nápoj, tuk, sýr) se ze suroviny nedědí.
  for (const p of parts) for (const f of p.item.flags) if ("mrpaeh".includes(f)) flags.add(f);
  return {
    ref: "t:směs", name: "", icon: "jidlo", dept: "Ostatní", place: "lednice",
    n: Object.fromEntries(NUTRIENTS.map((k) => [k, per100((i) => i.n[k] ?? 0)])),
    est: [...NUTRIENTS], flags, allergens: [...new Set(parts.flatMap((p) => p.item.allergens))],
    alcohol: per100((i) => i.alcohol), fruitVeg: per100((i) => i.fruitVeg), processed: per100((i) => i.processed),
    upf: kcal ? parts.reduce((s, p) => s + p.item.upf * (p.item.n.kcal ?? 0) * p.g, 0) / kcal : 0,
  };
}

function costOf(parts: { item: Item; g: number; packs?: Pack[] }[], pantry: Pantry): Cost {
  let czk = 0;
  let unknown = 0;
  let total = 0;
  for (const { item, g, packs = [] } of parts) {
    let rest = g;
    total += g;
    for (const p of packs) {
      const part = Math.min(rest, p.left);
      if (p.stock.paid === undefined) continue;
      czk += (p.stock.paid / p.stock.g) * part;
      rest -= part;
    }
    if (rest <= 0) continue;
    const q = quote(pricesOf(item.ref, pantry.prices, pantry.products), pantry.shop);
    if (q) czk += q.perG * rest;
    else unknown += rest;
  }
  return { czk, rough: total > 0 && unknown / total > ROUGH_SHARE };
}

export function matchRecipe(id: string, recipe: Recipe, pantry: Pantry, servings = recipe.servings, weak?: StockNutrient, targets?: Targets): Matched {
  const factor = servings / recipe.servings;
  const needs = recipe.ingredients.flatMap((ing): Need[] => {
    const packs = pantry.packs.filter((p) => matchesFood(p.item, ing.food));
    const exact = !packs.length || packs.some((p) => p.item.food?.id === ing.food);
    const item = resolve(foodRef((exact ? undefined : packs[0].item.food?.id) ?? ing.food), pantry.products);
    if (!item) return [];
    const g = ing.g * factor;
    const have = packs.reduce((s, p) => s + p.left, 0);
    const staple = pantry.staples.includes(ing.food);
    // 5 % rozdíl je pod přesností kuchyně.
    const state = staple || have >= g * 0.95 ? "have" : have > 0 ? "low" : "missing";
    return [{ item, food: ing.food, g, optional: Boolean(ing.optional), staple, have, state, packs }];
  });

  const missing = needs.filter((x) => x.state !== "have" && !x.optional);
  // Nepovinné, které doma nejsou, se do porce nepočítají.
  const used = needs.filter((x) => !x.optional || x.state === "have");
  const parts = used.flatMap((x) => partsOf(x));
  const mix = mixOf(parts);
  const portionG = parts.reduce((s, p) => s + p.g, 0) / servings;
  const n = Object.fromEntries(NUTRIENTS.map((k) => [k, ((mix.n[k] ?? 0) * portionG) / 100])) as Nutrients;
  const quality = mixQuality(mix, parts);
  const toBuy = costOf(missing.map((x) => ({ item: x.item, g: x.g - x.have })), pantry);
  const all = costOf(used.map((x) => ({ item: x.item, g: x.g, packs: x.packs })), pantry);

  const tracked = used.filter((x) => !x.staple && x.have > 0);
  const expiring = tracked.filter((x) => x.packs.some((p) => freshness(p.expires)));
  const boost = weak && targets ? Math.min(1, (n[weak] ?? 0) / targets.daily[weak]) : 0;
  return {
    id, recipe, needs, missing, n, portionG, mix, quality, toBuy,
    portionCost: { czk: all.czk / servings, rough: all.rough },
    group: missing.length === 0 ? 0 : missing.length <= 2 ? 1 : 2,
    score: 3 * (tracked.length ? expiring.length / tracked.length : 0) + 2 * boost
      + (1 - Math.min(1, toBuy.czk / EXPENSIVE)) + (quality?.score ?? 0) / 100,
  };
}

/** Z čeho se surovina opravdu vezme: nejdřív balení z lednice s jejich živinami, zbytek obecná potravina. */
function partsOf(need: Need): { item: Item; g: number }[] {
  const parts: { item: Item; g: number }[] = [];
  let rest = need.g;
  for (const p of need.packs) {
    const g = Math.min(rest, p.left);
    if (g > 0) parts.push({ item: p.item, g });
    rest -= g;
  }
  if (rest > 0) parts.push({ item: need.item, g: rest });
  return parts;
}

export const byUsefulness = (a: Matched, b: Matched): number => a.group - b.group || b.score - a.score;

/** Proč se recept nehodí k dietě nebo alergiím z profilu. */
export function dietConflict(recipe: Recipe, h: Health | undefined): string | undefined {
  if (!h) return undefined;
  const foods = recipe.ingredients.filter((i) => !i.optional).flatMap((i) => foodById(i.food) ?? []);
  const contains = (a: Allergen) => foods.some((f) => f.allergens?.includes(a));
  const allergen = h.allergens?.find(contains);
  if (allergen) return `obsahuje ${ALLERGENS[allergen]}`;
  if (h.states?.includes("laktoza") && contains("milk")) return "obsahuje mléko";
  const meat = foods.some((f) => f.flags?.includes("m"));
  if ((h.states?.includes("vegetarian") || h.states?.includes("vegan")) && meat) return "obsahuje maso";
  if (h.states?.includes("vegan") && (contains("milk") || contains("egg") || foods.some((f) => f.flags?.includes("h")))) return "není veganské";
  return undefined;
}

/** Skutečně použité množství u surovin, pořadí odpovídá `needs`. */
export function cook(
  m: Matched, amounts: number[], portions: number, eaten: number, leftover: { owner: string | null } | null, by: string, at: string,
): { changes: Change[]; mix: Item; portionG: number; dish?: string } {
  const used = m.needs.map((x, i) => ({ ...x, g: amounts[i] })).filter((x) => x.g > 0);
  const parts = used.flatMap(partsOf);
  const total = parts.reduce((s, p) => s + p.g, 0);
  const base = mixOf(parts);
  const mix: Item = { ...base, name: m.recipe.name };
  const portionG = total / portions;
  const changes = used.flatMap((x) => take(x.packs, x.g, "take", by, at));
  const rest = portions - eaten;
  if (!leftover || rest <= 0) return { changes, mix, portionG };

  const dish = newKey();
  const product: Product = {
    name: m.recipe.name, dish: true, g: total, pieces: portions, n: base.n, allergens: base.allergens,
    fruitVeg: base.fruitVeg, alcohol: base.alcohol / ETHANOL_DENSITY, flags: [...base.flags], processed: base.processed,
    upf: base.upf,
  };
  changes.push(
    change("product", dish, product),
    change("stock", newKey(), {
      product: dish, g: rest * portionG, place: "lednice", owner: leftover.owner, by, at,
      expires: defaultExpiry({ ...mix, shelf: DISH_DAYS }, "lednice", Date.parse(at)),
    }),
  );
  return { changes, mix, portionG, dish };
}
