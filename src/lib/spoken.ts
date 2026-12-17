import { foodById, FOODS, normalize, USUAL_PACK, type Food, type Item } from "@/lib/foods";
import { matchesFood, type Pack } from "@/lib/fridge";
import { foodRef } from "@/lib/model";
import { portionG } from "@/lib/nutrition";

/**
 * Věta o jídle → co to bylo a kolik gramů: „3 vejce, osminu másla a 3 plátky šunky, celkem je tam 8 plátků“.
 * Jsou to pravidla, ne AI model: nic nestojí, jedou bez signálu a nikam nic neposílají.
 */
export interface Spoken {
  item: Item;
  g: number;
  /** Množství nezaznělo nebo ho appka musela odhadnout. */
  guess: boolean;
  /** Balení doma, ze kterých se ubere. Prázdné, když to doma není. */
  packs: Pack[];
  /** Na kolik plátků nebo kusů se balení dělí, když to zaznělo. */
  pieces?: number;
}

// --- slova -------------------------------------------------------------------------------------

const ENDINGS = /(ami|emi|ymi|imi|ech|ach|ich|ych|iho|eho|emu|imu|ou|em|um|im|ym|[aeiouy])$/;

/** Kořen slova: „šunky“ i „šunkou“, „párek“ i „párky“. Na rozlišení potravin stačí, jazykově přesný není. */
export function stem(word: string): string {
  const w = normalize(word).replaceAll(" ", "");
  const cut = w.replace(ENDINGS, "");
  const base = cut.length < 3 ? w : cut;
  const firm = base.replace(/([^aeiouy])e([^aeiouy])$/, "$1$2");
  return firm.length < 3 ? base : firm;
}

const ADJECTIVE = /(ý|á|é|ého|ému|ých|ými|ém)$/i;
/** Maso se říká i přídavným jménem: „dvě stě gramů hovězího“. */
const NOUNS = new Set(["mleté", "vepřové", "hovězí", "kuřecí", "krůtí"].map(stem));
/** „Vařené vejce“ není smetana na vaření a „jarní salát“ není cibulka. */
const WEAK = new Set([...["vaření", "šlehání", "jarní", "instantní", "horní", "vlastní", "šťávě", "konzervě", "směs", "ovoce"].map(stem),
  ...FOODS.flatMap((f) => `${f.name} ${f.syn}`.split(" ")).filter((w) => ADJECTIVE.test(w)).map(stem)].filter((w) => !NOUNS.has(w)));

const wordsOf = (text: string) => text.split(/[^\p{L}]+/u).filter((w) => w.length > 2).map(stem);

// --- množství ------------------------------------------------------------------------------------

const table = <T>(rows: [string, T][]): Map<string, T> => new Map(rows.flatMap(([words, value]) => words.split(" ").map((w) => [w, value])));

const NUMBERS = table<number>([
  ["jeden jedna jedno jednu jednoho", 1], ["dva dve dvou dvema", 2], ["tri tremi par nekolik", 3], ["ctyri ctyr ctyrmi", 4], ["pet peti", 5], ["sest sesti", 6],
  ["sedm sedmi", 7], ["osm osmi", 8], ["devet deviti", 9], ["deset deseti", 10], ["jedenact", 11], ["dvanact", 12], ["patnact", 15], ["dvacet", 20], ["tricet", 30],
  ["ctyricet", 40], ["padesat", 50], ["sedesat", 60], ["sedmdesat", 70], ["osmdesat", 80], ["devadesat", 90], ["sto", 100], ["tisic", 1000],
]);
const HUNDREDS = new Set(["sta", "ste", "set"]);
const FRACTIONS = table<number>([
  ["pul pulka pulku pulky pulkou polovina polovinu polovicka polovicku", 1 / 2], ["tretina tretinu tretiny", 1 / 3], ["ctvrt ctvrte ctvrtka ctvrtku ctvrtina ctvrtinu ctvrtiny", 1 / 4],
  ["petina petinu petiny", 1 / 5], ["sestina sestinu", 1 / 6], ["osmina osminu osminy osminka osminku", 1 / 8], ["desetina desetinu", 1 / 10],
]);

type Unit = { g: number } | "slice" | "piece" | "pack" | "cup" | "cube" | "bit";
const UNITS = new Map<string, Unit>(([
  ["g gram gramů", { g: 1 }], ["dkg dag deka", { g: 10 }], ["kg kilo kilogramů", { g: 1000 }], ["ml mililitrů", { g: 1 }], ["cl", { g: 10 }], ["dl dcl deci decka", { g: 100 }], ["l litr litrů", { g: 1000 }],
  ["půllitr", { g: 500 }], ["lžíce", { g: 15 }], ["lžička", { g: 5 }], ["špetka", { g: 0.5 }], ["hrst", { g: 30 }], ["miska", { g: 250 }], ["talíř", { g: 300 }],
  ["plátek pláteček kolečko krajíc krajíček", "slice"], ["ks kus kousek stroužek porce", "piece"],
  ["balení balíček krabice krabička plechovka konzerva kelímek lahev flaška sáček pytlík", "pack"], ["kostka kostička", "cube"],
  ["hrnek hrneček sklenice sklenička šálek", "cup"], ["trochu trošku trošičku kapku", "bit"],
] as [string, Unit][]).flatMap(([words, unit]) => words.split(" ").map((w): [string, Unit] => [stem(w), unit])));

/** Slova mezi číslem a jídlem, která nic neznamenají. Jen aby se nehlásila jako nerozpoznaná. */
const FILLERS = new Set("tady toho tohle tohohle treba nejak nejake nejakeho proste vlastne jako jakoze takze takhle celkem celkove dohromady jeste potom k tomu taky take dobreho velke male zhruba priblizne asi".split(" "));

interface Amount {
  n?: number;
  fraction?: boolean;
  unit?: Unit;
}

type Token = ({ kind: "number"; n: number; fraction?: boolean } | { kind: "unit"; unit: Unit } | { kind: "and" | "of" | "with" | "without" | "stop" | "word" }) & { text: string };

function tokensOf(text: string): Token[] {
  const raw = text.toLowerCase()
    .replaceAll("½", " 1/2 ").replaceAll("¼", " 1/4 ").replaceAll("¾", " 3/4 ")
    .replace(/(\d)\s*\/\s*(\d)/g, "$1/$2").replace(/(\d),(\d)/g, "$1.$2").replace(/(\d)(\p{L})/gu, "$1 $2")
    .match(/\d+(?:[./]\d+)?|\p{L}+|[,;.\n]/gu) ?? [];
  const tokens: Token[] = [];
  for (const word of raw) {
    const plain = normalize(word);
    const last = tokens.at(-1);
    const before = last?.kind === "number" ? last : undefined;
    const digits = /^(\d+(?:\.\d+)?)(?:\/(\d+))?$/.exec(word);
    const part = FRACTIONS.get(plain);
    const n = NUMBERS.get(plain);
    if (digits) tokens.push({ kind: "number", text: word, n: Number(digits[1]) / Number(digits[2] ?? 1), fraction: Boolean(digits[2]) });
    else if (part !== undefined) {
      const whole = tokens.at(-2);
      // „Tři čtvrtiny“ násobí, „dva a půl“ přičítá.
      if (before) Object.assign(before, { n: before.n * part, fraction: true });
      else if (last?.kind === "and" && whole?.kind === "number") {
        tokens.pop();
        whole.n += part;
      } else tokens.push({ kind: "number", text: word, n: part, fraction: true });
    } else if (before && HUNDREDS.has(plain)) before.n *= 100;
    else if (n !== undefined && before && !before.fraction && n < before.n && before.n % (n < 10 ? 10 : 100) === 0) before.n += n;
    else if (n !== undefined) tokens.push({ kind: "number", text: word, n });
    else if (!plain) tokens.push({ kind: "stop", text: word });
    else if (plain === "a") tokens.push({ kind: "and", text: word });
    else if (plain === "s" || plain === "se") tokens.push({ kind: "with", text: word });
    else if (plain === "z" || plain === "ze") tokens.push({ kind: "of", text: word });
    else if (plain === "bez") tokens.push({ kind: "without", text: word });
    else if (UNITS.has(stem(word))) tokens.push({ kind: "unit", text: word, unit: UNITS.get(stem(word)) as Unit });
    else if (plain.length > 2) tokens.push({ kind: "word", text: word });
  }
  return tokens;
}

// --- co to je --------------------------------------------------------------------------------------

const byStem = (rows: [string, string][]) => new Map(rows.map(([word, id]) => [stem(word), id]));
/** Obecné slovo → co si pod ním většina lidí představí. Když je doma jiný druh, vyhrává ten. */
const KINDS = byStem([["sýr", "eidam"], ["ryba", "treska"], ["maso", "mlete"], ["ořechy", "vlasske-orechy"], ["zelenina", "mrazena-zelenina"]]);
/** Slovo, které se víc hodí k jiné potravině, než jak se která jmenuje. */
const MEANS = byStem([["rajčata", "rajce"], ["kaše", "vlocky"]]);

interface Names {
  own: string[];
  all: Set<string>;
}
const namesOf = (name: string, more: string): Names => ({ own: wordsOf(name), all: new Set(wordsOf(`${name} ${more}`)) });
const GENERIC = FOODS.map((food) => ({ food, names: namesOf(food.name, food.syn) }));
const NAMES = new Map(GENERIC.map(({ food, names }) => [food.id, names]));

/** 3 = tak se to jmenuje, 2 = je to v názvu, 1 = říká se tomu tak, 0 = nic společného. */
function fit(said: string[], { own, all }: Names): number {
  if (!said.every((w) => all.has(w))) return 0;
  if (!said.every((w) => own.includes(w))) return 1;
  return said.includes(own[0]) ? 3 : 2;
}

interface Found {
  food?: Food;
  packs: Pack[];
}

function find(said: string[], packs: Pack[]): Found | undefined {
  const generic = GENERIC.map(({ food, names }) => ({ food, fit: fit(said, names) })).filter((x) => x.fit);
  // „Hovězí“ je maso, ne guláš z neděle.
  const meat = said.length === 1 && NOUNS.has(said[0]);
  const home = packs.filter((p) => !meat || !p.item.product?.dish).map((pack) => {
    const { item } = pack;
    const names = item.food && NAMES.get(item.food.id);
    return { pack, fit: Math.max(fit(said, namesOf(item.name, item.brand ?? "")), names ? fit(said, names) : 0) };
  }).filter((x) => x.fit);
  const kind = said.length === 1 ? foodById(KINDS.get(said[0])) : undefined;
  const meant = said.length === 1 ? foodById(MEANS.get(said[0])) : undefined;
  const best = Math.max(0, ...generic.map((x) => x.fit), ...home.map((x) => x.fit));
  const food = kind ?? meant ?? generic.find((x) => x.fit === best)?.food;
  // „Máslo“ není arašídové máslo, i když je doma jen to. Zaměnitelné věci ale ano: místo chleba toust.
  const exact = home.find((x) => food && matchesFood(x.pack.item, food.id)) ?? (kind || meant ? undefined : home.find((x) => x.fit === best))
    ?? (kind || (!meant && best < 3) ? home.sort((a, b) => b.fit - a.fit)[0] : undefined);
  if (exact) return { packs: packs.filter((p) => p.item.ref === exact.pack.item.ref) };
  return food && { food, packs: [] };
}

const MOST_WORDS = 3;

// --- kolik to váží ---------------------------------------------------------------------------------

const BREAD_SLICE = 50;
const HAM_SLICE = 15;
const SLICE = 20;

function sliceG(item: Item): number {
  if (item.product?.pieces && item.packG) return item.packG / item.product.pieces;
  if (item.dept === "Pečivo") return item.unitG && item.unitG < BREAD_SLICE ? item.unitG : BREAD_SLICE;
  return item.flags.has("p") ? HAM_SLICE : SLICE;
}

const SPREAD = 15;
const SPREADS = new Set(["kecup", "horcice", "sojova-omacka", "dzem", "med", "protlak", "hummus", "cerstvy-syr"]);

/** Množství, které nezaznělo. Máslem se chleba maže, pepřem sype. */
function usualG(item: Item): number {
  if (item.food?.id === "sul") return 1;
  if (item.food && SPREADS.has(item.food.id)) return SPREAD;
  if (item.flags.has("b")) return item.flags.has("f") || item.food?.id === "cukr" ? 10 : 0.5;
  if (item.unitG) return item.unitG;
  if (item.dept === "Pečivo") return BREAD_SLICE;
  if (item.flags.has("f")) return 10;
  return item.flags.has("p") || item.flags.has("c") ? 30 : Math.min(portionG(item), item.packG ?? Infinity);
}

/** Jedna okurka, jedno vejce, ale taky jeden kelímek jogurtu nebo kostka másla. */
function oneOf(item: Item, packG: number | undefined): number | undefined {
  const piece = item.food?.unitG;
  return packG && (!piece || packG <= 2 * piece) ? packG : piece;
}

const bitG = (item: Item) => (item.flags.has("b") ? usualG(item) / (item.flags.has("f") ? 2 : 1) : item.flags.has("d") ? 50 : item.flags.has("f") ? 5 : SLICE);

function gramsOf(item: Item, { n, fraction, unit }: Amount, pack: Pack | undefined, pieces: number | undefined): [g: number, guess: boolean] {
  const packG = pack?.stock.g ?? item.packG ?? USUAL_PACK.get(item.food?.id ?? "");
  const piece = pieces && packG ? packG / pieces : undefined;
  const count = n ?? 1;
  if (typeof unit === "object") return [count * unit.g, false];
  if (unit === "bit") return [bitG(item), true];
  if (unit === "slice") return [count * (piece ?? sliceG(item)), !piece && !item.product?.pieces];
  if (unit === "cup") return [count * (item.flags.has("d") ? 250 : 120), true];
  if (unit === "cube") return packG && ["maslo", "tvaroh"].includes(item.food?.id ?? "") ? [count * packG, false] : [count * 5, true];
  if (unit === "pack") return packG ? [count * packG, false] : [count * usualG(item), true];
  if (n === undefined) return [usualG(item), !item.unitG];
  if (fraction && unit !== "piece") {
    const whole = oneOf(item, packG);
    return whole ? [count * whole, false] : [count * usualG(item), true];
  }
  const one = piece ?? (item.product?.pieces || !item.unitG ? item.unitG : oneOf(item, item.packG));
  return one ? [count * one, false] : [count * (item.dept === "Pečivo" ? BREAD_SLICE : packG && packG <= 250 && !item.flags.has("p") ? packG : usualG(item)), true];
}

// --- celá věta ---------------------------------------------------------------------------------------

interface Heard extends Amount {
  pieces?: number;
  /** Kde ve větě to bylo. */
  at: number;
}
interface Part extends Heard {
  found: Found;
}
const saidHowMuch = ({ n, unit }: Amount) => n !== undefined || unit !== undefined;

/** Na setiny gramu to z věty nikdo neví. */
const round = (g: number) => (g < 10 ? Math.round(g * 10) / 10 : Math.round(g));
const COFFEE = new Set(["f:kava", "f:caj"]);
const refOfFound = ({ food, packs }: Found) => packs[0]?.item.ref ?? foodRef(food?.id ?? "");

/** `packs` jsou balení, ze kterých člověk smí brát, seřazená od toho, co dřív končí. */
export function understand(text: string, packs: Pack[], itemOf: (ref: Item["ref"]) => Item | undefined): { parts: Spoken[]; unknown: string[] } {
  const tokens = tokensOf(text);
  const parts: Part[] = [];
  const unknown: string[] = [];
  let pending: Heard | undefined;
  let stranger: string | undefined;

  /** Číslo, po kterém žádné jídlo nepřišlo, patří k tomu předchozímu. */
  const settle = () => {
    const last = parts.at(-1);
    if (stranger && pending) unknown.push(stranger);
    else if (pending && last) {
      const { n, unit, fraction } = pending;
      if (!saidHowMuch(last)) Object.assign(last, { n, unit, fraction });
      else if (n && last.n && !fraction && !last.fraction && (!unit || unit === last.unit) && n !== last.n) {
        // „3 plátky šunky, je tam 8 plátků“: menší číslo se jí, větší je celé balení.
        [last.n, last.pieces] = [Math.min(n, last.n), Math.max(n, last.n)];
      }
    }
    pending = undefined;
    stranger = undefined;
  };

  /** „Rýže 100 gramů“: množství hned za jídlem, o kterém ještě nezaznělo kolik, patří k němu. */
  const follows = () => {
    const last = parts.at(-1);
    return pending && last && !saidHowMuch(last) && pending.at === last.at + 1;
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind === "number") {
      const last = tokens[i - 1];
      if (last?.kind === "of" && pending?.n && !pending.fraction && t.n > pending.n) {
        pending.pieces = t.n;
        continue;
      }
      // „Dva tři plátky“ je oprava, ne nové množství.
      if (pending && last?.kind !== "number") settle();
      pending = { n: t.n, fraction: t.fraction, at: i };
    } else if (t.kind === "unit") {
      if (pending && !pending.unit) pending.unit = t.unit;
      else if (!pending) pending = { unit: t.unit, at: i };
    } else if (t.kind === "with") settle(); // „30 gramů s mlékem“: ta váha není mléka
    else if (t.kind === "stop") {
      if (follows()) settle();
    } else if (t.kind === "word") {
      const ahead: string[] = [];
      for (const next of tokens.slice(i, i + MOST_WORDS)) {
        if (next.kind !== "word") break;
        ahead.push(next.text);
      }
      let found: Found | undefined;
      let used = ahead.length;
      for (; used > 0 && !found; used--) {
        const said = ahead.slice(0, used).map(stem);
        if (used === 1 && (WEAK.has(said[0]) || (ADJECTIVE.test(t.text) && !NOUNS.has(said[0])))) continue;
        found = find(said, packs);
      }
      if (!found) {
        if (pending && i - pending.at <= 2 && !FILLERS.has(normalize(t.text)) && !ADJECTIVE.test(t.text) && t.text.length > 3) stranger ??= t.text;
        continue;
      }
      i += used;
      if (tokens[i - used - 1]?.kind === "without") {
        pending = undefined;
        continue;
      }
      stranger = undefined;
      if (follows() && typeof pending?.unit === "object") settle();
      parts.push({ found, ...pending, at: i });
      pending = undefined;
    }
  }
  settle();

  // „Míchaná vajíčka ze tří vajec“ jsou pořád jen tři: zmínka bez množství se vedle té s množstvím nepočítá.
  const counted = new Set(parts.filter(saidHowMuch).map((p) => refOfFound(p.found)));
  const spoken = new Map<string, Spoken>();
  for (const part of parts) {
    const ref = refOfFound(part.found);
    const item = itemOf(ref);
    const before = spoken.get(ref);
    if (!item || (!saidHowMuch(part) && (before || counted.has(ref)))) continue;
    const toCoffee = !saidHowMuch(part) && item.food?.group === "mleko" && parts.some((p) => COFFEE.has(refOfFound(p.found)));
    const [g, guess] = gramsOf(item, toCoffee ? { unit: "bit" } : part, part.found.packs[0], part.pieces);
    spoken.set(ref, { item, g: round(g + (before?.g ?? 0)), guess: guess || Boolean(before?.guess), packs: part.found.packs, pieces: part.pieces ?? before?.pieces });
  }
  return { parts: [...spoken.values()], unknown };
}
