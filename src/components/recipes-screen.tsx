"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { addToList, newsChange, useApp } from "@/components/app-context";
import { amountOf, EatPreview, ItemPicker, NutritionTable, QualityDetail, SearchBox, Warnings } from "@/components/item-parts";
import { Pan, type Ware } from "@/components/pile";
import { Lettering, Picture, Price, Score } from "@/components/sticker";
import { AmountRow, Button, Choice, Field, IconButton, notify, NumberField, Section, Segments, Sheet, Stepper, Switch, Toggles } from "@/components/ui";
import { lift, thud, tick } from "@/lib/feel";
import { normalize, type Food } from "@/lib/foods";
import { freshness } from "@/lib/fridge";
import {
  change, EQUIPMENT, foodRef, MEALS, newKey, productRef, type Change, type Equipment, type MealType, type Recipe,
} from "@/lib/model";
import { eatRecord, STOCK_NUTRIENTS, STOCKS, weakest, type StockNutrient } from "@/lib/nutrition";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, cook, dietConflict, matchRecipe, type Cost, type Matched, type Need } from "@/lib/recipes";
import { commit } from "@/lib/store";

/** S čím člověk na recepty přišel: chce něco spotřebovat, nebo si něco doplnit. */
export interface Wish {
  food?: Food;
  nutrient?: StockNutrient;
}

const GROUPS = ["Uvaříš hned", "Chybí jedna nebo dvě věci", "Chce to nákup"];
const TYPES = [["all", "Vše"], ...Object.entries(MEALS)] as [MealType | "all", string][];

function CostPrice({ cost, className }: { cost: Cost; className?: string }) {
  if (cost.rough && !cost.czk) return <span>cenu neznám</span>;
  return <span className="inline-flex items-end gap-1">{cost.rough ? <span className="leading-none">asi</span> : null}<Price value={Math.round(cost.czk)} className={className} /></span>;
}

const wareOf = ({ equipment }: Recipe): Ware => (equipment.includes("trouba") ? "tray" : equipment.includes("plotynka") ? "pan" : "plate");
const onWare = (m: Matched) => m.needs.filter((x) => !x.staple).slice(0, 8).map((x) => ({ id: x.food, item: x.item, blank: x.state === "missing" }));
const uses = (m: Matched, food: Food) => m.needs.some((x) => x.food === food.id || (food.group !== undefined && x.item.food?.group === food.group));

/** Jedno jídlo na obrazovku. Přejetím nahoru přijde další, nejužitečnější je první. */
export function RecipesScreen({ wish, onWish }: { wish?: Wish; onWish: (wish: Wish | undefined) => void }) {
  const app = useApp();
  const root = useRef<HTMLElement>(null);
  const [type, setType] = useState<MealType | "all">("all");
  const [minutes, setMinutes] = useState(0);
  const [limit, setLimit] = useState<number>();
  const [limitKind, setLimitKind] = useState<"buy" | "portion">("buy");
  const [everything, setEverything] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string>();
  const [create, setCreate] = useState(false);
  useEffect(() => {
    root.current?.closest(".place")?.scrollTo({ top: 0 });
  }, [type, minutes, limit, limitKind, everything, wish]);

  const { nutrient, food } = wish ?? {};
  const book = useMemo<Record<string, Recipe>>(() => ({ ...RECIPE_BOOK, ...app.state.recipe }), [app.state.recipe]);
  const weak = nutrient ?? weakest(app.model, 1)[0];
  const matched = useMemo(
    () => Object.entries(book).map(([id, r]) => matchRecipe(id, r, app.pantry, r.servings, weak, app.targets)),
    [book, app.pantry, weak, app.targets],
  );
  const health = app.state.health.profile;
  const hidden = (m: Matched) =>
    Boolean(dietConflict(m.recipe, health)) || m.recipe.equipment.some((e) => !app.house.equipment.includes(e));
  const hiddenCount = matched.filter(hidden).length;
  const list = matched
    .filter((m) => everything || !hidden(m))
    .filter((m) => type === "all" || m.recipe.type === type)
    .filter((m) => !minutes || m.recipe.minutes <= minutes)
    .filter((m) => !food || uses(m, food))
    .filter((m) => {
      const cost = limitKind === "buy" ? m.toBuy : m.portionCost;
      return limit === undefined || cost.rough || cost.czk <= limit;
    })
    .sort(nutrient ? (a, b) => (b.n[nutrient] ?? 0) - (a.n[nutrient] ?? 0) : byUsefulness);
  const active = [minutes, limit, everything].filter(Boolean).length;
  const current = open ? book[open] : undefined;
  const reset = () => {
    setType("all");
    setMinutes(0);
    setLimit(undefined);
    onWish(undefined);
  };

  return (
    <main ref={root}>
      <h1 className="sr-only">Uvařit</h1>
      <div className="sticky top-0 z-10 h-0">
        <div className="mx-auto flex max-w-[34rem] flex-col items-start gap-2 pl-5 pr-5 pt-[calc(0.875rem+var(--safe-top))]">
          <div className="flex w-full items-center gap-3">
            <div role="group" aria-label="Druh jídla" className="-ml-2 flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
              {TYPES.map(([id, name]) => (
                <button
                  key={id} type="button" aria-pressed={type === id} className={`min-h-12 shrink-0 px-2 font-bold ${type === id ? "underline decoration-3 underline-offset-6" : ""}`}
                  onClick={() => {
                    tick();
                    setType(id);
                  }}
                >
                  {name.split(" ")[0]}
                </button>
              ))}
            </div>
            <IconButton label={active ? `Všechny recepty, filtrů zapnuto: ${active}` : "Všechny recepty"} className={active ? "bg-ink text-field" : "bg-control"} onClick={() => setAll(true)}><Search size={22} strokeWidth={3} /></IconButton>
          </div>
          {wish ? (
            <button type="button" onClick={() => onWish(undefined)} aria-label={`Zrušit výběr: ${food?.name ?? (nutrient && STOCKS[nutrient].name)}`} className="press pop flag flex min-h-11 items-center gap-2 pl-4 pr-3 font-bold">
              {food?.name ?? (nutrient && STOCKS[nutrient].name)} <X size={18} strokeWidth={3.5} />
            </button>
          ) : null}
        </div>
      </div>

      <ul className="feed">
        {list.map((m) => <Slide key={m.id}><Course matched={m} nutrient={nutrient} onOpen={() => setOpen(m.id)} /></Slide>)}
        <Slide>
          <div className="mx-auto flex h-full max-w-[34rem] flex-col justify-center gap-6 px-5 pb-[var(--nav)]">
            <Lettering as="h2" text={list.length ? "Nic z toho?" : "Nic nesedí"} tall={0.36} />
            <p className="text-lg leading-snug">{list.length ? "Zapiš si vlastní recept. Příště ho nabídnu podle toho, co máš doma." : "Takový recept neznám. Zkus povolit čas nebo cenu, nebo si zapiš vlastní."}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setCreate(true)}>Přidat recept</Button>
              {list.length ? null : <Button look="soft" onClick={reset}>Zrušit filtry</Button>}
            </div>
          </div>
        </Slide>
      </ul>

      {all ? (
        <AllSheet list={list} nutrient={nutrient} onClose={() => setAll(false)} onOpen={setOpen} onCreate={() => setCreate(true)}>
          <Section title="Čas, cena a co doplnit" note={active || nutrient ? "Zapnuto" : "Bez omezení"}>
            <Choice label="Čas" options={[[0, "Nespěchám"], [10, "do 10 min"], [20, "do 20 min"], [30, "do 30 min"]]} value={minutes} onChange={setMinutes} />
            <Segments label="Co nesmí stát moc" options={[["buy", "Dokoupení"], ["portion", "Jedna porce"]]} value={limitKind} onChange={setLimitKind} />
            <NumberField label="Nejvýš" unit="Kč" value={limit} onChange={setLimit} />
            <Field label="Co chceš doplnit">
              <select className="field" value={nutrient ?? ""} onChange={(e) => onWish(e.target.value ? { nutrient: e.target.value as StockNutrient } : undefined)}>
                <option value="">Cokoli</option>
                {STOCK_NUTRIENTS.filter((n) => n !== "water").map((n) => <option key={n} value={n}>{STOCKS[n].name}</option>)}
              </select>
            </Field>
            {hiddenCount ? <Switch label="Ukázat i to, co mi nesedí" hint={`Kvůli dietě nebo vybavení skrývám: ${hiddenCount}`} checked={everything} onChange={setEverything} /> : null}
          </Section>
        </AllSheet>
      ) : null}
      {open && current ? <RecipeSheet key={open} id={open} recipe={current} weak={weak} onClose={() => setOpen(undefined)} /> : null}
      {create ? <RecipeForm onClose={() => setCreate(false)} /> : null}
    </main>
  );
}

/** Obsah vzniká až chvíli předtím, než na obrazovku přijede. */
function Slide({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root: ref.current?.closest(".place"), rootMargin: "110% 0px" });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <li ref={ref}>{near ? children : null}</li>;
}

function useStatus(m: Matched, nutrient?: StockNutrient): string {
  const { targets, now } = useApp();
  const names = (list: Need[]) => list.slice(0, 2).map((x) => x.item.name.toLowerCase()).join(", ") + (list.length > 2 ? ` a ${list.length - 2} další` : "");
  if (nutrient) return `V porci ${Math.round(((m.n[nutrient] ?? 0) / targets.daily[nutrient]) * 100)} % denní dávky`;
  if (m.missing.length) return `Chybí ${names(m.missing)}`;
  const ends = m.needs.flatMap((x) => (x.staple ? [] : x.packs)).find((p) => freshness(p.expires, now));
  return ends ? `Zachrání, co končí: ${(ends.item.food?.name ?? ends.item.name).toLowerCase()}` : "Máš všechno doma";
}

function Course({ matched: m, nutrient, onOpen }: { matched: Matched; nutrient?: StockNutrient; onOpen: () => void }) {
  const status = useStatus(m, nutrient);
  const root = useRef<HTMLElement>(null);
  const open = () => root.current && lift(root.current, onOpen);
  return (
    <article ref={root} className="mx-auto flex h-full max-w-[34rem] flex-col px-5 pb-[calc(var(--nav)+1.5rem+var(--safe-bottom))] pt-[calc(4.75rem+var(--safe-top))]">
      <div className="grid min-h-0 flex-1 place-items-center [container-type:size]" onClick={open}><Pan ware={wareOf(m.recipe)} things={onWare(m)} className="w-[min(100cqw,100cqh)]" /></div>
      <p className="mb-4 mt-5 text-lg font-bold leading-tight">{status}</p>
      <Lettering as="h2" text={m.recipe.name} tall={0.3} most={2} />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-end gap-4 whitespace-nowrap"><span className="display text-[1.75rem] leading-none">{m.recipe.minutes} min</span><CostPrice cost={m.portionCost} className="text-[1.75rem]" /></p>
        <Button className="px-8" onClick={open}>Uvařit</Button>
      </div>
    </article>
  );
}

function AllSheet({ list, nutrient, onClose, onOpen, onCreate, children }: {
  list: Matched[]; nutrient?: StockNutrient; onClose: () => void; onOpen: (id: string) => void; onCreate: () => void; children: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const found = list.filter((m) => normalize([m.recipe.name, ...m.needs.map((x) => x.item.name)].join(" ")).includes(normalize(query)));
  const rows = (some: Matched[]) => <ul className="divide-y">{some.map((m) => <li key={m.id}><RecipeRow matched={m} nutrient={nutrient} onClick={() => onOpen(m.id)} /></li>)}</ul>;
  return (
    <Sheet title="Všechny recepty" onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} placeholder="Jídlo nebo surovina" />
      <div className="border-b-2">{children}</div>
      {nutrient ? rows(found) : GROUPS.map((name, group) => {
        const some = found.filter((m) => m.group === group);
        return some.length ? <section key={name}><h3 className="wide mb-1 text-xl">{name}</h3>{rows(some)}</section> : null;
      })}
      {found.length ? null : <p className="py-4 text-center">Nic takového neznám.</p>}
      <Button look="soft" onClick={onCreate}>Přidat vlastní recept</Button>
    </Sheet>
  );
}

function RecipeRow({ matched: m, nutrient, onClick }: { matched: Matched; nutrient?: StockNutrient; onClick: () => void }) {
  const status = useStatus(m, nutrient);
  return (
    <button type="button" onClick={onClick} className="press flex w-full items-center gap-3 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="display block text-2xl">{m.recipe.name}</span>
        <span className="mt-1 block leading-snug text-muted">{status}</span>
      </span>
      <span className="flex flex-col items-end gap-1.5"><CostPrice cost={m.portionCost} className="text-2xl" /><span className="leading-none text-muted">{m.recipe.minutes} min</span></span>
    </button>
  );
}

const STATES = { have: ["mám", "text-good"], low: ["mám málo", "text-warn"], missing: ["chybí", "text-danger"] } as const;

function RecipeSheet({ id, recipe, weak, onClose }: { id: string; recipe: Recipe; weak?: StockNutrient; onClose: () => void }) {
  const app = useApp();
  const [servings, setServings] = useState(recipe.servings);
  const [cooking, setCooking] = useState(false);
  const m = useMemo(() => matchRecipe(id, recipe, app.pantry, servings, weak, app.targets), [id, recipe, app.pantry, servings, weak, app.targets]);
  const conflict = dietConflict(recipe, app.state.health.profile);
  const missing = m.needs.filter((x) => x.state !== "have" && !x.optional);
  const own = id in app.state.recipe;
  return (
    <Sheet
      title={recipe.name} onClose={onClose} sticker={<Pan ware="plate" things={onWare(m)} className="w-56" />}
      footer={<Button className="flex-1" onClick={() => setCooking(true)}>Mám uvařeno</Button>}
    >
      <div>
        <Lettering text={recipe.name} tall={0.24} most={2} />
        <p className="mt-3 text-lg">{recipe.minutes} minut, {recipe.equipment.length ? recipe.equipment.map((e) => EQUIPMENT[e].toLowerCase()).join(", ") : "bez vaření"}</p>
      </div>
      {conflict ? <p className="-mx-5 bg-danger-fill px-5 py-3.5 font-bold text-white">Pozor: {conflict}.</p> : null}
      <Warnings item={m.mix} portion={m.portionG} />
      <dl className="flex gap-6">
        <div className="flex-1"><dt className="font-semibold">Porce vyjde na</dt><dd className="mt-1.5"><CostPrice cost={m.portionCost} className="text-5xl font-black" /></dd></div>
        <div className="flex-1"><dt className="font-semibold">Dokoupit za</dt><dd className="mt-1.5">{missing.length ? <CostPrice cost={m.toBuy} className="text-5xl font-black" /> : <span className="display text-5xl font-black leading-none">nic</span>}</dd></div>
      </dl>
      <section>
        <Stepper label="Počet porcí" value={servings} onChange={setServings} />
        <ul className="mt-4 divide-y border-y">
          {m.needs.map((x) => (
            <li key={x.food} className="flex items-center gap-3 py-1.5">
              <Picture item={x.item} blank={x.state === "missing"} className="-ml-1 size-15" />
              <span className="flex-1 leading-tight"><span className="text-lg font-bold">{x.item.name}</span>{x.optional ? <span className="text-muted"> (nemusí být)</span> : null}<span className="block tabular-nums text-muted">{amountOf(x.item, x.g)}</span></span>
              <span className={`text-right font-bold ${STATES[x.state][1]}`}>
                {x.packs.some((p) => freshness(p.expires, app.now)?.label === "prošlé") ? "prošlé, zkontroluj" : STATES[x.state][0]}
              </span>
            </li>
          ))}
        </ul>
        {missing.length ? (
          <Button
            look="soft" className="mt-4 w-full"
            onClick={() => notify("Chybějící věci jsou na seznamu.", commit(missing.map((x) => addToList(app, usualRef(app.state.stock, app.state.product, x), { g: Math.ceil(x.g - x.have) }))))}
          >
            Přidat chybějící na seznam
          </Button>
        ) : null}
      </section>
      <section>
        <h3 className="wide text-xl">Postup</h3>
        <ol className="mt-4 flex flex-col gap-6">
          {recipe.steps.map((s, i) => <li key={s} className="flex gap-4 text-xl font-semibold leading-snug"><span aria-hidden className="display w-8 shrink-0 text-5xl font-black leading-[0.8]">{i + 1}</span>{s}</li>)}
        </ol>
      </section>
      <section className="flex flex-col gap-4"><h3 className="wide text-xl">Co ti dá jedna porce</h3><EatPreview n={m.n} /></section>
      <div className="border-b-2">
        <Section title="Živiny na porci"><NutritionTable n={m.n} /></Section>
        {m.quality && !app.settings.hideQuality ? (
          <Section title={<span className="flex items-center gap-3.5">Hodnocení <Score quality={m.quality} className="text-lg" /></span>}><QualityDetail quality={m.quality} /></Section>
        ) : null}
      </div>
      {own ? (
        <Button
          look="danger"
          onClick={() => {
            notify("Recept je smazaný.", commit([change("recipe", id, null)]));
            onClose();
          }}
        >
          Smazat recept
        </Button>
      ) : null}
      {cooking ? <CookSheet matched={m} servings={servings} onClose={() => setCooking(false)} onDone={onClose} /> : null}
    </Sheet>
  );
}

/** Na seznam jde rovnou výrobek, který domácnost obvykle kupuje. */
function usualRef(stock: ReturnType<typeof useApp>["state"]["stock"], products: ReturnType<typeof useApp>["state"]["product"], need: Need) {
  const food = need.item.food?.id ?? need.food;
  const last = Object.values(stock)
    .filter((s) => s.product && !products[s.product]?.dish && products[s.product]?.food === food)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  return last?.product ? productRef(last.product) : foodRef(food);
}

function CookSheet({ matched: m, servings, onClose, onDone }: { matched: Matched; servings: number; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  // Nepovinné, co doma není, v hrnci asi nebylo.
  const [amounts, setAmounts] = useState<(number | undefined)[]>(() => m.needs.map((x) => (x.optional && x.state !== "have" ? 0 : Math.round(x.g * 10) / 10)));
  const [eaten, setEaten] = useState(1);
  const [rest, setRest] = useState<"shared" | "mine" | "gone">(app.shared && app.house.own === "mine" ? "mine" : "shared");
  const left = servings - eaten;
  const save = () => {
    const at = new Date().toISOString();
    const done = cook(m, amounts.map((a) => a ?? 0), servings, eaten, rest === "gone" ? null : { owner: rest === "mine" ? app.uid : null }, app.uid, at);
    const changes: Change[] = [...done.changes];
    if (eaten) changes.push(change("eat", newKey(), { ...eatRecord(done.mix, eaten * done.portionG, at), ref: undefined }));
    if (left > 0 && rest === "shared") changes.push(...newsChange(app, `Uvařeno: ${m.recipe.name}. Zbylo porcí: ${left}, vezmi si.`));
    thud();
    notify(`${m.recipe.name}: zapsáno, suroviny jsou odečtené.`, commit(changes));
    onDone();
  };
  return (
    <Sheet title="Dobrou chuť" onClose={onClose} footer={<Button className="flex-1" disabled={!amounts.some(Boolean)} onClick={save}>Zapsat a odečíst</Button>}>
      <p>Odečtu to ze zásob. Uprav, čeho bylo víc nebo míň. Co v tom nebylo, dej na nulu.</p>
      <ul className="-my-2">
        {m.needs.map((x, i) => (
          <AmountRow
            key={x.food} item={x.item} name={x.packs[0]?.item.name} value={amounts[i]}
            onChange={(g) => setAmounts(amounts.map((a, j) => (j === i ? g : a)))}
            hint={x.staple && !x.packs.length ? undefined : x.have ? `doma ${amountOf(x.item, x.have)}` : "doma není"}
          />
        ))}
      </ul>
      <Stepper label="Kolik porcí sním teď" value={eaten} onChange={(v) => setEaten(Math.min(v, servings))} min={0} />
      {left > 0 ? (
        <>
          <p className="-mb-3 text-lg font-bold">Zbylo porcí: {left}</p>
          <Choice
            label="Co se zbytkem" value={rest} onChange={setRest}
            options={app.shared ? [["shared", "Do lednice pro všechny"], ["mine", "Do lednice, moje"], ["gone", "Snědl někdo jiný"]] : [["shared", "Do lednice"], ["gone", "Snědl někdo jiný"]]}
          />
        </>
      ) : null}
    </Sheet>
  );
}

function RecipeForm({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [name, setName] = useState("");
  const [servings, setServings] = useState(2);
  const [minutes, setMinutes] = useState<number | undefined>(30);
  const [type, setType] = useState<MealType>("hlavni");
  const [equipment, setEquipment] = useState<Equipment[]>(["plotynka"]);
  const [parts, setParts] = useState<{ food: string; g: number | undefined }[]>([]);
  const [steps, setSteps] = useState("");
  const [picker, setPicker] = useState(false);
  const ready = name.trim() && parts.length && parts.every((p) => p.g);
  const save = () => {
    commit([change("recipe", newKey(), {
      name: name.trim(), servings, minutes: minutes ?? 0, type, equipment,
      ingredients: parts.map((p) => ({ food: p.food, g: p.g ?? 0 })),
      steps: steps.split("\n").map((s) => s.trim()).filter(Boolean),
    })]);
    notify("Recept je uložený.");
    onClose();
  };
  return (
    <Sheet title="Vlastní recept" onClose={onClose} footer={<Button className="flex-1" disabled={!ready} onClick={save}>Uložit recept</Button>}>
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Stepper label="Počet porcí" value={servings} onChange={setServings} />
      <NumberField label="Čas" unit="min" value={minutes} onChange={setMinutes} />
      <Choice label="Druh jídla" options={Object.entries(MEALS) as [MealType, string][]} value={type} onChange={setType} />
      <Toggles label="Vybavení" options={Object.entries(EQUIPMENT) as [Equipment, string][]} value={equipment} onChange={setEquipment} />
      {parts.length ? (
        <ul>
          {parts.map((p) => {
            const item = app.item(foodRef(p.food));
            return item ? (
              <AmountRow
                key={p.food} item={item} value={p.g} hint={item.unitG ? `1 ks = ${item.unitG} g` : undefined}
                onChange={(g) => setParts(parts.map((x) => (x === p ? { ...x, g } : x)))} onRemove={() => setParts(parts.filter((x) => x !== p))}
              />
            ) : null;
          })}
        </ul>
      ) : null}
      <Button look="soft" onClick={() => setPicker(true)}>Přidat surovinu</Button>
      <Field label="Postup" hint="Každý krok na nový řádek."><textarea className="field h-32 py-3" value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
      {picker ? (
        <ItemPicker
          title="Surovina" productsToo={false} onClose={() => setPicker(false)}
          onPick={(ref) => {
            const food = ref.slice(2);
            if (!parts.some((p) => p.food === food)) setParts([...parts, { food, g: app.item(ref)?.unitG ?? 100 }]);
            setPicker(false);
          }}
        />
      ) : null}
    </Sheet>
  );
}
