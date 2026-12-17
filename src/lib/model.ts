/** Tvary všech záznamů. Množství je všude v gramech, 1 ml se bere jako 1 g. */

export const NUTRIENTS = [
  "kcal", "protein", "carbs", "fat", "fiber", "water", "salt", "sugar", "satfat",
  "vitA", "vitC", "vitD", "b12", "folate", "iron", "calcium", "magnesium", "potassium", "zinc",
] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type Nutrients = Partial<Record<Nutrient, number>>;

export type Place = "lednice" | "mrazak" | "spiz";
export const PLACES: Record<Place, string> = { lednice: "Lednice", mrazak: "Mrazák", spiz: "Spíž" };

export const DEPTS = [
  "Pečivo", "Mléčné", "Maso a uzeniny", "Ovoce a zelenina", "Trvanlivé", "Mražené", "Nápoje", "Ostatní",
] as const;
export type Dept = (typeof DEPTS)[number];

export const SHOPS = [
  "Albert", "Billa", "Lidl", "Kaufland", "Penny", "Tesco", "Globus", "COOP", "Žabka", "Rohlík", "Košík", "Jiný",
] as const;
export type Shop = (typeof SHOPS)[number];

export const ALLERGENS = {
  gluten: "lepek", milk: "mléko", egg: "vejce", nuts: "ořechy", peanuts: "arašídy", soy: "sója", fish: "ryby",
  crustaceans: "korýši", molluscs: "měkkýši", celery: "celer", mustard: "hořčice", sesame: "sezam",
  sulphites: "siřičitany", lupin: "vlčí bob",
} as const;
export type Allergen = keyof typeof ALLERGENS;

/** Co zásoba, cena nebo položka seznamu je: `p:<klíč výrobku>`, `f:<id potraviny>`, `t:<volný text>`. */
export type Ref = `p:${string}` | `f:${string}` | `t:${string}`;

/** Výrobek z regálu, nebo uvařené jídlo (`dish`). Klíč je EAN, u věcí bez kódu uuid. */
export interface Product {
  name: string;
  brand?: string;
  img?: string;
  /** Gramy v balení a počet kusů v něm. */
  g?: number;
  pieces?: number;
  /** Z obalu, na 100 g. */
  n?: Nutrients;
  /** Obecná potravina: dopočet živin, recepty a ikona. */
  food?: string;
  nova?: number;
  /** `undefined` = složení neznáme. */
  additives?: string[];
  allergens?: Allergen[];
  ingredients?: string;
  categories?: string[];
  /** % obj. */
  alcohol?: number;
  fruitVeg?: number;
  dish?: true;
  /** Jen u uvařeného jídla: co po surovinách zůstává. Uzeniny v g na 100 g, podíl energie z NOVA 4. */
  flags?: string[];
  processed?: number;
  upf?: number;
  /** Uložený jen kód bez signálu, údaje se dohledají. */
  pending?: true;
}

/** Kolik zbývá, se neukládá: `g` je původní množství a zbytek dopočítají pohyby. */
export interface Stock {
  product?: string;
  food?: string;
  g: number;
  place: Place;
  /** `null` = společné. */
  owner: string | null;
  by: string;
  at: string;
  expires?: string;
  paid?: number;
}

/** Ostatní vidí jen „ubráno“, ne jestli to někdo snědl. */
export interface Move {
  stock: string;
  type: "take" | "waste" | "fix";
  g: number;
  by: string;
  at: string;
}

/** Každý má u stejné věci vlastní řádek, takže se přání dvou lidí offline nepřepíšou. */
export interface ShopItem {
  ref: Ref;
  by: string;
  qty: number;
  g?: number;
  note?: string;
  mine?: boolean;
  at: string;
  bought?: string;
}

export interface Price {
  ref: Ref;
  shop: Shop;
  czk: number;
  /** Ke kolika gramům cena patří. Balení se u stejného kódu zmenšují. */
  g: number;
  at: string;
  /** Naposledy potvrzená beze změny. */
  seen?: string;
  sale?: true;
  until?: string;
  by: string;
}

export const EQUIPMENT = {
  konvice: "Varná konvice", mikrovlnka: "Mikrovlnka", plotynka: "Plotýnka", trouba: "Trouba", mixer: "Mixér",
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const MEALS = { snidane: "Snídaně", hlavni: "Hlavní jídlo", svacina: "Svačina" } as const;
export type MealType = keyof typeof MEALS;

export interface Recipe {
  name: string;
  servings: number;
  minutes: number;
  type: MealType;
  equipment: Equipment[];
  ingredients: { food: string; g: number; optional?: true }[];
  steps: string[];
}

export interface News {
  text: string;
  by: string;
  at: string;
}

export interface House {
  /** Čí jsou nové zásoby. */
  own: "shared" | "mine";
  staples: string[];
  equipment: Equipment[];
  pinned: Ref[];
  /** U čeho se už neptat „přidat na seznam?“. */
  never: Ref[];
  checked?: string;
}

export interface Eat {
  at: string;
  name: string;
  icon: string;
  ref?: Ref;
  g: number;
  /** Kopie živin v okamžiku zápisu: pozdější oprava výrobku historii nemění. */
  n: Nutrients;
  /** Které hodnoty nejsou z obalu. */
  est?: Nutrient[];
  alcohol?: number;
  processedMeat?: number;
  /** kcal z ultrazpracovaného jídla. */
  upf?: number;
}

export interface Supplement {
  name: string;
  n: Nutrients;
  from: string;
  to?: string;
}

/** Klíč je den `RRRR-MM-DD`. */
export interface Day {
  complete?: boolean;
  skipped?: string[];
}

export interface Meal {
  name: string;
  parts: { ref: Ref; g: number }[];
}

export type Goal = "udrzet" | "hubnout" | "nabrat" | "svaly" | "zdrave";
export type State = "tehotna" | "kojici" | "vegan" | "vegetarian" | "sport" | "cukrovka" | "laktoza";

export interface Health {
  consent: string;
  birthYear?: number;
  sex?: "m" | "f";
  height?: number;
  weight?: number;
  activity?: 1.4 | 1.6 | 1.8 | 2;
  goal?: Goal;
  /** kg za týden při hubnutí. */
  pace?: 0.25 | 0.5;
  systolic?: number;
  diastolic?: number;
  states?: State[];
  allergens?: Allergen[];
}

export interface Settings {
  hideKcal?: boolean;
  hideQuality?: boolean;
  shop?: Shop;
  /** Co člověk u výrobku po skenu zvolil naposledy. */
  lastAction?: Record<string, "fridge" | "eat" | "part">;
  onboarded?: boolean;
}

export interface Kinds {
  product: Product;
  stock: Stock;
  move: Move;
  shop: ShopItem;
  price: Price;
  recipe: Recipe;
  news: News;
  house: House;
  eat: Eat;
  supplement: Supplement;
  day: Day;
  meal: Meal;
  health: Health;
  settings: Settings;
}
export type Kind = keyof Kinds;

/** Osobní druhy hlídá i podmínka genz_private_kinds v databázi. */
export const SCOPES: Record<Kind, "user" | "household"> = {
  product: "household", stock: "household", move: "household", shop: "household", price: "household",
  recipe: "household", news: "household", house: "household",
  eat: "user", supplement: "user", day: "user", meal: "user", health: "user", settings: "user",
};

export const DEFAULT_HOUSE: House = {
  own: "shared",
  staples: ["sul", "pepr", "olej", "cukr", "mouka"],
  equipment: Object.keys(EQUIPMENT) as Equipment[],
  pinned: [],
  never: [],
};

export interface Change<K extends Kind = Kind> {
  kind: K;
  key: string;
  data: Kinds[K] | null;
}

export function change<K extends Kind>(kind: K, key: string, data: Kinds[K] | null): Change {
  return { kind, key, data };
}

export const newKey = (): string => crypto.randomUUID();
export const productRef = (key: string): Ref => `p:${key}`;
export const foodRef = (id: string): Ref => `f:${id}`;
export const refOf = (x: { product?: string; food?: string }): Ref => (x.product ? productRef(x.product) : foodRef(x.food ?? ""));
