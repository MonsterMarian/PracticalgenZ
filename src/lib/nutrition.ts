import { addDays, DAY, dayOf, mondayOf, startOf } from "@/lib/days";
import type { Item } from "@/lib/foods";
import type { Pack } from "@/lib/fridge";
import type { Day, Eat, Goal, Health, Nutrient, Nutrients, Supplement } from "@/lib/model";

/** Čísla a jejich zdroje: docs/navrh/11-cisla-pro-vypocty.md */

export type StockNutrient =
  | "water" | "protein" | "fiber" | "potassium" | "calcium" | "vitA" | "vitD" | "magnesium" | "vitC" | "folate" | "iron" | "b12" | "zinc";

interface StockInfo {
  name: string;
  unit: string;
  /** Jak dlouho tělo živinu drží, ve dnech. */
  tau: number;
  /** Nad tenhle násobek doporučené zásoby se přebytek nepočítá. */
  cap: number;
  /** Horní bezpečná mez za den. */
  upper?: number;
  /** Mez platí jen pro doplňky, ne pro jídlo. */
  upperSupplementsOnly?: true;
  group: "zaklad" | "vitaminy" | "mineraly";
  note?: string;
}

const LONG = "Tělo má zásobu na měsíce až roky. Bar ukazuje, jak ji doplňuješ.";

export const STOCKS: Record<StockNutrient, StockInfo> = {
  protein: { name: "Bílkoviny", unit: "g", tau: 1, cap: 2, group: "zaklad" },
  fiber: { name: "Vláknina", unit: "g", tau: 1, cap: 2, group: "zaklad" },
  water: { name: "Voda", unit: "ml", tau: 0.5, cap: 1.5, group: "zaklad" },
  vitA: { name: "Vitamín A", unit: "µg", tau: 60, cap: 2, upper: 3000, upperSupplementsOnly: true, group: "vitaminy", note: LONG },
  vitC: { name: "Vitamín C", unit: "mg", tau: 34, cap: 1.3, group: "vitaminy" },
  vitD: { name: "Vitamín D", unit: "µg", tau: 21, cap: 2.5, upper: 100, group: "vitaminy", note: "Jen z jídla a doplňků, slunce nepočítám." },
  b12: { name: "Vitamín B12", unit: "µg", tau: 60, cap: 4, group: "vitaminy", note: LONG },
  folate: { name: "Folát", unit: "µg", tau: 60, cap: 2, upper: 1000, upperSupplementsOnly: true, group: "vitaminy", note: LONG },
  iron: { name: "Železo", unit: "mg", tau: 60, cap: 3, upper: 40, group: "mineraly", note: LONG },
  calcium: { name: "Vápník", unit: "mg", tau: 7, cap: 1.5, upper: 2500, group: "mineraly" },
  magnesium: { name: "Hořčík", unit: "mg", tau: 30, cap: 1.5, upper: 250, upperSupplementsOnly: true, group: "mineraly" },
  potassium: { name: "Draslík", unit: "mg", tau: 2, cap: 1.5, group: "mineraly" },
  zinc: { name: "Zinek", unit: "mg", tau: 7, cap: 1.5, upper: 25, group: "mineraly" },
};
export const STOCK_NUTRIENTS = Object.keys(STOCKS) as StockNutrient[];
export const MICRONUTRIENTS = STOCK_NUTRIENTS.filter((n) => STOCKS[n].group !== "zaklad");
/** Uprostřed věty: „železo“, ale „vitamín C“. */
export const stockInText = (n: StockNutrient): string => STOCKS[n].name[0].toLowerCase() + STOCKS[n].name.slice(1);

export const NUTRIENT_NAMES: Record<Nutrient, [string, string]> = {
  kcal: ["Energie", "kcal"], carbs: ["Sacharidy", "g"], fat: ["Tuky", "g"], salt: ["Sůl", "g"], sugar: ["Cukry", "g"],
  satfat: ["Nasycené tuky", "g"],
  ...(Object.fromEntries(STOCK_NUTRIENTS.map((n) => [n, [STOCKS[n].name, STOCKS[n].unit]])) as Record<StockNutrient, [string, string]>),
};

export type Limit = "salt" | "sugar" | "satfat";

export interface Targets {
  /** Bez cíle („jíst zdravě“) je energie jen vidět. */
  kcal?: number;
  floor: number;
  daily: Record<StockNutrient, number>;
  limits: Record<Limit, number>;
  goal: Goal;
}

const REFERENCE_KCAL = 2000;
const REFERENCE_PROTEIN = 50;
const MEN_FLOOR = 1500;
const WOMEN_FLOOR = 1200;
const KCAL_PER_KG = 7700;

export const ageOf = (h: Health | undefined, year: number): number => (h?.birthYear ? year - h.birthYear : 25);
export const bmiOf = (h: Health | undefined): number | undefined =>
  h?.weight && h.height ? h.weight / (h.height / 100) ** 2 : undefined;

/** Proč člověk nemůže zvolit hubnutí. Bez věku, výšky a váhy to nejde poznat, takže taky ne. */
export function lossBlocked(h: Health | undefined, year: number): string | undefined {
  const bmi = bmiOf(h);
  if (!h?.birthYear || bmi === undefined) return "Nejdřív vyplň rok narození, výšku a váhu.";
  if (ageOf(h, year) < 18) return "Do 18 let hubnutí nenabízíme. Prober to s lékařem.";
  if (bmi < 18.5) return "Váha je teď nízká, hubnutí by ti škodilo.";
  if (h.states?.some((s) => s === "tehotna" || s === "kojici")) return "V těhotenství a při kojení cíl řeš s lékařem.";
  return undefined;
}

/** Bazální metabolismus, Mifflin-St Jeor. Bez uvedeného pohlaví průměr obou. */
function restingEnergy(weight: number, height: number, age: number, sex: Health["sex"]): number {
  const male = sex === "m" ? 1 : sex === "f" ? 0 : 0.5;
  return 9.99 * weight + 6.25 * height - 4.92 * age + 166 * male - 161;
}

export function targetsFor(h: Health | undefined, year = new Date().getFullYear()): Targets {
  const age = ageOf(h, year);
  const bySex = (men: number, women: number) => (h?.sex === "m" ? men : h?.sex === "f" ? women : (men + women) / 2);
  const pregnant = h?.states?.includes("tehotna");
  const lactating = h?.states?.includes("kojici");
  const body = (base: number, whenPregnant: number, whenLactating: number) =>
    pregnant ? whenPregnant : lactating ? whenLactating : base;

  const goal: Goal = h?.goal === "hubnout" && lossBlocked(h, year) ? "zdrave" : (h?.goal ?? "udrzet");

  let expenditure = REFERENCE_KCAL;
  let floor = h?.sex === "f" ? WOMEN_FLOOR : MEN_FLOOR;
  if (h?.weight && h.height) {
    const resting = restingEnergy(h.weight, h.height, age, h.sex);
    expenditure = resting * (h.activity ?? 1.6);
    floor = Math.max(floor, resting);
  }
  const deficit = Math.min(0.15 * expenditure, ((h?.pace ?? 0.5) * KCAL_PER_KG) / 7);
  const wanted = goal === "hubnout" ? expenditure - deficit : goal === "nabrat" || goal === "svaly" ? expenditure * 1.1 : expenditure;
  const kcal = Math.max(floor, wanted);

  const perKg = goal === "svaly" ? 1.6 : h?.states?.includes("sport") ? 1.4 : 0.83;
  const highPressure = (h?.systolic ?? 0) >= 120 || (h?.diastolic ?? 0) >= 70;
  // Fytáty z luštěnin a celozrnného zinek vážou, bez masa je ho proto potřeba víc.
  const zinc = h?.states?.includes("vegan") ? bySex(16.3, 12.7) : bySex(11.7, 9.3);
  return {
    kcal: goal === "zdrave" ? undefined : kcal,
    floor,
    goal,
    daily: {
      // Trimestr appka nezná, bere prostřední.
      protein: (h?.weight ? perKg * h.weight : REFERENCE_PROTEIN) + body(0, 9, 19),
      fiber: 25,
      water: bySex(2500, 2000) + body(0, 300, 700),
      vitA: body(bySex(750, 650), 700, 1300),
      vitC: body(bySex(110, 95), 105, 155),
      vitD: 15,
      b12: body(4, 4.5, 5),
      folate: body(330, 600, 500),
      // Bez uvedeného pohlaví vyšší z obou. Po menopauze stačí 11 mg.
      iron: pregnant || lactating ? 16 : h?.sex === "m" || age >= 50 ? 11 : 16,
      calcium: age < 25 ? 1000 : 950,
      magnesium: body(bySex(350, 300), 300, 300),
      potassium: lactating ? 4000 : highPressure ? 3510 : 3500,
      zinc: zinc + body(0, 1.6, 2.9),
    },
    // Na obalech je jen cukr celkem, ne volný, proto referenční hodnota z obalu 90 g.
    limits: { salt: 5, sugar: 90, satfat: (0.1 * kcal) / 9 },
  };
}

export interface Pressure {
  text: string;
  doctorOnly?: true;
}

export function pressureNote(h: Health | undefined): Pressure | undefined {
  const s = h?.systolic ?? 0;
  const d = h?.diastolic ?? 0;
  if (s >= 180 || d >= 120) return { text: "Tohle je velmi vysoký tlak. Obrať se hned na lékaře.", doctorOnly: true };
  if (s >= 140 || d >= 90) return { text: "Tohle už je vysoký tlak, řeš ho s lékařem. Hlídám ti sůl a draslík." };
  if (s >= 120 || d >= 70) return { text: "Trochu zvýšený tlak. Hlídám ti sůl do 5 g denně a draslík." };
  return undefined;
}

// --- záznam jídla --------------------------------------------------------------------

export function scale(n: Nutrients, g: number): Nutrients {
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, (v * g) / 100]));
}

export function eatRecord(item: Item, g: number, at: string): Eat {
  const n = scale(item.n, g);
  return {
    at, name: item.name, icon: item.icon, ref: item.ref, g, n,
    ...(item.est.length ? { est: item.est } : {}),
    ...(item.alcohol > 0 ? { alcohol: (item.alcohol * g) / 100 } : {}),
    ...(item.processed > 0 ? { processedMeat: (item.processed * g) / 100 } : {}),
    ...(item.upf > 0 && n.kcal ? { upf: item.upf * n.kcal } : {}),
  };
}

const sumOf = (list: Nutrients[], key: Nutrient) => list.reduce((s, n) => s + (n[key] ?? 0), 0);

export interface Diary {
  eats: Eat[];
  supplements: Record<string, Supplement>;
  days: Record<string, Day>;
}

export const takenOn = (d: Diary, day: string): Supplement[] =>
  Object.entries(d.supplements)
    .filter(([id, s]) => s.from <= day && (!s.to || day <= s.to) && !d.days[day]?.skipped?.includes(id))
    .map(([, s]) => s);

/** Součet za jeden den i s doplňky. */
export function dayTotals(d: Diary, day: string): Nutrients {
  const all = [...d.eats.filter((e) => dayOf(e.at) === day).map((e) => e.n), ...takenOn(d, day).map((s) => s.n)];
  const keys = new Set(all.flatMap((n) => Object.keys(n) as Nutrient[]));
  return Object.fromEntries([...keys].map((k) => [k, sumOf(all, k)]));
}

// --- model zásob v těle --------------------------------------------------------------

const HISTORY_DAYS = 180;
const COMPLETE_SHARE = 0.6;
const AVERAGE_DAYS = 14;

export interface Level {
  /** 1 = zásoba člověka, který jí každý den přesně doporučené množství. */
  share: number;
  /** Málo dní zápisů: start na 100 % je jen odhad a nevaruje se. */
  estimate: boolean;
  /** Dnešní příjem. */
  today: number;
  /** Dnes nad horní bezpečnou mezí. */
  over: boolean;
  /** Konec každého z posledních 30 dní. */
  history: number[];
}

export interface Model {
  levels: Record<StockNutrient, Level>;
  incomplete: Set<string>;
  loggedDays: number;
}

/**
 * Z(t) = Z(t₀)·e^(−Δt/τ) + příjem, se stropem. Začíná na 100 %.
 * Nedopsané minulé dny se doplní do osobního průměru, jinak by bary padaly jen proto,
 * že si to člověk zapomněl zapsat.
 */
export function bodyModel(d: Diary, targets: Targets, now = Date.now()): Model {
  const currentDay = dayOf(now);
  const oldest = addDays(currentDay, -HISTORY_DAYS);
  const byDay = new Map<string, Eat[]>();
  for (const e of d.eats) {
    const day = dayOf(e.at);
    if (day < oldest || Date.parse(e.at) > now) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), e]);
  }
  const logged = [...byDay.keys()].sort();
  const first = logged[0] ?? currentDay;
  const past = logged.filter((day) => day < currentDay).length;
  const enough = COMPLETE_SHARE * (targets.kcal ?? REFERENCE_KCAL);
  const isComplete = (day: string) =>
    Boolean(d.days[day]?.complete) || sumOf((byDay.get(day) ?? []).map((e) => e.n), "kcal") >= enough;

  const days: string[] = [];
  for (let day = first; day <= currentDay; day = addDays(day, 1)) days.push(day);
  const incomplete = new Set(days.filter((day) => day < currentDay && !isComplete(day)));
  const sample = days.filter((day) => day < currentDay && !incomplete.has(day)).slice(-AVERAGE_DAYS);

  const levelOf = (n: StockNutrient): Level => {
    const { tau, cap, upper, upperSupplementsOnly } = STOCKS[n];
    const full = targets.daily[n] * tau;
    const average = sample.length
      ? sample.reduce((s, day) => s + sumOf((byDay.get(day) ?? []).map((e) => e.n), n), 0) / sample.length
      : targets.daily[n];

    let z = full;
    let at = startOf(first);
    const flow = (to: number, amount: number) => {
      z = Math.min(z * Math.exp(-(to - at) / DAY / tau) + amount, cap * full);
      at = to;
    };
    const history: number[] = [];
    for (const day of days) {
      const eats = byDay.get(day) ?? [];
      const events = eats.map((e) => ({ at: Date.parse(e.at), x: e.n[n] ?? 0 }));
      const start = startOf(day);
      for (const s of takenOn(d, day)) if (s.n[n]) events.push({ at: start, x: s.n[n] });
      if (incomplete.has(day)) {
        const missing = average - sumOf(eats.map((e) => e.n), n);
        if (missing > 0) events.push({ at: start + DAY / 3, x: missing });
      }
      events.sort((a, b) => a.at - b.at);
      for (const e of events) if (e.at <= now) flow(Math.max(at, e.at), e.x);
      flow(Math.max(at, Math.min(now, startOf(addDays(day, 1)))), 0);
      history.push(z / full);
    }
    const pills = sumOf(takenOn(d, currentDay).map((s) => s.n), n);
    const eaten = sumOf((byDay.get(currentDay) ?? []).map((e) => e.n), n);
    return {
      share: z / full,
      estimate: past < Math.min(Math.ceil(tau), 14),
      today: eaten + pills,
      over: upper !== undefined && (upperSupplementsOnly ? pills : eaten + pills) > upper,
      history: history.slice(-30),
    };
  };

  return {
    levels: Object.fromEntries(STOCK_NUTRIENTS.map((n) => [n, levelOf(n)])) as Record<StockNutrient, Level>,
    incomplete,
    loggedDays: logged.length,
  };
}

/** O kolik se zásoba posune, když to teď sním. */
export function shareAfter(level: Level, n: StockNutrient, amount: number, targets: Targets): number {
  return Math.min(level.share + amount / (targets.daily[n] * STOCKS[n].tau), Math.max(STOCKS[n].cap, level.share));
}

export type Tone = "danger" | "warn" | "good" | "over" | "muted";

function stockTone(level: Level): Tone {
  if (level.over) return "over";
  if (level.estimate) return "muted";
  return level.share < 0.5 ? "danger" : level.share < ENOUGH ? "warn" : "good";
}

/** Od jakého podílu se bere, že je toho dost. */
const ENOUGH = 0.8;

export const limitTone = (share: number): Tone => (share > 1 ? "danger" : share >= 0.8 ? "warn" : "good");

/** Tři nejslabší zásoby. Odhady se nepočítají. */
export function weakest(model: Model, count = 3): StockNutrient[] {
  return STOCK_NUTRIENTS.filter((n) => !model.levels[n].estimate && model.levels[n].share < ENOUGH)
    .sort((a, b) => model.levels[a].share - model.levels[b].share)
    .slice(0, count);
}

// --- mám dost? -----------------------------------------------------------------------

export interface Enough {
  n: StockNutrient;
  share: number;
  tone: Tone;
  enough: boolean;
}

/**
 * Všechny živiny kromě vody od nejslabší. `today` je dnešní příjem proti doporučenému,
 * jinak zásoba v těle. Dopoledne nikdo dost nemá, proto dnešek nikdy nesvítí červeně.
 */
export function enoughOf(model: Model, targets: Targets, today: boolean): Enough[] {
  return STOCK_NUTRIENTS.filter((n) => n !== "water")
    .map((n): Enough => {
      const level = model.levels[n];
      const share = today ? level.today / targets.daily[n] : level.share;
      const enough = share >= ENOUGH;
      return { n, share, enough, tone: !today ? stockTone(level) : level.over ? "over" : enough ? "good" : "muted" };
    })
    .sort((a, b) => a.share - b.share);
}

/** Dokud je část zásob v těle jen odhad, má smysl ukazovat dnešek. */
export const knowsBody = (model: Model): boolean => STOCK_NUTRIENTS.every((n) => !model.levels[n].estimate);

const HELPS = 0.1;

/** Kolik se toho běžně sní najednou. */
export const portionG = (item: Item): number => item.unitG ?? (item.flags.has("d") ? 250 : item.flags.has("f") ? 20 : 100);

/** Co je doma a doplní to nejvíc, v jedné porci aspoň desetinu dne. */
export function helpers(packs: Pack[], n: StockNutrient, targets: Targets, count = 3): Pack[] {
  const gives = (p: Pack) => ((p.item.n[n] ?? 0) * Math.min(portionG(p.item), p.left)) / 100 / targets.daily[n];
  const seen = new Set<string>();
  return packs
    .filter((p) => !p.item.flags.has("b") && !p.item.flags.has("a") && gives(p) >= HELPS)
    .sort((a, b) => gives(b) - gives(a))
    .filter((p) => !seen.has(p.item.ref) && seen.add(p.item.ref))
    .slice(0, count);
}

/** Nejslabší živina, se kterou pomůže něco, co už doma je. */
export function fromHome(list: Enough[], packs: Pack[], targets: Targets): { n: StockNutrient; packs: Pack[] } | undefined {
  for (const { n, enough } of list) {
    const found = enough ? [] : helpers(packs, n, targets);
    if (found.length) return { n, packs: found };
  }
  return undefined;
}

export interface Week {
  remaining: number;
  /** Cíl na dnešek po rozložení rozdílu do zbytku týdne. Nikdy pod spodní hranicí. */
  today: number;
}

/** Nedopsané dny se berou jako splněné, jinak by appka po zapomenutém úterý radila přejídat se. */
export function weekBudget(d: Diary, targets: Targets, incomplete: Set<string>, now = Date.now()): Week | undefined {
  if (!targets.kcal) return undefined;
  const current = dayOf(now);
  let spent = 0;
  let past = 0;
  for (let day = mondayOf(current); day < current; day = addDays(day, 1)) {
    const eaten = dayTotals(d, day).kcal ?? 0;
    spent += eaten === 0 || incomplete.has(day) ? targets.kcal : eaten;
    past += 1;
  }
  const remaining = targets.kcal * 7 - spent;
  return {
    remaining: remaining - (dayTotals(d, current).kcal ?? 0),
    today: Math.max(targets.floor, remaining / (7 - past)),
  };
}

export interface Watch {
  /** Standardní dávky po 10 g čistého alkoholu. */
  drinks: number;
  processedMeat: number;
  /** Podíl energie z ultrazpracovaného jídla. */
  upfShare: number;
}

export function weekWatch(eats: Eat[], now = Date.now()): Watch {
  const from = addDays(dayOf(now), -6);
  const week = eats.filter((e) => dayOf(e.at) >= from && Date.parse(e.at) <= now);
  const total = (f: (e: Eat) => number | undefined) => week.reduce((s, e) => s + (f(e) ?? 0), 0);
  const kcal = total((e) => e.n.kcal);
  return {
    drinks: total((e) => e.alcohol) / 10,
    processedMeat: total((e) => e.processedMeat),
    upfShare: kcal ? total((e) => e.upf) / kcal : 0,
  };
}
