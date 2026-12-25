import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDays, dayOf, formatDay, formatDiaryDay, mondayOf, startOf } from "@/lib/days";
import { readCode } from "@/lib/ean";
import { FOODS, foodById, guessFood, normalize, resolve, searchFoods, type Food, type Item } from "@/lib/foods";
import { daysLeft, defaultExpiry, formatAmount, freshness, packsOf, take, tilesOf, urgency, usable, wasted } from "@/lib/fridge";
import { linesOf } from "@/lib/lines";
import { foodRef, productRef, type Change, type Eat, type Health, type Kinds, type Move, type Price, type Product, type Stock } from "@/lib/model";
import { bodyModel, eatRecord, enoughOf, fromHome, lossBlocked, STOCK_NUTRIENTS, targetsFor, weekBudget, weekWatch, type Diary } from "@/lib/nutrition";
import { labelProblem, parseProduct, quantityG } from "@/lib/off";
import { bag, bodyOf, floor, pan, poseOf, settle, step } from "@/lib/pile";
import { portionOf, quote, suspicious } from "@/lib/prices";
import { forYou, quality } from "@/lib/quality";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, cook, dietConflict, matchRecipe, type Pantry } from "@/lib/recipes";
import { merge, type Row } from "@/lib/store";

const NOW = new Date(2026, 11, 16, 20, 0).getTime();
const at = (daysAgo: number, hour = 12) => new Date(2026, 11, 16 - daysAgo, hour).toISOString();
const food = (id: string) => resolve(foodRef(id), {}) as Item;

describe("dny", () => {
  it("den začíná ve čtyři ráno", () => {
    expect(dayOf(new Date(2026, 11, 16, 2, 0))).toBe("2026-12-15");
    expect(dayOf(new Date(2026, 11, 16, 4, 0))).toBe("2026-12-16");
    expect(dayOf(startOf("2026-03-29"))).toBe("2026-03-29"); // změna času
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
  });
});

describe("den slovy", () => {
  const night = new Date(2026, 11, 17, 1, 0).getTime();
  it("po půlnoci je v jídelníčku pořád dnes, trvanlivost už je o den dál", () => {
    expect(formatDiaryDay(dayOf(night), night)).toBe("dnes");
    expect(formatDiaryDay("2026-12-15", night)).toBe("včera");
    expect(formatDay("2026-12-17", night)).toBe("dnes");
    expect(formatDay("2026-12-16", night)).toBe("včera");
  });
});

describe("kódy", () => {
  it("pozná výrobek, váhové zboží, knihu a překlep", () => {
    expect(readCode("8594001021499")).toEqual({ kind: "product", ean: "8594001021499" });
    expect(readCode("2012345001236").kind).toBe("invalid");
    expect(readCode("2012345001237").kind).toBe("weighed");
    expect(readCode("9788024723457").kind).toBe("notFood");
    expect(readCode("8594001021498").kind).toBe("invalid");
    expect(readCode("https://example.com").kind).toBe("notFood");
  });
});

describe("potraviny", () => {
  it.each(["food", "food-regal"])("má ke každé potravině kresbu v public/%s", (folder) => {
    const drawings = [...FOODS.map((f) => f.id), "jidlo", "neznamy", "doplnky"];
    expect(drawings.filter((id) => !existsSync(`public/${folder}/${id}.svg`))).toEqual([]);
  });

  it("v přibalených datech sedí energie a jsou vyplněné základní živiny", () => {
    for (const f of FOODS) {
      for (const k of ["kcal", "protein", "carbs", "fat", "salt", "water"] as const) expect(f.n[k], `${f.id} ${k}`).toBeDefined();
    }
  });

  it.each([
    ["Kostelecká šunka nejvyšší jakosti", "sunka"], ["Mléko polotučné 1,5 %", "mleko"], ["Jihočeský eidam 30%", "eidam"],
    ["Ovesné vločky jemné", "vlocky"], ["Hořká čokoláda 70 %", "cokolada-horka"], ["Coca-Cola", "cola"], ["Rajčata krájená", "rajcata-konzerva"],
    ["Pilsner Urquell pivo", "pivo"], ["Špagety č. 5", "testoviny"], ["Tuňák s chilli", "tunak"], ["Chilli mleté", "chilli"], ["Xyz", undefined],
  ])("%s → %s", (name, id) => expect(guessFood(name)?.id).toBe(id));

  it("hledá bez diakritiky a podle synonym", () => {
    expect(searchFoods("spagety")[0].id).toBe("testoviny");
    expect(searchFoods("mrk")[0].id).toBe("mrkev");
  });
});

describe("Open Food Facts", () => {
  it("vezme jen hodnoty, které dávají smysl", () => {
    const p = parseProduct({
      product_name_cs: "Vídeňské párky", product_quantity: "240", nova_group: 4,
      nutriments: { "energy-kcal_100g": 260, fat_100g: 22, "saturated-fat_100g": 8, carbohydrates_100g: 2, sugars_100g: 1, proteins_100g: 13, salt_100g: 2.1 },
      ingredients_text_cs: "vepřové maso, voda", additives_tags: ["en:e250"], allergens_tags: ["en:mustard", "en:neznámý"],
      categories_tags: ["en:sausages"], image_front_url: "https://zly.example/x.jpg",
    });
    expect(p).toMatchObject({ food: "parky", g: 240, additives: ["e250"], allergens: ["mustard"], img: undefined });
    expect(parseProduct({ product_name: "X", nutriments: { "energy-kcal_100g": 1500 } })?.n).toBeUndefined();
    expect(parseProduct({ product_name: "X" })?.additives).toBeUndefined();
    expect(parseProduct({ product_name: "Pivo", quantity: "6 x 0,5 l" })?.g).toBe(3000);
    expect([quantityG("500g"), quantityG("1,5 L"), quantityG("Balení 2 kg"), quantityG("4 ks"), quantityG(undefined)]).toEqual([500, 1500, 2000, undefined, undefined]);
    expect(parseProduct({})).toBeUndefined();
    expect(parseProduct({ image_front_url: "https://zly.example/x.jpg" })).toBeUndefined();
    expect(labelProblem({ kcal: 1088, fat: 22, carbs: 2, protein: 13 })).toMatch(/kJ|kcal/);
  });

  it("fotku nechá, i když databáze nezná jméno", () => {
    const img = "https://images.openfoodfacts.org/images/products/859/front_cs.4.400.jpg";
    expect(parseProduct({ image_front_url: img })).toMatchObject({ name: "", img });
  });
});

describe("lednice", () => {
  it("píše na cenovku, kolik zbývá, a barví jen poslední tři dny", () => {
    const now = new Date(2026, 11, 16, 12).getTime();
    const label = (days: number) => daysLeft(addDays("2026-12-16", days), now);
    expect([-1, 0, 1, 2, 5, 60, 90].map(label)).toEqual(["prošlé", "dnes", "zítra", "2 dny", "5 dní", "60 dní", "3 měs."]);
    expect(freshness("2026-12-16", now)?.tone).toBe("danger");
    expect(freshness("2026-12-19", now)?.tone).toBe("warn");
    expect(freshness("2026-12-20", now)).toBeUndefined();
  });

  const stock: Record<string, Stock> = {
    a: { food: "sunka", g: 100, place: "lednice", owner: null, by: "u", at: at(2), expires: "2026-12-25", paid: 40 },
    b: { food: "sunka", g: 100, place: "lednice", owner: null, by: "u", at: at(1), expires: "2026-12-18" },
    c: { food: "sunka", g: 100, place: "lednice", owner: "petr", by: "petr", at: at(1) },
  };
  const move = (s: string, g: number, type: Move["type"] = "take"): Move => ({ stock: s, g, type, by: "u", at: at(0) });

  it("zbývá je součet pohybů, i když dva lidé offline snědli víc, než tam bylo", () => {
    const left = (moves: Record<string, Move>) => packsOf(stock, moves, {}).find((p) => p.key === "a")?.left;
    expect(left({ 1: move("a", -50), 2: move("a", -25) })).toBe(25);
    expect(left({ 1: move("a", -80), 2: move("a", -60) })).toBeUndefined();
  });

  it("ubírá z toho, co dřív končí, a nikdy víc, než zbývá", () => {
    const mine = usable(packsOf(stock, {}, {}), "u");
    expect(mine.map((p) => p.key)).toEqual(["b", "a"]);
    const moves = take(mine, 500, "take", "u", at(0)).map((c) => c.data as Move);
    expect(moves.map((m) => [m.stock, m.g])).toEqual([["b", -100], ["a", -100]]);
  });

  it("otevření zkrátí trvanlivost a cizí balení je zvlášť", () => {
    const packs = packsOf(stock, { 1: move("a", -10) }, {});
    expect(packs.find((p) => p.key === "a")?.expires).toBe("2026-12-19");
    expect(tilesOf(packs)).toHaveLength(2);
  });

  it("datum, které si appka dřív sama odhadla, neukazuje", () => {
    const item = resolve(foodRef("sunka"), {})!;
    const guess = defaultExpiry(item, "lednice", Date.parse(at(1)))!;
    const packs = packsOf({ g: { ...stock.c, owner: null, expires: guess }, o: { ...stock.c, owner: null, expires: "2027-01-02" } }, {}, {});
    expect(packs.map((p) => [p.key, p.expires])).toEqual([["o", "2027-01-02"], ["g", undefined]]);
  });

  it("vyhozené počítá za zaplacenou cenu", () => {
    expect(wasted(stock, { 1: move("a", -50, "waste"), 2: move("b", -100, "waste") }, NOW)).toEqual({ value: 20, unpriced: 1 });
  });

  it("množství píše po kusech, gramech a litrech", () => {
    expect(formatAmount(110, food("vejce"))).toBe("2 ks");
    expect(formatAmount(60, food("banan"))).toBe("0,5 ks");
    expect(formatAmount(1500, food("mleko"))).toBe("1,5 l");
  });
});

describe("naléhavost", () => {
  it.each([
    ["2026-12-14", 0], ["2026-12-16", 0], ["2026-12-17", 1], ["2026-12-19", 2], ["2026-12-23", 3], ["2026-12-24", 4], [undefined, 4],
  ])("%s → %s", (expires, level) => expect(urgency(expires, NOW)).toBe(level));
});

describe("nápis", () => {
  it.each([
    ["Banán", 3, ["Banán"]],
    ["Mléko polotučné", 2, ["Mléko", "polotučné"]],
    ["Doma nic není", 3, ["Doma", "nic není"]],
    ["Těstoviny s rajčaty", 3, ["Těstoviny", "s rajčaty"]],
    ["Mléko polotučné", 1, ["Mléko polotučné"]],
  ])("%s do %s řádků", (text, most, lines) => expect(linesOf(text, most)).toEqual(lines));
});

describe("hromada", () => {
  const [W, H] = [350, 420];
  it.each([["podlaha", floor(W, H)], ["síťovka", bag(W, H)], ["pánev", pan(W)]])("%s: všechno dopadne dovnitř, uklidí se a neprolíná se", (_, vessel) => {
    const bodies = Array.from({ length: 9 }, (_, n) => bodyOf(50 + (n % 3) * 25, 95 - (n % 4) * 15, ...vessel.enter(n, 95), n * 0.7));
    settle(bodies, vessel);
    expect(step(bodies, vessel)).toBeLessThan(0.5);
    for (const body of bodies) {
      const { x, y } = poseOf(body);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(W);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(H);
    }
    for (const [i, one] of bodies.entries()) {
      for (const two of bodies.slice(i + 1)) {
        for (const a of one.ends) for (const b of two.ends) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((one.r + two.r) * 0.85);
      }
    }
  });
});

describe("ceny", () => {
  const price = (czk: number, shop: Price["shop"], date: string, extra: Partial<Price> = {}): Price =>
    ({ ref: "f:maslo", shop, czk, g: 250, at: date, by: "u", ...extra });

  it("zvolený obchod, jinak medián, akce jen dokud platí", () => {
    const prices = [price(50, "Lidl", "2026-12-10"), price(60, "Albert", "2026-12-01"), price(70, "Billa", "2026-12-05")];
    expect(quote(prices, "Lidl", NOW)?.perG).toBeCloseTo(0.2);
    expect(quote(prices, undefined, NOW)?.perG).toBeCloseTo(0.24);
    expect(quote([...prices, price(30, "Lidl", "2026-12-12", { sale: true })], "Lidl", NOW)).toMatchObject({ sale: true });
    expect(quote([...prices, price(30, "Lidl", "2026-12-01", { sale: true })], "Lidl", NOW)?.sale).toBeUndefined();
  });

  it("potvrzená cena nestárne, stará je označená", () => {
    expect(quote([price(50, "Lidl", "2026-01-10")], "Lidl", NOW)).toMatchObject({ old: true });
    expect(quote([price(50, "Lidl", "2026-01-10", { seen: "2026-12-15" })], "Lidl", NOW)).toEqual({ perG: 0.2 });
    expect(quote([], "Lidl", NOW)).toBeUndefined();
  });

  it("zeptá se na cenu mimo o víc než polovinu, u menšího balení ne", () => {
    const prices = [price(50, "Lidl", "2026-12-10")];
    expect(suspicious({ czk: 200, g: 250 }, prices, NOW)).toBeCloseTo(50);
    expect(suspicious({ czk: 26, g: 125 }, prices, NOW)).toBeUndefined();
  });
});

describe("výživa", () => {
  const person: Health = { consent: "x", sex: "m", birthYear: 2001, weight: 70, height: 175, activity: 1.6 };
  const diary = (eats: Eat[], extra: Partial<Diary> = {}): Diary => ({ eats, supplements: {}, days: {}, ...extra });

  it("energie podle EFSA příkladu a spodní hranice při hubnutí", () => {
    expect(targetsFor(person, 2026).kcal).toBeCloseTo(2680, -1);
    expect(targetsFor(undefined, 2026)).toMatchObject({ kcal: 2000, goal: "udrzet" });
    const small: Health = { consent: "x", sex: "f", birthYear: 1966, weight: 45, height: 150, activity: 1.4, goal: "hubnout" };
    const t = targetsFor(small, 2026);
    expect(t.kcal).toBe(1200);
  });

  it("hubnutí nepustí mladší 18 let, nízkou váhu ani těhotenství", () => {
    expect(lossBlocked(person, 2026)).toBeUndefined();
    for (const bad of [{ birthYear: 2010 }, { weight: 50 }, { weight: undefined }, { states: ["tehotna" as const] }]) {
      const h: Health = { ...person, goal: "hubnout", ...bad };
      expect(lossBlocked(h, 2026)).toBeTruthy();
      expect(targetsFor(h, 2026).kcal).toBeUndefined();
    }
  });

  const targets = targetsFor(undefined, 2026);
  const exact = (daysAgo: number): Eat => ({
    at: at(daysAgo), name: "den", icon: "", g: 1, n: { kcal: 2000, ...targets.daily },
  });

  it("kdo jí přesně doporučení, drží se kolem 100 %", () => {
    const m = bodyModel(diary(Array.from({ length: 60 }, (_, i) => exact(i))), targets, NOW);
    for (const n of ["vitC", "iron", "b12", "calcium", "magnesium"] as const) expect(m.levels[n].share, n).toBeCloseTo(1, 1);
    expect(m.levels.b12.estimate).toBe(false);
  });

  it("začíná na 100 % jako odhad a nezapsaný den bary neshodí", () => {
    const empty = bodyModel(diary([]), targets, NOW);
    const firstDay = bodyModel(diary([exact(0)]), targets, NOW);
    for (const n of STOCK_NUTRIENTS) {
      expect(empty.levels[n].estimate, n).toBe(true);
      expect(firstDay.levels[n].estimate, n).toBe(true);
    }
    expect(empty.levels.iron.share).toBeGreaterThan(0.98);

    const gap = Array.from({ length: 30 }, (_, i) => exact(i)).filter((_, i) => i < 3 || i > 8);
    const m = bodyModel(diary(gap), targets, NOW);
    expect(m.incomplete.size).toBe(6);
    expect(m.levels.calcium.share).toBeGreaterThan(0.85);
    const honest = bodyModel(diary(gap, { days: Object.fromEntries([...m.incomplete].map((d) => [d, { complete: true }])) }), targets, NOW);
    expect(honest.levels.calcium.share).toBeLessThan(m.levels.calcium.share - 0.1);
  });

  it("megadávka nepřeteče strop a doplněk nad mezí se označí", () => {
    const pill = { name: "Hořčík", n: { magnesium: 400, vitC: 5000 }, from: "2026-12-01" };
    const eats = Array.from({ length: 15 }, (_, i) => exact(i));
    const m = bodyModel(diary(eats, { supplements: { p: pill } }), targets, NOW);
    expect(m.levels.vitC.share).toBeLessThanOrEqual(1.3);
    expect(m.levels.magnesium.over).toBe(true);
    const skipped = bodyModel(diary(eats, { supplements: { p: pill }, days: { "2026-12-16": { skipped: ["p"] } } }), targets, NOW);
    expect(skipped.levels.magnesium.over).toBe(false);
  });

  it("pozná, čeho je dnes málo, a doplní to z toho, co je doma", () => {
    const m = bodyModel(diary([{ ...exact(0), n: { ...targets.daily, vitC: 0 } }]), targets, NOW);
    const list = enoughOf(m, targets, true);
    expect(list).toHaveLength(STOCK_NUTRIENTS.length - 1);
    expect(list.filter((x) => !x.enough).map((x) => x.n)).toEqual(["vitC"]);

    const home = (id: string): Stock => ({ food: id, g: 500, place: "lednice", owner: null, by: "u", at: at(1) });
    const packs = packsOf({ a: home("sunka"), b: home("paprika") }, {}, {});
    expect(fromHome(list, packs, targets)).toMatchObject({ n: "vitC", packs: [{ key: "b" }] });
    expect(fromHome(list, packs.filter((p) => p.key === "a"), targets)).toBeUndefined();
  });

  it("přestřelená sobota se rozloží, ale ne pod spodní hranici", () => {
    const eats = [{ ...exact(1), n: { kcal: 3000 } }, { ...exact(2), n: { kcal: 3000 } }];
    expect(weekBudget(diary(eats), targets, new Set(), NOW)).toMatchObject({ today: (14000 - 6000) / 5, remaining: 8000 });
    const wild = [{ ...exact(1), n: { kcal: 9000 } }];
    expect(weekBudget(diary(wild), targets, new Set(), NOW)?.today).toBe(1500);
  });

  it("týdenní součty počítají dávky, uzeniny a ultrazpracované", () => {
    const w = weekWatch([eatRecord(food("pivo"), 500, at(1)), eatRecord(food("sunka"), 50, at(2)), eatRecord(food("pivo"), 500, at(9))], NOW);
    expect(w.drinks).toBeCloseTo(1.95, 1);
    expect(w.processedMeat).toBe(50);
    expect(w.upfShare).toBeGreaterThan(0);
  });
});

describe("kvalita", () => {
  const score = (id: string) => quality(food(id))?.score ?? -1;

  it("voda je nejlepší, pivo a uzeniny drží strop", () => {
    expect(score("voda")).toBe(100);
    expect(score("pivo")).toBeLessThanOrEqual(15);
    expect(score("sunka")).toBeLessThanOrEqual(40);
    expect(score("energy")).toBeLessThanOrEqual(30);
    expect(score("jablko")).toBeGreaterThanOrEqual(80);
    expect(score("cocka")).toBeGreaterThanOrEqual(80);
    expect(score("olej-olivovy")).toBeGreaterThan(score("maslo"));
    expect(score("chleb-celozrnny")).toBeGreaterThan(score("susenky"));
  });

  it("nealko pivo strop nemá", () => {
    const products: Record<string, Product> = { n: { name: "Nealko pivo", food: "pivo", alcohol: 0.4, nova: 3, n: { kcal: 24, sugar: 2.5, satfat: 0, salt: 0 } } };
    const q = quality(resolve(productRef("n"), products) as Item);
    expect(q?.score).toBeGreaterThan(15);
    expect(q?.reasons.map((r) => r.key)).not.toContain("alcohol");
  });

  it("éčka ubírají, skupina se počítá jednou a bez složení je skóre neúplné", () => {
    const ham = (additives?: string[]) =>
      quality(resolve(productRef("x"), { x: { name: "Šunka", food: "sunka", nova: 4, additives } }) as Item);
    expect(ham(["e250"])?.additives).toBe(70);
    expect(ham(["e250", "e249", "e450", "e451", "e300"])?.additives).toBe(60);
    expect(ham()?.incomplete).toBe(true);
    expect(ham([])?.incomplete).toBe(false);
  });

  it("každý důvod má zdroj a nejdřív jde to špatné", () => {
    for (const f of FOODS) {
      const reasons = quality(food(f.id))?.reasons ?? [];
      expect(reasons.length, f.id).toBeGreaterThan(0);
      expect(reasons.map((r) => Number(r.good)), f.id).toEqual(reasons.map((r) => Number(r.good)).sort());
      for (const r of reasons) expect(r.source[1]).toMatch(/^https:/);
    }
  });

  it("varuje před alergenem, a když složení neznáme, přizná to", () => {
    const h: Health = { consent: "x", allergens: ["gluten"] };
    expect(forYou(food("chleb"), h, 100)[0]).toMatchObject({ danger: true });
    const unknown = resolve(productRef("x"), { x: { name: "Něco" } }) as Item;
    expect(forYou(unknown, h, 100)[0].text).toMatch(/neznáme/);
    expect(forYou(food("jablko"), h, 100)).toEqual([]);
  });
});

describe("porce k nákupu", () => {
  const last: Price[] = [{ ref: "f:vejce", shop: "Lidl", czk: 54, g: 550, at: "2026-12-10", by: "u" }];
  it("počítá balení, jinak tolik co minule, a víc kusů ovoce jako kusy", () => {
    expect(portionOf({ ref: "p:1", packG: 1000 }, 2, [])).toEqual({ g: 1000, count: 2 });
    expect(portionOf({ ref: "f:vejce", unitG: 55 }, 1, last)).toEqual({ g: 550, count: 1 });
    expect(portionOf({ ref: "f:vejce", unitG: 55 }, 6, last)).toEqual({ g: 330, count: 1 });
    expect(portionOf({ ref: "f:ryze" }, 1, last)).toEqual({ g: undefined, count: 1 });
  });
});

describe("recepty", () => {
  const pantry = (stock: Record<string, Stock>, prices: Record<string, Price> = {}): Pantry =>
    ({ packs: usable(packsOf(stock, {}, {}), "u"), staples: ["sul", "pepr", "olej"], prices, products: {} });
  const s = (id: string, g: number, extra: Partial<Stock> = {}): Stock =>
    ({ food: id, g, place: "lednice", owner: null, by: "u", at: at(1), ...extra });

  it("všechny suroviny existují a porce dává rozumnou energii", () => {
    for (const [id, r] of Object.entries(RECIPE_BOOK)) {
      for (const i of r.ingredients) expect(foodById(i.food), `${id}: ${i.food}`).toBeDefined();
      const m = matchRecipe(id, r, pantry({}));
      expect(m.n.kcal, id).toBeGreaterThan(r.type === "svacina" ? 100 : 180);
      expect(m.n.kcal, id).toBeLessThan(1000);
      expect(m.n.salt, id).toBeLessThan(5);
    }
  });

  it("postup řekne, co s každou surovinou", () => {
    for (const [id, r] of Object.entries(RECIPE_BOOK)) {
      const steps = normalize(r.steps.join(" "));
      const said = (food: string) => {
        if (food === "sul") return /osol|soli/.test(steps);
        if (food === "pepr") return /pepr/.test(steps);
        const { name, syn, dept } = foodById(food) as Food;
        const words = [name, syn].flatMap((x) => normalize(x).split(" "));
        return words.some((x) => ` ${steps}`.includes(` ${x.slice(0, 3)}`)) || /vsechno dej/.test(steps) || (dept === "Ovoce a zelenina" && /ovoce|zeleninu/.test(steps));
      };
      expect(r.ingredients.map((i) => i.food).filter((x) => !said(x)), id).toEqual([]);
    }
  });

  const omelette = RECIPE_BOOK.omeleta;

  it("gouda nahradí eidam, cizí zásoba ne, nepovinná surovina nevadí", () => {
    expect(matchRecipe("o", omelette, pantry({ a: s("vejce", 550), b: s("gouda", 100) })).group).toBe(0);
    const foreign = matchRecipe("o", omelette, pantry({ a: s("vejce", 100), b: s("gouda", 100, { owner: "petr" }) }));
    expect(foreign.missing.map((m) => [m.food, m.state])).toEqual([["vejce", "low"], ["eidam", "missing"]]);
  });

  it("mluví o potravině, která doma opravdu je", () => {
    const m = matchRecipe("o", omelette, pantry({ a: s("vejce", 550), b: s("gouda", 100) }));
    expect(m.needs.find((n) => n.food === "eidam")?.item.food?.id).toBe("gouda");
  });

  it("dokoupit za počítá jen chybějící množství a přizná neznámé ceny", () => {
    const prices: Record<string, Price> = { p: { ref: "f:vejce", shop: "Lidl", czk: 50, g: 550, at: "2026-12-10", by: "u" } };
    const m = matchRecipe("o", omelette, pantry({ a: s("vejce", 55), b: s("eidam", 100, { paid: 20 }) }, prices));
    expect(m.toBuy).toEqual({ czk: expect.closeTo(10), rough: false });
    expect(matchRecipe("o", omelette, pantry({})).toBuy.rough).toBe(true);
  });

  it("nahoře je to, co jde uvařit a co se jinak zkazí", () => {
    const p = pantry({ a: s("vejce", 550), b: s("eidam", 100), c: s("banan", 240, { expires: "2026-12-16" }), d: s("vlocky", 500) });
    const sorted = Object.entries(RECIPE_BOOK).map(([id, r]) => matchRecipe(id, r, p)).sort(byUsefulness);
    expect(sorted.slice(0, 2).map((m) => m.id).sort()).toEqual(["bananove-livance", "omeleta"]);
  });

  it("uvařením ubude surovina a zbytek je jídlo po porcích se stejnými živinami", () => {
    const soup = RECIPE_BOOK["cockova-polevka"];
    const m = matchRecipe("c", soup, pantry({ a: s("cocka", 500), b: s("mrkev", 100) }));
    const done = cook(m, m.needs.map((x) => (x.optional ? 0 : x.g)), 4, 1, { owner: null }, "u", at(0));
    const get = <K extends keyof Kinds>(kind: K) => done.changes.filter((c: Change) => c.kind === kind).map((c) => c.data as Kinds[K]);
    expect(get("move").map((x) => [x.stock, x.g])).toEqual([["a", -250], ["b", -100]]);
    const products = { [done.dish ?? ""]: get("product")[0] };
    const dish = resolve(productRef(done.dish ?? ""), products) as Item;
    expect(get("stock")[0].g).toBeCloseTo(3 * done.portionG);
    expect(eatRecord(dish, done.portionG, at(0)).n.kcal).toBeCloseTo(m.n.kcal ?? 0, 0);
  });

  it("zbytek se šunkou se dál počítá jako uzenina", () => {
    const toast = RECIPE_BOOK["zapeceny-toust"];
    const m = matchRecipe("t", toast, pantry({}));
    const done = cook(m, m.needs.map((x) => (x.optional ? 0 : x.g)), 1, 0, { owner: null }, "u", at(0));
    const product = done.changes.find((c) => c.kind === "product")?.data as Product;
    const eaten = eatRecord(resolve(productRef("d"), { d: product }) as Item, done.portionG, at(0));
    expect(eaten.processedMeat).toBeCloseTo(30);
  });

  it("dieta a alergie vyřadí recept", () => {
    expect(dietConflict(omelette, { consent: "x", states: ["vegan"] })).toBeTruthy();
    expect(dietConflict(RECIPE_BOOK["kuskus-cizrna"], { consent: "x", states: ["vegan"] })).toBeUndefined();
    expect(dietConflict(RECIPE_BOOK["kuskus-cizrna"], { consent: "x", allergens: ["gluten"] })).toMatch(/lepek/);
  });
});

describe("sloučení se serverem", () => {
  const local = (row: Partial<Row>): Map<string, Row> =>
    new Map([["shop/a", { kind: "shop", key: "a", data: {} as Kinds["shop"], at: 1000, ...row }]]);
  const remote = (time: number, data: object | null) =>
    [{ kind: "shop", key: "a", data: data as Kinds["shop"], changed_at: new Date(time).toISOString() }];

  it("novější vyhrává, vlastní neodeslaná změna zůstává a náhrobek maže", () => {
    const rows = local({ dirty: true });
    expect(merge(rows, remote(900, null)).size).toBe(0);
    expect(rows.get("shop/a")?.dirty).toBe(true);
    expect([...merge(rows, remote(1100, null))]).toEqual(["shop"]);
    expect(rows.size).toBe(0);
    expect(merge(rows, [{ kind: "neznamy", key: "x", data: {} as Kinds["shop"], changed_at: at(0) }]).size).toBe(0);
  });
});
