import { guessFood } from "@/lib/foods";
import { ALLERGENS, type Allergen, type Nutrient, type Nutrients, type Product } from "@/lib/model";

/** Open Food Facts, licence ODbL: uvedení zdroje je v Profilu. */
const API = "https://world.openfoodfacts.org/api/v2/product";
// Když se o `quantity` neřekne, server vedle `nutriments` zamlčí i `product_quantity`. A když chybí číslo, vezme se gramáž z textu.
const FIELDS = [
  "product_name", "product_name_cs", "brands", "quantity", "product_quantity", "nutriments", "additives_tags", "allergens_tags",
  "nova_group", "ingredients_text", "ingredients_text_cs", "categories_tags", "image_front_url",
].join(",");

const NUTRIMENTS: Record<string, Nutrient> = {
  "energy-kcal_100g": "kcal", fat_100g: "fat", "saturated-fat_100g": "satfat", carbohydrates_100g: "carbs",
  sugars_100g: "sugar", fiber_100g: "fiber", proteins_100g: "protein", salt_100g: "salt",
};

const ALLERGEN_TAGS: Record<string, Allergen> = {
  "en:gluten": "gluten", "en:milk": "milk", "en:eggs": "egg", "en:nuts": "nuts", "en:peanuts": "peanuts",
  "en:soybeans": "soy", "en:fish": "fish", "en:crustaceans": "crustaceans", "en:molluscs": "molluscs",
  "en:celery": "celery", "en:mustard": "mustard", "en:sesame-seeds": "sesame",
  "en:sulphur-dioxide-and-sulphites": "sulphites", "en:lupin": "lupin",
};

/** Co je na obalu špatně: hodnoty, které fyzikálně nejdou. */
export function labelProblem(n: Nutrients): string | undefined {
  const { kcal, fat = 0, carbs = 0, protein = 0, sugar = 0, satfat = 0, salt = 0, fiber = 0 } = n;
  if (Object.values(n).some((x) => !Number.isFinite(x) || x < 0)) return "Hodnoty musí být kladná čísla.";
  if (fat + carbs + protein + salt > 101) return "Na 100 g toho vychází víc než 100 g.";
  if (n.carbs !== undefined && sugar > carbs + 0.1) return "Cukrů nemůže být víc než sacharidů.";
  if (n.fat !== undefined && satfat > fat + 0.1) return "Nasycených tuků nemůže být víc než tuků.";
  if (kcal !== undefined && kcal > 905) return "Víc než 900 kcal na 100 g nemá ani olej. Není to v kJ?";
  if (kcal !== undefined && n.fat !== undefined && n.carbs !== undefined && n.protein !== undefined) {
    const expected = 9 * fat + 4 * carbs + 4 * protein + 2 * fiber;
    // Alkohol a sladidla mají energii navíc, proto se hlídá jen příliš nízké číslo a kJ místo kcal.
    if (Math.abs(kcal - expected) > 0.2 * expected + 15 && (kcal < expected || kcal > 3 * expected)) {
      return `Energie nesedí, podle živin by měla být kolem ${Math.round(expected)} kcal.`;
    }
  }
  return undefined;
}

type Json = Record<string, unknown>;
const text = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : undefined);
const number = (x: unknown) => (x !== undefined && x !== null && x !== "" && Number.isFinite(Number(x)) ? Number(x) : undefined);
const list = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);

const UNIT_G: Record<string, number> = { kg: 1000, g: 1, l: 1000, dl: 100, cl: 10, ml: 1 };

/** Text z obalu na gramy nebo mililitry: „500 g“, „0,5 l“, „6 x 330 ml“. */
export function quantityG(quantity: string | undefined): number | undefined {
  const m = quantity?.replace(/,/g, ".").match(/(?:(\d+)\s*[x×*]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|dl|l)\b/i);
  return m ? Number(m[1] ?? 1) * Number(m[2]) * UNIT_G[m[3].toLowerCase()] : undefined;
}

/** Databázi píšou dobrovolníci, takže se z ní bere jen to, co má správný tvar a dává smysl. Když znají jen fotku, je jméno prázdné. */
export function parseProduct(p: Json): Product | undefined {
  const brand = text(p.brands)?.split(",").at(-1)?.trim();
  const image = text(p.image_front_url);
  const img = image?.startsWith("https://images.openfoodfacts.org/") ? image : undefined;
  const name = text(p.product_name_cs) ?? text(p.product_name) ?? brand ?? "";
  if (!name && !img) return undefined;
  const raw = (p.nutriments ?? {}) as Json;
  const label: Nutrients = {};
  for (const [field, key] of Object.entries(NUTRIMENTS)) {
    const value = number(raw[field]);
    if (value !== undefined) label[key] = value;
  }
  const ingredients = text(p.ingredients_text_cs) ?? text(p.ingredients_text);

  const fruitVeg = number(raw["fruits-vegetables-legumes-estimate-from-ingredients_100g"]);
  const nova = number(p.nova_group);
  const alcohol = number(raw.alcohol_100g);
  const g = number(p.product_quantity) ?? quantityG(text(p.quantity));
  const categories = list(p.categories_tags);
  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    brand,
    img,
    g: g && g > 0 && g < 100_000 ? g : undefined,
    n: Object.keys(label).length && !labelProblem(label) ? label : undefined,
    food: categories.includes("en:waters") ? "voda" : guessFood(name)?.id,
    nova: nova && [1, 2, 3, 4].includes(nova) ? nova : undefined,
    // Bez složení nula éček neznamená, že v tom žádná nejsou.
    additives: ingredients ? list(p.additives_tags).map((t) => t.replace(/^en:/, "")) : undefined,
    allergens: ingredients || list(p.allergens_tags).length
      ? list(p.allergens_tags).flatMap((t) => (t in ALLERGEN_TAGS ? [ALLERGEN_TAGS[t]] : [])) : undefined,
    ingredients,
    categories: categories.length ? categories : undefined,
    alcohol: alcohol !== undefined && alcohol >= 0 && alcohol <= 100 ? alcohol : undefined,
    fruitVeg: ingredients && fruitVeg !== undefined ? fruitVeg : undefined,
  };
}

/** Server pustí 15 dotazů za minutu. Kdo skenuje celou lednici, na ten další chvíli počká. */
const TOO_MANY = 429;
const WAIT_MS = 5000;
const TRIES = 4;

/** `null` = kód v databázi není. Bez signálu vyhodí chybu. */
export async function lookup(ean: string, tries = TRIES): Promise<Product | null> {
  const res = await fetch(`${API}/${ean}.json?fields=${FIELDS}`, { signal: AbortSignal.timeout(8000) });
  if (res.status === TOO_MANY && tries > 1) {
    await new Promise((done) => setTimeout(done, WAIT_MS));
    return lookup(ean, tries - 1);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts: ${res.status}`);
  const body = (await res.json()) as { status?: number; product?: Json };
  return body.status === 1 && body.product ? (parseProduct(body.product) ?? null) : null;
}

export const allergenNames = (list: Allergen[]): string => list.map((a) => ALLERGENS[a]).join(", ");
