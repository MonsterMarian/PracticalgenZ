"use client";

import { useMemo, useState } from "react";
import { ChefHat, Clock, Plus, SlidersHorizontal, X } from "lucide-react";
import { usualRef } from "@/components/app-actions";
import { addToList, newsChange, useApp } from "@/components/app-context";
import { Picture, Score, Tile } from "@/looks/klasik/food";
import { amountOf, EatPreview, ItemPicker, NutritionTable, QualityDetail, SearchBox, Warnings } from "@/looks/klasik/item-parts";
import { AmountRow, Button, Choice, Empty, Field, Group, IconButton, NumberField, PageHead, Pills, Section, Segments, Sheet, Stepper, Switch, Toggles } from "@/looks/klasik/ui";
import { thud } from "@/lib/feel";
import { normalize, type Food } from "@/lib/foods";
import { freshness } from "@/lib/fridge";
import { change, EQUIPMENT, foodRef, MEALS, newKey, type Change, type Equipment, type MealType, type Recipe } from "@/lib/model";
import { eatRecord, STOCK_NUTRIENTS, STOCKS, stockInText, weakest, type StockNutrient } from "@/lib/nutrition";
import { czk } from "@/lib/prices";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, cook, dietConflict, matchRecipe, type Cost, type Matched, type Need } from "@/lib/recipes";
import { commit } from "@/lib/store";
import { notify } from "@/lib/toast";

/** S čím člověk na recepty přišel: chce něco spotřebovat, nebo si něco doplnit. */
export interface Wish {
  food?: Food;
  nutrient?: StockNutrient;
}

const GROUPS = ["Uvaříš hned", "Chybí jedna nebo dvě věci", "Chce to nákup"];
const TYPES = [["all", "Vše"], ...Object.entries(MEALS)] as [MealType | "all", string][];

const costText = (cost: Cost) => (cost.rough && !cost.czk ? "cenu neznám" : `${cost.rough ? "asi " : ""}${czk(Math.round(cost.czk))}`);
const uses = (m: Matched, food: Food) => m.needs.some((x) => x.food === food.id || (food.group !== undefined && x.item.food?.group === food.group));
const mains = (m: Matched, count: number) => m.needs.filter((x) => !x.staple).slice(0, count);

export function RecipesScreen({ wish, onWish }: { wish?: Wish; onWish: (wish: Wish | undefined) => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<MealType | "all">("all");
  const [minutes, setMinutes] = useState(0);
  const [limit, setLimit] = useState<number>();
  const [limitKind, setLimitKind] = useState<"buy" | "portion">("buy");
  const [everything, setEverything] = useState(false);
  const [filters, setFilters] = useState(false);
  const [open, setOpen] = useState<string>();
  const [create, setCreate] = useState(false);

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
    .filter((m) => normalize([m.recipe.name, ...m.needs.map((x) => x.item.name)].join(" ")).includes(normalize(query)))
    .filter((m) => {
      const cost = limitKind === "buy" ? m.toBuy : m.portionCost;
      return limit === undefined || cost.rough || cost.czk <= limit;
    })
    .sort(nutrient ? (a, b) => (b.n[nutrient] ?? 0) - (a.n[nutrient] ?? 0) : byUsefulness);
  const active = [minutes, limit, everything].filter(Boolean).length;
  const ready = list.filter((m) => m.group === 0).length;
  const current = open ? book[open] : undefined;
  const rows = (some: Matched[]) => some.map((m) => <RecipeRow key={m.id} matched={m} nutrient={nutrient} onClick={() => setOpen(m.id)} />);
  const reset = () => {
    setQuery("");
    setType("all");
    setMinutes(0);
    setLimit(undefined);
    onWish(undefined);
  };

  return (
    <main className="page flex flex-col gap-4">
      <PageHead title="Recepty" hint={ready ? `${ready} uvaříš hned z toho, co máš doma` : "Podle toho, co máš doma"}>
        <IconButton label="Přidat vlastní recept" className="text-muted" onClick={() => setCreate(true)}><Plus size={22} /></IconButton>
      </PageHead>
      <div className="flex gap-2">
        <SearchBox value={query} onChange={setQuery} placeholder="Jídlo nebo surovina" />
        <IconButton label={active ? `Filtry, zapnuto: ${active}` : "Filtry"} className={`size-12 border ${active ? "border-accent text-accent" : "border-edge"}`} onClick={() => setFilters(true)}><SlidersHorizontal size={19} /></IconButton>
      </div>
      <Pills label="Druh jídla" options={TYPES} value={type} onChange={setType} />
      {wish ? (
        <div className="flex items-center gap-2 rounded-2xl bg-accent-soft py-1.5 pl-4 pr-1.5">
          <p className="flex-1 leading-snug">{food ? <>Z čeho vaříš: <strong className="font-semibold">{food.name.toLowerCase()}</strong></> : <>Co doplní: <strong className="font-semibold">{nutrient && stockInText(nutrient)}</strong></>}</p>
          <IconButton label="Zrušit výběr" onClick={() => onWish(undefined)}><X size={20} /></IconButton>
        </div>
      ) : null}

      {nutrient ? (list.length ? <Group>{rows(list)}</Group> : null) : GROUPS.map((name, group) => {
        const some = list.filter((m) => m.group === group);
        return some.length ? <Group key={name} title={name} note={some.length}>{rows(some)}</Group> : null;
      })}
      {list.length ? null : (
        <Empty icon={ChefHat} title="Nic nesedí" action={<div className="flex flex-wrap justify-center gap-2"><Button look="soft" onClick={reset}>Zrušit filtry</Button><Button onClick={() => setCreate(true)}>Přidat recept</Button></div>}>
          Povol čas nebo cenu, nebo si zapiš vlastní recept.
        </Empty>
      )}

      {filters ? (
        <Sheet title="Filtry" onClose={() => setFilters(false)} footer={<Button className="flex-1" onClick={() => setFilters(false)}>Ukázat recepty ({list.length})</Button>}>
          <div><p className="mb-2 font-medium">Čas</p><Choice label="Čas" options={[[0, "Nespěchám"], [10, "do 10 min"], [20, "do 20 min"], [30, "do 30 min"]]} value={minutes} onChange={setMinutes} /></div>
          <div className="flex flex-col gap-3">
            <p className="font-medium">Cena</p>
            <Segments label="Co nesmí stát moc" options={[["buy", "Dokoupení"], ["portion", "Jedna porce"]]} value={limitKind} onChange={setLimitKind} />
            <NumberField label="Nejvýš" unit="Kč" value={limit} onChange={setLimit} />
          </div>
          <Field label="Co chceš doplnit">
            <select className="field" value={nutrient ?? ""} onChange={(e) => onWish(e.target.value ? { nutrient: e.target.value as StockNutrient } : undefined)}>
              <option value="">Cokoli</option>
              {STOCK_NUTRIENTS.filter((n) => n !== "water").map((n) => <option key={n} value={n}>{STOCKS[n].name}</option>)}
            </select>
          </Field>
          {hiddenCount ? <div className="card"><Switch label="Ukázat i to, co mi nesedí" hint={`Kvůli dietě nebo vybavení skrývám: ${hiddenCount}`} checked={everything} onChange={setEverything} /></div> : null}
        </Sheet>
      ) : null}
      {open && current ? <RecipeSheet key={open} id={open} recipe={current} weak={weak} onClose={() => setOpen(undefined)} /> : null}
      {create ? <RecipeForm onClose={() => setCreate(false)} /> : null}
    </main>
  );
}

const names = (list: Need[]) => list.slice(0, 2).map((x) => x.item.name.toLowerCase()).join(", ") + (list.length > 2 ? ` a ${list.length - 2} další` : "");

function useStatus(m: Matched, nutrient?: StockNutrient): [string, string] {
  const { targets, now } = useApp();
  if (nutrient) return [`V porci ${Math.round(((m.n[nutrient] ?? 0) / targets.daily[nutrient]) * 100)} % denní dávky`, "text-muted"];
  if (m.missing.length) return [`Chybí ${names(m.missing)}`, "text-muted"];
  const ends = m.needs.flatMap((x) => (x.staple ? [] : x.packs)).find((p) => freshness(p.expires, now));
  return ends ? [`Zachrání, co končí: ${(ends.item.food?.name ?? ends.item.name).toLowerCase()}`, "text-warn"] : ["Máš všechno doma", "text-accent"];
}

/** Čtyři hlavní suroviny místo fotky jídla. Co chybí, je vybledlé. */
function Ingredients({ matched }: { matched: Matched }) {
  return (
    <span aria-hidden className="grid size-16 shrink-0 grid-cols-2 place-items-center gap-0.5 rounded-xl bg-control p-1.5">
      {mains(matched, 4).map((x) => <Picture key={x.food} item={x.item} className={`size-6 ${x.state === "missing" ? "opacity-30 grayscale" : ""}`} />)}
    </span>
  );
}

function RecipeRow({ matched: m, nutrient, onClick }: { matched: Matched; nutrient?: StockNutrient; onClick: () => void }) {
  const [status, tone] = useStatus(m, nutrient);
  return (
    <button type="button" onClick={onClick} className="row flex w-full items-center gap-3 p-3 text-left">
      <Ingredients matched={m} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug">{m.recipe.name}</span>
        <span className={`block text-sm leading-snug ${tone}`}>{status}</span>
        <span className="mt-1 flex items-center gap-1 text-sm leading-none text-muted"><Clock size={14} /> {m.recipe.minutes} min <span className="ml-2 tabular-nums">{costText(m.portionCost)}</span></span>
      </span>
    </button>
  );
}

const STATES = { have: ["mám", "text-accent"], low: ["mám málo", "text-warn"], missing: ["chybí", "text-danger"] } as const;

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
      full title={recipe.name} onClose={onClose}
      hint={`${recipe.minutes} min, ${recipe.equipment.length ? recipe.equipment.map((e) => EQUIPMENT[e].toLowerCase()).join(", ") : "bez vaření"}`}
      footer={<Button className="flex-1" onClick={() => setCooking(true)}><ChefHat size={20} /> Mám uvařeno</Button>}
    >
      {conflict ? <p className="rounded-xl bg-danger-soft px-4 py-3 font-medium text-danger">Pozor: {conflict}.</p> : null}
      <Warnings item={m.mix} portion={m.portionG} />
      <dl className="grid grid-cols-2 gap-3">
        <div className="card p-4"><dt className="text-sm text-muted">Porce vyjde na</dt><dd className="mt-1 text-xl font-bold tracking-tight tabular-nums">{costText(m.portionCost)}</dd></div>
        <div className="card p-4"><dt className="text-sm text-muted">Dokoupit za</dt><dd className="mt-1 text-xl font-bold tracking-tight tabular-nums">{missing.length ? costText(m.toBuy) : "nic"}</dd></div>
      </dl>
      <section className="flex flex-col gap-3">
        <Stepper label="Počet porcí" value={servings} onChange={setServings} />
        <ul className="card divide-y">
          {m.needs.map((x) => (
            <li key={x.food} className="flex items-center gap-3 px-3 py-2">
              <Tile item={x.item} faded={x.state === "missing"} className="size-11" />
              <span className="flex-1 leading-snug"><span className="font-medium">{x.item.name}</span>{x.optional ? <span className="text-sm text-muted"> (nemusí být)</span> : null}<span className="block text-sm tabular-nums text-muted">{amountOf(x.item, x.g)}</span></span>
              <span className={`text-right text-sm font-medium ${STATES[x.state][1]}`}>
                {x.packs.some((p) => freshness(p.expires, app.now)?.label === "prošlé") ? "prošlé, zkontroluj" : STATES[x.state][0]}
              </span>
            </li>
          ))}
        </ul>
        {missing.length ? (
          <Button
            look="soft"
            onClick={() => notify("Chybějící věci jsou na seznamu.", commit(missing.map((x) => addToList(app, usualRef(app, x), { g: Math.ceil(x.g - x.have) }))))}
          >
            <Plus size={19} /> Přidat chybějící na seznam
          </Button>
        ) : null}
      </section>
      <section>
        <h3 className="text-lg font-semibold">Postup</h3>
        <ol className="mt-3 flex flex-col gap-4">
          {recipe.steps.map((s, i) => <li key={s} className="flex gap-3.5 text-[1.0625rem] leading-relaxed"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold tabular-nums text-accent">{i + 1}</span>{s}</li>)}
        </ol>
      </section>
      <section className="flex flex-col gap-3"><h3 className="text-lg font-semibold">Co ti dá jedna porce</h3><EatPreview n={m.n} /></section>
      <Group>
        <Section title="Živiny na porci"><NutritionTable n={m.n} /></Section>
        {m.quality && !app.settings.hideQuality ? <Section title="Hodnocení" note={<Score quality={m.quality} />}><QualityDetail quality={m.quality} /></Section> : null}
      </Group>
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
    <Sheet title="Dobrou chuť" hint="Odečtu to ze zásob. Co v tom nebylo, dej na nulu." onClose={onClose} footer={<Button className="flex-1" disabled={!amounts.some(Boolean)} onClick={save}>Zapsat a odečíst</Button>}>
      <ul className="card divide-y">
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
        <div>
          <p className="mb-2 font-medium">Zbylo porcí: {left}</p>
          <Choice
            label="Co se zbytkem" value={rest} onChange={setRest}
            options={app.shared ? [["shared", "Do lednice pro všechny"], ["mine", "Do lednice, moje"], ["gone", "Snědl někdo jiný"]] : [["shared", "Do lednice"], ["gone", "Snědl někdo jiný"]]}
          />
        </div>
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
  const ready = name.trim() && parts.length && parts.every((p) => p.g) && steps.trim();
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
    <Sheet full title="Vlastní recept" onClose={onClose} footer={<Button className="flex-1" disabled={!ready} onClick={save}>Uložit recept</Button>}>
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Stepper label="Počet porcí" value={servings} onChange={setServings} />
      <NumberField label="Čas" unit="min" value={minutes} onChange={setMinutes} />
      <div><p className="mb-2 font-medium">Druh jídla</p><Choice label="Druh jídla" options={Object.entries(MEALS) as [MealType, string][]} value={type} onChange={setType} /></div>
      <div><p className="mb-2 font-medium">Vybavení</p><Toggles label="Vybavení" options={Object.entries(EQUIPMENT) as [Equipment, string][]} value={equipment} onChange={setEquipment} /></div>
      {parts.length ? (
        <ul className="card divide-y">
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
      <Button look="soft" onClick={() => setPicker(true)}><Plus size={19} /> Přidat surovinu</Button>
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
