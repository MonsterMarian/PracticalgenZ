import raw from "@/lib/foods.json";
import type { Allergen, Dept, Nutrient, Nutrients, Place, Price, Product, Ref } from "@/lib/model";

/** v ovoce a zelenina, d nápoj, f tuk, c sýr, m maso, r červené maso, p uzeniny, a alkohol, e energy drink, h med, b základní zásoba, w celozrnné */
export type Flag = "v" | "d" | "f" | "c" | "m" | "r" | "p" | "a" | "e" | "h" | "b" | "w";

/** Obecná potravina. Vzniká skriptem scripts/foods.mjs z dat USDA, ručně se nemění. */
export interface Food {
  id: string;
  name: string;
  syn: string;
  dept: Dept;
  place: Place;
  nova: number;
  unitG?: number;
  shelf: number;
  open: number;
  flags?: Flag[];
  allergens?: Allergen[];
  group?: string;
  /** g na 100 g */
  alcohol?: number;
  n: Nutrients;
}

export const FOODS = raw as Food[];
const BY_ID = new Map(FOODS.map((f) => [f.id, f]));
export const foodById = (id: string | undefined): Food | undefined => (id ? BY_ID.get(id) : undefined);

/** Co mívá doma skoro každý, a kolik gramů se toho běžně kupuje. Nejdřív věci, které čárový kód nemají. */
export const START: [string, number][] = [
  ["brambory", 1000], ["cibule", 500], ["cesnek", 60], ["mrkev", 500], ["rajce", 400], ["okurka", 350], ["paprika", 300], ["salat", 200],
  ["banan", 600], ["jablko", 750], ["citron", 160], ["pomeranc", 600], ["rohlik", 215], ["chleb", 500], ["vejce", 550], ["kureci-prsa", 500],
  ["mleko", 1000], ["maslo", 250], ["eidam", 200], ["jogurt", 150], ["sunka", 100], ["testoviny", 500], ["ryze", 500], ["vlocky", 500],
  ["tunak", 130], ["cocka", 500], ["rajcata-konzerva", 400], ["mrazena-zelenina", 400],
];
export const USUAL_PACK = new Map(START);

/** Výrobek, obecná potravina i volný text ve stejném tvaru, se kterým počítá zbytek appky. */
export interface Item {
  ref: Ref;
  name: string;
  brand?: string;
  img?: string;
  /** Kresba `public/food/<icon>.svg`, prázdné u volného textu. */
  icon: string;
  dept: Dept;
  place: Place;
  /** Na 100 g. */
  n: Nutrients;
  /** Hodnoty, které nejsou z obalu. */
  est: Nutrient[];
  food?: Food;
  product?: Product;
  flags: Set<Flag>;
  nova?: number;
  additives?: string[];
  allergens: Allergen[];
  /** g alkoholu na 100 g */
  alcohol: number;
  fruitVeg: number;
  /** g uzenin na 100 g */
  processed: number;
  /** Podíl energie z ultrazpracovaného. */
  upf: number;
  packG?: number;
  unitG?: number;
  shelf?: number;
  open?: number;
}

/** 1 % obj. = 0,789 g alkoholu ve 100 ml. */
export const ETHANOL_DENSITY = 0.789;
/** Uvařené jídlo vydrží v lednici tři dny. */
export const DISH_DAYS = 3;

const CATEGORY_FLAGS: [RegExp, Flag][] = [
  [/^en:(beverages|waters|sodas|fruit-juices|plant-based-milk|milks$)/, "d"],
  [/^en:cheeses$/, "c"],
  [/^en:(vegetable-oils|olive-oils|butters|margarines|animal-fats|nuts|seeds|nut-butters)/, "f"],
  [/^en:(prepared-meats|hams|sausages|salamis|bacons?)$/, "p"],
  [/^en:(alcoholic-beverages|beers|wines)$/, "a"],
  [/^en:energy-drinks$/, "e"],
  [/^en:(beef|pork|veal|lamb)/, "r"],
];

function productFlags(p: Product, food: Food | undefined): Set<Flag> {
  const flags = new Set<Flag>(p.dish ? (p.flags as Flag[]) : food?.flags);
  const categories = p.categories ?? [];
  for (const [pattern, flag] of CATEGORY_FLAGS) if (categories.some((c) => pattern.test(c))) flags.add(flag);
  // Nealko pivo se páruje na pivo, o alkoholu ale rozhoduje jeho vlastní obal.
  if (p.alcohol !== undefined && p.alcohol <= 0.5) flags.delete("a");
  if (/celozrnn/i.test(`${p.name} ${p.ingredients ?? ""}`)) flags.add("w");
  else if (p.ingredients) flags.delete("w");
  return flags;
}

export function resolve(ref: Ref, products: Record<string, Product>): Item | undefined {
  const id = ref.slice(2);
  if (ref.startsWith("t:")) {
    return {
      ref, name: id, icon: "", dept: "Ostatní", place: "spiz",
      n: {}, est: [], flags: new Set(), allergens: [], alcohol: 0, fruitVeg: 0, processed: 0, upf: 0,
    };
  }
  if (ref.startsWith("f:")) {
    const food = foodById(id);
    if (!food) return undefined;
    const flags = new Set(food.flags);
    return {
      ref, name: food.name, icon: food.id, dept: food.dept, place: food.place, n: food.n,
      est: Object.keys(food.n) as Nutrient[], food, flags, nova: food.nova,
      // Jednosložkové potraviny éčka nemají, u zpracovaných složení neznáme.
      additives: food.nova <= 2 ? [] : undefined,
      allergens: food.allergens ?? [], alcohol: food.alcohol ?? 0, fruitVeg: flags.has("v") ? 100 : 0,
      processed: flags.has("p") ? 100 : 0, upf: food.nova === 4 ? 1 : 0,
      unitG: food.unitG, shelf: food.shelf, open: food.open,
    };
  }
  const p = products[id];
  if (!p) return undefined;
  const food = foodById(p.food);
  const label = (p.n ?? {}) as Nutrients;
  const flags = productFlags(p, food);
  return {
    ref, name: p.name, brand: p.brand, img: p.img, icon: p.dish ? "jidlo" : (food?.id ?? "neznamy"),
    dept: food?.dept ?? (flags.has("d") ? "Nápoje" : "Ostatní"), place: p.dish ? "lednice" : (food?.place ?? "spiz"),
    n: { ...food?.n, ...label },
    est: p.dish ? (Object.keys(label) as Nutrient[]) : (Object.keys(food?.n ?? {}) as Nutrient[]).filter((k) => label[k] === undefined),
    food, product: p, flags, nova: p.nova ?? food?.nova, additives: p.additives,
    allergens: p.allergens ?? food?.allergens ?? [],
    alcohol: p.alcohol !== undefined ? p.alcohol * ETHANOL_DENSITY : flags.has("a") ? (food?.alcohol ?? 0) : 0,
    fruitVeg: p.fruitVeg ?? (flags.has("v") ? 100 : 0),
    processed: p.processed ?? (flags.has("p") ? 100 : 0), upf: p.upf ?? ((p.nova ?? food?.nova) === 4 ? 1 : 0),
    packG: p.g, unitG: p.g && p.pieces && p.pieces > 1 ? p.g / p.pieces : food?.unitG,
    shelf: p.dish ? DISH_DAYS : food?.shelf, open: p.dish ? DISH_DAYS : food?.open,
  };
}

export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
}

const INDEX = FOODS.map((food) => ({
  food,
  name: normalize(food.name).split(" "),
  all: normalize(`${food.name} ${food.syn}`),
}));

export function searchFoods(query: string): Food[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return FOODS;
  return INDEX.filter(({ all }) => words.every((w) => ` ${all}`.includes(` ${w}`)))
    .sort((a, b) => Number(b.name[0].startsWith(words[0])) - Number(a.name[0].startsWith(words[0])) || a.food.name.length - b.food.name.length)
    .map(({ food }) => food);
}

/** Slova, která se v názvech výrobků opakují a sama o druhu nic neřeknou. */
const VAGUE = new Set(["bily", "bila", "bile", "cerny", "cervene", "cervena", "zelene", "mekky", "cerstvy", "konzerve", "syr", "konzumni", "horka", "mlecna", "chilli", "kari", "kminem"]);

/** Stejné slovo v jiném tvaru: „šunkový“ a „šunka“, „vločky“ a „vloček“. */
function sameStem(a: string, b: string): boolean {
  const n = Math.max(4, Math.min(a.length, b.length) - 2);
  return a === b || (a.length >= n && b.length >= n && a.slice(0, n) === b.slice(0, n));
}

/** Odhad obecné potraviny podle názvu výrobku. Uživatel ho vždycky potvrzuje. */
export function guessFood(name: string): Food | undefined {
  const words = normalize(name).split(" ").filter((w) => w.length > 2);
  let best: Food | undefined;
  let top = 0;
  for (const { food, name: own, all } of INDEX) {
    let score = 0;
    for (const w of words) {
      const weight = VAGUE.has(w) ? 1 : 4;
      if (own.some((o) => sameStem(o, w))) score += weight + 1;
      else if (all.split(" ").some((o) => sameStem(o, w))) score += weight;
    }
    // Při shodě vyhrává kratší, tedy obecnější název.
    if (score) score -= own.length / 10;
    if (score > top && score > 2) [best, top] = [food, score];
  }
  return best;
}

/** Cena se počítá i u obecné potraviny, když ji domácnost zná jen od konkrétního výrobku. */
export function pricesOf(ref: Ref, prices: Record<string, Price>, products: Record<string, Product>): Price[] {
  const own = Object.values(prices).filter((p) => p.ref === ref);
  if (own.length || !ref.startsWith("f:")) return own;
  const group = foodById(ref.slice(2))?.group;
  return Object.values(prices).filter((p) => {
    const food = p.ref.startsWith("p:") ? products[p.ref.slice(2)]?.food : p.ref.slice(2);
    return food === ref.slice(2) || (group !== undefined && foodById(food)?.group === group);
  });
}
