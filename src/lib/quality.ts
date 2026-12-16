import type { Item } from "@/lib/foods";
import { ALLERGENS, type Health, type Nutrients } from "@/lib/model";

/** Pravidla a tabulky: docs/navrh/10-kvalita-potravin.md a 11-cisla-pro-vypocty.md, kap. 6 a 7. */

const KJ = 4.184;

/** Kolik hranic hodnota překročila. */
const points = (x: number, bounds: number[]) => bounds.filter((b) => x > b).length;
const steps = (from: number, step: number, count: number) => Array.from({ length: count }, (_, i) => +(from + i * step).toFixed(2));

const ENERGY = steps(335, 335, 10);
const SUGAR = [3.4, 6.8, 10, 14, 17, 20, 24, 27, 31, 34, 37, 41, 44, 48, 51];
const SATFAT = steps(1, 1, 10);
const SALT = steps(0.2, 0.2, 20);
const PROTEIN = [2.4, 4.8, 7.2, 9.6, 12, 14, 17];
const FIBER = [3, 4.1, 5.2, 6.3, 7.4];
const FAT_ENERGY = steps(120, 120, 10);
const FAT_RATIO = [10, 16, 22, 28, 34, 40, 46, 52, 58, 64];
const DRINK_ENERGY = [30, 90, 150, 210, 240, 270, 300, 330, 360, 390];
const DRINK_SUGAR = [0.5, 2, 3.5, 5, 6, 7, 8, 9, 10, 11];
const DRINK_PROTEIN = steps(1.2, 0.3, 7);

const fruitPoints = (share: number) => (share > 80 ? 5 : share > 60 ? 2 : share > 40 ? 1 : 0);
const drinkFruitPoints = (share: number) => (share > 80 ? 6 : share > 60 ? 4 : share > 40 ? 2 : 0);

/** Pásma skóre: [nejlepší, nejhorší] Nutri-Score → [horní, dolní] konec Výživy. */
type Band = [number, number, number, number];
const FOOD_BANDS: Band[] = [[-15, 0, 100, 80], [1, 2, 79, 60], [3, 10, 59, 40], [11, 18, 39, 20], [19, 40, 19, 0]];
const FAT_BANDS: Band[] = [[-15, -6, 100, 80], [-5, 2, 79, 60], ...FOOD_BANDS.slice(2)];
/** Áčko má mezi nápoji jen voda. Okraje prvního a posledního pásma jsou zvolené, norma je neurčuje. */
const DRINK_BANDS: Band[] = [[-5, 2, 79, 60], [3, 6, 59, 40], [7, 9, 39, 20], [10, 30, 19, 0]];

function toScale(score: number, bands: Band[]): number {
  const s = Math.min(Math.max(score, bands[0][0]), bands[bands.length - 1][1]);
  const [best, worst, high, low] = bands.find((b) => s <= b[1]) as Band;
  return high - ((s - best) / (worst - best)) * (high - low);
}

const SWEETENERS = /^e(95[0-79]|96[0-29]|420|421|953|965|966|967|968)/;

function nutritionScore(item: Item): { score: number; complete: boolean } | undefined {
  const { kcal, sugar, satfat, salt, protein = 0, fiber = 0, fat = 0, carbs } = item.n;
  if (kcal === undefined) return undefined;
  const complete = [sugar ?? (carbs === 0 ? 0 : undefined), satfat, salt].every((x) => x !== undefined);
  const kj = kcal * KJ;
  const salty = points(salt ?? 0, SALT);

  if (item.flags.has("d")) {
    const sweetened = item.additives?.some((e) => SWEETENERS.test(e));
    // Nápoj bez energie je voda, čaj nebo káva. „Bez energie“ znamená v EU nejvýš 4 kcal na 100 ml.
    if (kcal <= 4 && (sugar ?? 0) <= 0.5 && !sweetened) return { score: 100, complete: true };
    const bad = points(kj, DRINK_ENERGY) + points(sugar ?? 0, DRINK_SUGAR) + points(satfat ?? 0, SATFAT) + salty + (sweetened ? 4 : 0);
    const good = points(protein, DRINK_PROTEIN) + points(fiber, FIBER) + drinkFruitPoints(item.fruitVeg);
    return { score: toScale(bad - good, DRINK_BANDS), complete };
  }

  const plants = points(fiber, FIBER) + fruitPoints(item.fruitVeg);
  const proteins = Math.min(points(protein, PROTEIN), item.flags.has("r") ? 2 : 7);
  if (item.flags.has("f")) {
    const ratio = fat ? ((satfat ?? 0) / fat) * 100 : 0;
    const bad = points((satfat ?? 0) * 37, FAT_ENERGY) + points(sugar ?? 0, SUGAR) + FAT_RATIO.filter((b) => ratio >= b).length + salty;
    return { score: toScale(bad - plants - (bad >= 7 ? 0 : proteins), FAT_BANDS), complete };
  }
  const bad = points(kj, ENERGY) + points(sugar ?? 0, SUGAR) + points(satfat ?? 0, SATFAT) + salty;
  const countProtein = bad < 11 || item.flags.has("c");
  return { score: toScale(bad - plants - (countProtein ? proteins : 0), FOOD_BANDS), complete };
}

// --- přídatné látky ------------------------------------------------------------------

const EFSA_ADDITIVES = "https://www.efsa.europa.eu/en/topics/topic/food-additive-re-evaluations";
const EU_ADDITIVES = "https://eur-lex.europa.eu/eli/reg/2008/1333/oj";

interface Additive {
  codes: RegExp;
  name: string;
  minus: 0 | 10 | 30;
}

/** Odečet mají jen látky, ke kterým je konkrétní posudek nebo povinné varování. Ostatní povolená éčka mají 0. */
const ADDITIVES: Additive[] = [
  { codes: /^e(249|250)/, name: "dusitany", minus: 30 },
  { codes: /^e(251|252)/, name: "dusičnany", minus: 30 },
  { codes: /^e171/, name: "oxid titaničitý", minus: 30 },
  { codes: /^e(102|104|110|122|124|129)/, name: "barvivo s povinným varováním", minus: 10 },
  { codes: /^e951/, name: "aspartam", minus: 10 },
  { codes: /^e(338|339|340|341|343|450|451|452)/, name: "fosfáty", minus: 10 },
  { codes: /^e22[0-8]/, name: "siřičitany", minus: 10 },
  { codes: /^e(950|952|954|955|960|961|962|969)/, name: "sladidlo", minus: 0 },
  { codes: /^e30[0-4]/, name: "vitamín C", minus: 0 },
  { codes: /^e30[6-9]/, name: "vitamín E", minus: 0 },
  { codes: /^e160a/, name: "karoteny", minus: 0 },
  { codes: /^e162/, name: "barvivo z červené řepy", minus: 0 },
  { codes: /^e322/, name: "lecitin", minus: 0 },
  { codes: /^e33[013]/, name: "kyselina citronová", minus: 0 },
  { codes: /^e440/, name: "pektin", minus: 0 },
  { codes: /^e41[0-5]/, name: "rostlinná guma na zahuštění", minus: 0 },
  { codes: /^e407/, name: "karagenan", minus: 0 },
  { codes: /^e471/, name: "emulgátor z tuků", minus: 0 },
  { codes: /^e500/, name: "jedlá soda", minus: 0 },
  { codes: /^e621/, name: "glutamát", minus: 0 },
  { codes: /^e20[0-3]/, name: "konzervant sorban", minus: 0 },
  { codes: /^e21[0-3]/, name: "konzervant benzoan", minus: 0 },
  { codes: /^e150/, name: "karamel", minus: 0 },
  { codes: /^e14/, name: "upravený škrob", minus: 0 },
];

export interface AdditiveInfo {
  code: string;
  name: string;
  minus: number;
}

export const additiveInfo = (code: string): AdditiveInfo => {
  const known = ADDITIVES.find((a) => a.codes.test(code));
  return { code: code.toUpperCase(), name: known?.name ?? "povolená přídatná látka", minus: known?.minus ?? 0 };
};

/** Jedna skupina se odečte jednou: E450 a E451 vedle sebe nejsou dvojnásobné riziko. */
function additiveScore(codes: string[]): number {
  const groups = new Map(codes.map(additiveInfo).map((a) => [a.name, a.minus]));
  return Math.max(0, 100 - [...groups.values()].reduce((s, m) => s + m, 0));
}

const hasAdditive = (item: Item, name: string) => Boolean(item.additives?.some((e) => additiveInfo(e).name === name));

// --- důvody --------------------------------------------------------------------------

export type Evidence = "silné" | "střední" | "slabé";

interface Rule {
  key: string;
  good?: true;
  when: (item: Item) => boolean;
  title: string;
  effect: string;
  /** Číslo v kontextu pro `g` gramů. */
  context?: (item: Item, g: number) => string;
  evidence: Evidence;
  source: [string, string];
}

const WHO_DIET = "https://www.who.int/news-room/fact-sheets/detail/healthy-diet";
const EU_CLAIMS: [string, string] = ["EU, nařízení 1924/2006", "https://eur-lex.europa.eu/eli/reg/2006/1924/oj"];
const EFSA_VALUES: [string, string] = ["EFSA, referenční hodnoty", "https://www.efsa.europa.eu/en/topics/topic/dietary-reference-values"];

const has = (f: Parameters<Item["flags"]["has"]>[0]) => (i: Item) => i.flags.has(f);
const drink = has("d");
const value = (i: Item, k: keyof Nutrients) => i.n[k] ?? 0;
const known = (i: Item, k: keyof Nutrients) => i.n[k] !== undefined;
const proteinShare = (i: Item) => (value(i, "kcal") ? (value(i, "protein") * 4) / value(i, "kcal") : 0);
const isAlcoholic = (i: Item) => i.alcohol > 0.4;
const num = (x: number) => String(x < 10 ? Math.round(x * 10) / 10 : Math.round(x)).replace(".", ",");
const ofLimit = (what: string, k: keyof Nutrients, limit: number, label: string) => (i: Item, g: number) => {
  const x = (value(i, k) * g) / 100;
  return `${num(x)} g ${what} = ${Math.round((x / limit) * 100)} % ${label}.`;
};
export const trans = (i: Item) => /částečně (ztužen|hydrogenovan)|partially hydrogenated/i.test(i.product?.ingredients ?? "");

/** Pořadí je váha: nejdřív to nejhorší, pak drobnosti, nakonec dobré věci. */
const RULES: Rule[] = [
  {
    key: "alcohol", when: isAlcoholic, title: "Obsahuje alkohol",
    effect: "Alkohol je pro tělo toxický a zvyšuje riziko několika druhů rakoviny. Bezpečné množství podle WHO neexistuje.",
    context: (i, g) => `${num((i.alcohol * g) / 100)} g alkoholu = ${num((i.alcohol * g) / 1000)} standardní dávky po 10 g.`,
    evidence: "silné",
    source: ["WHO, 2023", "https://www.who.int/europe/news/item/04-01-2023-no-level-of-alcohol-consumption-is-safe-for-our-health"],
  },
  {
    key: "processed_meat", when: has("p"), title: "Zpracované maso",
    effect: "Uzeniny při pravidelném jedení zvyšují riziko rakoviny tlustého střeva. WHO je řadí mezi prokázané karcinogeny. Znamená to jistotu důkazů, ne stejnou nebezpečnost jako u cigaret.",
    evidence: "silné",
    source: ["WHO a IARC", "https://www.who.int/news-room/questions-and-answers/item/cancer-carcinogenicity-of-the-consumption-of-red-meat-and-processed-meat"],
  },
  {
    key: "trans_fat", when: trans, title: "Částečně ztužený tuk",
    effect: "Může obsahovat průmyslové trans tuky, které zvyšují riziko infarktu a tělu nepřinášejí nic dobrého.",
    evidence: "silné",
    source: ["WHO, trans tuky", "https://www.who.int/news-room/fact-sheets/detail/trans-fat"],
  },
  {
    key: "energy_drink", when: has("e"), title: "Energetický nápoj",
    effect: "Kofein zhoršuje usínání a ve větší dávce zrychluje srdce. Dospělým EFSA uvádí jako bezpečné do 200 mg najednou a 400 mg za den, dětem výrazně míň.",
    evidence: "silné",
    source: ["EFSA, kofein", "https://www.efsa.europa.eu/en/topics/topic/caffeine"],
  },
  {
    key: "salt_high", when: (i) => value(i, "salt") > 1.4, title: "Hodně soli",
    effect: "Moc soli zvedá krevní tlak a s ním riziko infarktu a mrtvice.",
    context: ofLimit("soli", "salt", 5, "denního limitu 5 g"), evidence: "silné",
    source: ["WHO, sodík", "https://www.who.int/news-room/fact-sheets/detail/sodium-reduction"],
  },
  {
    key: "sugar_drink", when: (i) => drink(i) && value(i, "sugar") > 5 && !i.allergens.includes("milk"), title: "Sladký nápoj",
    effect: "Cukr z pití, i z džusu, nezasytí, takže se snadno vypije víc energie, než je potřeba. Častější sladké nápoje zvyšují riziko nadváhy a zubního kazu.",
    context: ofLimit("cukru", "sugar", 90, "denní referenční hodnoty 90 g"), evidence: "silné",
    source: ["WHO, cukry", "https://www.who.int/publications/i/item/9789241549028"],
  },
  {
    key: "sugar_high", when: (i) => !drink(i) && value(i, "sugar") > 20 && i.fruitVeg <= 80, title: "Hodně cukru",
    effect: "Hodně přidaného cukru podporuje zubní kaz a nadváhu.",
    context: ofLimit("cukru", "sugar", 90, "denní referenční hodnoty 90 g"), evidence: "silné",
    source: ["WHO, cukry", "https://www.who.int/publications/i/item/9789241549028"],
  },
  {
    key: "satfat_high", when: (i) => value(i, "satfat") > 5 && !i.flags.has("f"), title: "Hodně nasycených tuků",
    effect: "Nasycené tuky zvedají LDL cholesterol a tím riziko nemocí srdce.",
    context: ofLimit("nasycených tuků", "satfat", 22, "denního limitu 22 g (při 2000 kcal)"), evidence: "silné",
    source: ["WHO, tuky 2023", "https://www.who.int/publications/i/item/9789240073630"],
  },
  {
    key: "satfat_fat", when: (i) => i.flags.has("f") && value(i, "fat") > 0 && value(i, "satfat") / value(i, "fat") >= 0.4, title: "Tuk s vysokým podílem nasycených",
    effect: "Nasycené tuky zvedají LDL cholesterol. V malém množství je to běžná součást vaření.",
    evidence: "silné",
    source: ["WHO, tuky 2023", "https://www.who.int/publications/i/item/9789240073630"],
  },
  {
    key: "nova4", when: (i) => i.nova === 4, title: "Ultrazpracované",
    effect: "Lidé, kteří jedí hodně ultrazpracovaného jídla, mívají častěji nemoci srdce, cukrovku 2. typu a úzkosti. Jestli je přímo příčinou, se zatím zkoumá.",
    evidence: "střední",
    source: ["BMJ 2024, přehled studií", "https://www.bmj.com/content/384/bmj-2023-077310"],
  },
  {
    key: "red_meat", when: (i) => i.flags.has("r") && !i.flags.has("p"), title: "Červené maso",
    effect: "Je dobrý zdroj bílkovin, železa a B12. Když ho je v týdnu hodně, pravděpodobně zvyšuje riziko rakoviny tlustého střeva.",
    evidence: "střední",
    source: ["WHO a IARC", "https://www.who.int/news-room/questions-and-answers/item/cancer-carcinogenicity-of-the-consumption-of-red-meat-and-processed-meat"],
  },
  {
    key: "nitrites", when: (i) => hasAdditive(i, "dusitany") || hasAdditive(i, "dusičnany"), title: "Dusitany nebo dusičnany",
    effect: "Chrání maso před nebezpečnými bakteriemi. V těle z nich ale můžou vznikat nitrosaminy, které EFSA považuje za zdravotní riziko.",
    evidence: "střední",
    source: ["EFSA, nitrosaminy", "https://www.efsa.europa.eu/en/news/nitrosamines-food-raise-health-concern"],
  },
  {
    key: "e171", when: (i) => hasAdditive(i, "oxid titaničitý"), title: "Oxid titaničitý E171",
    effect: "EFSA ho od roku 2021 nepovažuje za bezpečný, protože nejde vyloučit poškození DNA. V EU je v jídle zakázaný.",
    evidence: "střední",
    source: ["EFSA, 2021", "https://www.efsa.europa.eu/en/news/titanium-dioxide-e171-no-longer-considered-safe-when-used-food-additive"],
  },
  {
    key: "colours", when: (i) => hasAdditive(i, "barvivo s povinným varováním"), title: "Barvivo s povinným varováním",
    effect: "Na obalu musí být věta, že může nepříznivě ovlivňovat činnost a pozornost dětí.",
    evidence: "slabé", source: ["EU, nařízení 1333/2008", EU_ADDITIVES],
  },
  {
    key: "phosphates", when: (i) => hasAdditive(i, "fosfáty"), title: "Přidané fosfáty",
    effect: "Kdo jí hodně potravin s fosfáty, může překročit bezpečný příjem. Pozor hlavně při nemocných ledvinách.",
    evidence: "střední", source: ["EFSA, 2019", "https://www.efsa.europa.eu/en/press/news/190612"],
  },
  {
    key: "sulphites", when: (i) => hasAdditive(i, "siřičitany") || i.allergens.includes("sulphites"), title: "Siřičitany",
    effect: "Citlivým lidem, hlavně astmatikům, můžou způsobit dýchací potíže. Proto patří mezi 14 povinně značených alergenů.",
    evidence: "střední", source: ["EFSA, přídatné látky", EFSA_ADDITIVES],
  },
  {
    key: "aspartame", when: (i) => hasAdditive(i, "aspartam"), title: "Aspartam",
    effect: "IARC ho v roce 2023 označila za možný karcinogen, důkazy jsou ale zatím slabé. Bezpečný denní příjem zůstal 40 mg na kilo váhy.",
    evidence: "slabé",
    source: ["WHO, 2023", "https://www.who.int/news/item/14-07-2023-aspartame-hazard-and-risk-assessment-results-released"],
  },
  {
    key: "sweeteners", when: (i) => Boolean(i.additives?.some((e) => SWEETENERS.test(e))) && !hasAdditive(i, "aspartam"), title: "Sladidla místo cukru",
    effect: "Ušetří cukr. WHO je ale nedoporučuje jako způsob, jak hlídat váhu, protože dlouhodobý přínos se neprokázal.",
    evidence: "slabé", source: ["WHO, sladidla 2023", "https://www.who.int/publications/i/item/9789240073616"],
  },
  {
    key: "fruit_veg", good: true, when: (i) => i.fruitVeg > 80 && !i.flags.has("f") && !drink(i), title: "Ovoce, zelenina nebo luštěniny",
    effect: "Aspoň 400 g ovoce a zeleniny denně snižuje riziko srdečních nemocí a některých druhů rakoviny.",
    evidence: "silné", source: ["WHO, zdravá strava", WHO_DIET],
  },
  {
    key: "wholegrain", good: true, when: has("w"), title: "Celozrnné",
    effect: "Celé zrno má víc vlákniny a minerálů než bílá mouka a patří k základu zdravé stravy.",
    evidence: "silné", source: ["WHO, zdravá strava", WHO_DIET],
  },
  {
    key: "fiber_high", good: true, when: (i) => value(i, "fiber") >= 6, title: "Hodně vlákniny",
    effect: "Vláknina pomáhá trávení a delší dobu zasytí.",
    context: ofLimit("vlákniny", "fiber", 25, "doporučených 25 g"), evidence: "silné", source: EFSA_VALUES,
  },
  {
    key: "fiber", good: true, when: (i) => value(i, "fiber") >= 3 && value(i, "fiber") < 6, title: "Zdroj vlákniny",
    effect: "Vláknina pomáhá trávení a delší dobu zasytí.",
    context: ofLimit("vlákniny", "fiber", 25, "doporučených 25 g"), evidence: "silné", source: EFSA_VALUES,
  },
  {
    key: "protein_high", good: true, when: (i) => proteinShare(i) >= 0.2 && value(i, "protein") >= 3, title: "Hodně bílkovin",
    effect: "Bílkoviny tělo potřebuje na stavbu a udržení svalů.", evidence: "silné", source: EU_CLAIMS,
  },
  {
    key: "protein", good: true, when: (i) => proteinShare(i) >= 0.12 && proteinShare(i) < 0.2 && value(i, "protein") >= 3, title: "Zdroj bílkovin",
    effect: "Bílkoviny tělo potřebuje na stavbu a udržení svalů.", evidence: "silné", source: EU_CLAIMS,
  },
  {
    key: "good_fat", good: true, when: (i) => i.flags.has("f") && value(i, "fat") > 30 && value(i, "satfat") / value(i, "fat") < 0.2, title: "Převážně nenasycené tuky",
    effect: "Když nahradí nasycené tuky, snižují LDL cholesterol.",
    evidence: "silné", source: ["WHO, tuky 2023", "https://www.who.int/publications/i/item/9789240073630"],
  },
  {
    key: "water", good: true, when: (i) => drink(i) && value(i, "kcal") <= 4 && value(i, "sugar") <= 0.5 && !i.additives?.some((e) => SWEETENERS.test(e)), title: "Pití bez energie",
    effect: "Doplní vodu a nepřidá žádný cukr.", evidence: "silné", source: EFSA_VALUES,
  },
  {
    key: "sugar_low", good: true, when: (i) => known(i, "sugar") && value(i, "sugar") <= (drink(i) ? 2.5 : 5) && value(i, "carbs") > 5, title: "Málo cukru",
    effect: "Míň cukru znamená menší riziko zubního kazu a nadváhy.", evidence: "silné", source: EU_CLAIMS,
  },
  {
    key: "salt_low", good: true, when: (i) => !drink(i) && known(i, "salt") && value(i, "salt") <= 0.3, title: "Málo soli",
    effect: "Míň soli pomáhá držet krevní tlak v normě.", evidence: "silné", source: EU_CLAIMS,
  },
  {
    key: "satfat_low", good: true, when: (i) => !drink(i) && known(i, "satfat") && value(i, "satfat") <= 1.5 && value(i, "fat") > 3, title: "Málo nasycených tuků",
    effect: "Šetří srdce a cévy.", evidence: "silné", source: EU_CLAIMS,
  },
  {
    key: "nova1", good: true, when: (i) => i.nova === 1 && !drink(i), title: "Nezpracovaná potravina",
    effect: "Nic přidaného, jen samotná surovina.",
    evidence: "střední", source: ["BMJ 2024, přehled studií", "https://www.bmj.com/content/384/bmj-2023-077310"],
  },
];

export const SOURCES: string[] = [...new Set(RULES.map((r) => r.source[1]))];

// --- výsledek -------------------------------------------------------------------------

/** Strop je uzavřený seznam: dobré živiny ho nesmí přebít. */
const CAPS: [(i: Item) => boolean, number][] = [[isAlcoholic, 15], [trans, 30], [has("e"), 30], [has("p"), 40]];
const NOVA_SCORE: Record<number, number> = { 1: 100, 2: 75, 3: 50, 4: 15 };

export interface Reason {
  key: string;
  good: boolean;
  title: string;
  effect: string;
  context?: string;
  evidence: Evidence;
  source: [string, string];
}

export interface Quality {
  score: number;
  word: string;
  /** 0 nejhorší, 4 nejlepší. */
  grade: 0 | 1 | 2 | 3 | 4;
  nutrition?: number;
  processing?: number;
  additives?: number;
  incomplete: boolean;
  reasons: Reason[];
}

const WORDS = ["Špatné", "Slabé", "Průměrné", "Dobré", "Výborné"];

/** Stejné pro všechny. Osobní je jen `forYou`. Bez výživy se nehodnotí. */
export function quality(item: Item, portion = 100): Quality | undefined {
  const nutrition = nutritionScore(item);
  if (!nutrition) return undefined;
  const processing = item.nova === undefined ? undefined : NOVA_SCORE[item.nova];
  return finish(item, portion, nutrition, processing, item.additives && additiveScore(item.additives));
}

function finish(
  item: Item, portion: number, nutrition: { score: number; complete: boolean }, processing?: number, additives?: number,
): Quality {
  const parts: [number | undefined, number][] = [[nutrition.score, 0.6], [processing, 0.2], [additives, 0.2]];
  const used = parts.filter((p): p is [number, number] => p[0] !== undefined);
  const weighted = used.reduce((s, [x, w]) => s + x * w, 0) / used.reduce((s, [, w]) => s + w, 0);
  const score = Math.round(Math.min(weighted, ...CAPS.filter(([when]) => when(item)).map(([, cap]) => cap)));
  const grade = Math.min(4, Math.floor(score / 20)) as Quality["grade"];
  return {
    score, grade, word: WORDS[grade],
    nutrition: Math.round(nutrition.score), processing, additives,
    incomplete: !nutrition.complete || used.length < 3,
    reasons: RULES.filter((r) => r.when(item)).map((r) => ({
      key: r.key, good: Boolean(r.good), title: r.title, effect: r.effect, context: r.context?.(item, portion),
      evidence: r.evidence, source: r.source,
    })),
  };
}

/** Recept: Výživa z celé směsi, Zpracování podle podílu surovin NOVA 4, stropy podle toho, co je uvnitř. */
export function mixQuality(mix: Item, parts: { item: Item; g: number }[]): Quality | undefined {
  const nutrition = nutritionScore(mix);
  if (!nutrition) return undefined;
  const total = parts.reduce((s, p) => s + p.g, 0);
  const ultra = parts.filter((p) => p.item.nova === 4).reduce((s, p) => s + p.g, 0) / (total || 1);
  return { ...finish(mix, 100, nutrition, 100 * (1 - ultra) + NOVA_SCORE[4] * ultra), incomplete: false };
}

/** Varování podle profilu. Alergeny jsou první a červené. */
export function forYou(item: Item, h: Health | undefined, portion: number): { text: string; danger: boolean }[] {
  if (!h) return [];
  const out: { text: string; danger: boolean }[] = [];
  const warn = (text: string, danger = false) => out.push({ text, danger });
  const is = (s: NonNullable<Health["states"]>[number]) => h.states?.includes(s);
  for (const a of h.allergens ?? []) if (item.allergens.includes(a)) warn(`Obsahuje ${ALLERGENS[a]}, máš na to zadanou alergii nebo nesnášenlivost.`, true);
  if (h.allergens?.length && item.product && !item.product.dish && item.product.allergens === undefined) {
    warn("Alergeny tohohle výrobku neznáme. Zkontroluj obal.", true);
  }
  if (is("laktoza") && item.allergens.includes("milk")) warn("Obsahuje mléko, pozor na laktózu.", true);
  if ((is("tehotna") || is("kojici")) && isAlcoholic(item)) warn("Alkohol teď v žádném množství.", true);
  if (is("tehotna") && item.flags.has("e")) warn("V těhotenství nejvýš 200 mg kofeinu za den.", true);
  if ((is("vegan") || is("vegetarian")) && (item.flags.has("m") || item.allergens.includes("fish"))) warn("Obsahuje maso nebo ryby.");
  else if (is("vegan") && (item.allergens.some((a) => a === "milk" || a === "egg") || item.flags.has("h"))) warn("Není veganské.");
  const salt = (value(item, "salt") * portion) / 100;
  if (((h.systolic ?? 0) >= 120 || (h.diastolic ?? 0) >= 70) && salt >= 1) {
    warn(`Hlídáš si tlak: tohle má ${Math.round((salt / 5) * 100)} % denního limitu soli.`);
  }
  const sugar = (value(item, "sugar") * portion) / 100;
  if (is("cukrovka") && sugar >= 10) warn(`Cukrovka: ${num(sugar)} g cukru.`);
  return out;
}
