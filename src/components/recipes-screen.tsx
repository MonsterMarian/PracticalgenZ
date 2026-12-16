"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { addToList, newsChange, useApp } from "@/components/app-context";
import { amountOf, EatPreview, ItemPicker, NutritionTable, QualityDetail, Warnings } from "@/components/item-parts";
import { Button, Choice, Field, notify, NumberField, Picture, QualityBadge, Section, Sheet, Stepper, Toggles } from "@/components/ui";
import { freshness } from "@/lib/fridge";
import {
  change, EQUIPMENT, foodRef, MEALS, newKey, productRef, type Change, type Equipment, type MealType, type Recipe,
} from "@/lib/model";
import { eatRecord, STOCK_NUTRIENTS, STOCKS, weakest, type StockNutrient } from "@/lib/nutrition";
import { czk } from "@/lib/prices";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, cook, dietConflict, matchRecipe, type Cost, type Matched, type Need } from "@/lib/recipes";
import { commit } from "@/lib/store";

const GROUPS = ["Mám všechno", "Chybí jedna nebo dvě věci", "Ostatní"];
const price = (c: Cost) => (c.rough ? (c.czk ? `~ ${czk(c.czk)}` : undefined) : czk(c.czk));

export function RecipesScreen({ fill, onFill }: { fill?: StockNutrient; onFill: (n: StockNutrient | undefined) => void }) {
  const app = useApp();
  const [type, setType] = useState<MealType | "all">("all");
  const [minutes, setMinutes] = useState(0);
  const [limit, setLimit] = useState<number>();
  const [limitKind, setLimitKind] = useState<"buy" | "portion">("buy");
  const [everything, setEverything] = useState(false);
  const [open, setOpen] = useState<string>();
  const [create, setCreate] = useState(false);

  const book = useMemo<Record<string, Recipe>>(() => ({ ...RECIPE_BOOK, ...app.state.recipe }), [app.state.recipe]);
  const weak = fill ?? weakest(app.model, 1)[0];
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
    .filter((m) => {
      const cost = limitKind === "buy" ? m.toBuy : m.portionCost;
      return limit === undefined || cost.rough || cost.czk <= limit;
    })
    .sort(fill ? (a, b) => (b.n[fill] ?? 0) - (a.n[fill] ?? 0) : byUsefulness);
  const current = open ? book[open] : undefined;

  const card = (m: Matched) => {
    const ends = m.needs.find((x) => !x.staple && x.packs.some((p) => freshness(p.expires, app.now)));
    return (
      <li key={m.id}>
        <button type="button" onClick={() => setOpen(m.id)} className="flex w-full items-center gap-4 rounded-2xl bg-card p-3 text-left">
          <span aria-hidden className="grid size-16 shrink-0 grid-cols-2 place-items-center rounded-xl bg-background text-xl">
            {m.needs.filter((x) => !x.staple).slice(0, 4).map((x) => <span key={x.food}>{x.item.icon}</span>)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{m.recipe.name}</span>
            <span className="block text-sm text-muted">{m.recipe.minutes} min{price(m.portionCost) ? ` · porce ${price(m.portionCost)}` : ""}</span>
            <span className="block text-sm">
              {fill ? `${STOCKS[fill].name}: ${Math.round(((m.n[fill] ?? 0) / app.targets.daily[fill]) * 100)} % dne v porci`
                : m.missing.length ? `Dokoupit ${m.missing.slice(0, 2).map((x) => x.item.name.toLowerCase()).join(", ")}${m.missing.length > 2 ? ` +${m.missing.length - 2}` : ""}${price(m.toBuy) ? `: ${price(m.toBuy)}` : ""}`
                  : ends ? <span className="font-medium text-warn">Spotřebuje, co končí: {ends.item.name.toLowerCase()}</span>
                    : <span className="text-good">Můžeš vařit hned</span>}
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <main className="page flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Recepty</h1>
        <Button look="soft" onClick={() => setCreate(true)}><Plus size={20} /> Vlastní</Button>
      </header>
      <Choice label="Druh jídla" options={[["all", "Vše"], ...(Object.entries(MEALS) as [MealType, string][])]} value={type} onChange={setType} />
      <Section title="Cena, čas a živiny" open={Boolean(fill)}>
        <div className="flex items-end gap-3">
          <Field label="Cena">
            <select className="field bg-background" value={limitKind} onChange={(e) => setLimitKind(e.target.value as typeof limitKind)}>
              <option value="buy">Dokoupit do</option><option value="portion">Porce do</option>
            </select>
          </Field>
          <NumberField label="Nejvýš" unit="Kč" value={limit} onChange={setLimit} />
        </div>
        <Choice label="Čas" options={[[0, "Nespěchám"], [10, "do 10 min"], [20, "do 20 min"], [30, "do 30 min"]]} value={minutes} onChange={setMinutes} />
        <Field label="Doplní mi">
          <select className="field bg-background" value={fill ?? ""} onChange={(e) => onFill((e.target.value || undefined) as StockNutrient | undefined)}>
            <option value="">Cokoli</option>
            {STOCK_NUTRIENTS.filter((n) => n !== "water").map((n) => <option key={n} value={n}>{STOCKS[n].name}</option>)}
          </select>
        </Field>
      </Section>

      {fill ? <ul className="flex flex-col gap-3">{list.map(card)}</ul> : GROUPS.map((name, group) => {
        const inGroup = list.filter((m) => m.group === group);
        return inGroup.length ? (
          <section key={name}><h2 className="mb-2 font-semibold">{name}</h2><ul className="flex flex-col gap-3">{inGroup.map(card)}</ul></section>
        ) : null;
      })}
      {list.length ? null : <p className="py-8 text-center text-muted">Tomuhle filtru nic neodpovídá. Zkus zvednout cenu nebo čas.</p>}
      {hiddenCount ? (
        <button type="button" onClick={() => setEverything(!everything)} className="min-h-11 text-sm underline">
          {everything ? "Skrýt, co mi nesedí" : `Ukázat i ${hiddenCount} skrytých podle diety a vybavení`}
        </button>
      ) : null}
      {open && current ? <RecipeSheet key={open} id={open} recipe={current} weak={weak} onClose={() => setOpen(undefined)} /> : null}
      {create ? <RecipeForm onClose={() => setCreate(false)} /> : null}
    </main>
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
    <Sheet title={recipe.name} onClose={onClose} footer={<Button className="flex-1" onClick={() => setCooking(true)}>Uvařeno</Button>}>
      <p className="text-muted">
        {recipe.minutes} min · {recipe.equipment.length ? recipe.equipment.map((e) => EQUIPMENT[e].toLowerCase()).join(", ") : "bez vaření"}
      </p>
      {conflict ? <p className="text-sm font-medium text-danger">Pozor: {conflict}.</p> : null}
      <Warnings item={m.mix} portion={m.portionG} />
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-card p-3"><dt className="text-sm text-muted">Dokoupit za</dt><dd className="text-lg font-semibold">{missing.length ? price(m.toBuy) ?? "zatím nevíme" : "nic"}</dd></div>
        <div className="rounded-2xl bg-card p-3"><dt className="text-sm text-muted">Cena porce</dt><dd className="text-lg font-semibold">{price(m.portionCost) ?? "zatím nevíme"}</dd></div>
      </dl>
      <Stepper label="Porcí" value={servings} onChange={setServings} />
      <section>
        <h3 className="mb-1 font-semibold">Suroviny</h3>
        <ul>
          {m.needs.map((x) => (
            <li key={x.food} className="flex min-h-11 items-center gap-3 border-b last:border-0">
              <span aria-hidden className="text-xl">{x.item.icon}</span>
              <span className="flex-1">{x.item.name}{x.optional ? <span className="text-muted"> (nemusí být)</span> : null}</span>
              <span className="text-sm tabular-nums text-muted">{amountOf(x.item, x.g)}</span>
              <span className={`w-20 text-right text-sm font-medium ${STATES[x.state][1]}`}>
                {x.packs.some((p) => freshness(p.expires, app.now)?.label === "prošlé") ? "prošlé, zkontroluj" : STATES[x.state][0]}
              </span>
            </li>
          ))}
        </ul>
      </section>
      {missing.length ? (
        <Button
          look="soft"
          onClick={() => notify("Chybějící věci jsou na seznamu.", commit(missing.map((x) => addToList(app, usualRef(app.state.stock, app.state.product, x), { g: Math.ceil(x.g - x.have) }))))}
        >
          Přidat chybějící na seznam
        </Button>
      ) : null}
      <section>
        <h3 className="mb-2 font-semibold">Postup</h3>
        <ol className="flex flex-col gap-3">
          {recipe.steps.map((s, i) => <li key={s} className="flex gap-3"><span className="font-bold text-accent">{i + 1}.</span>{s}</li>)}
        </ol>
      </section>
      <section><h3 className="mb-2 font-semibold">Co udělá jedna porce</h3><EatPreview n={m.n} /></section>
      <Section title="Živiny na porci"><NutritionTable n={m.n} /></Section>
      {m.quality && !app.settings.hideQuality ? <Section title="Hodnocení"><QualityBadge quality={m.quality} /><QualityDetail quality={m.quality} /></Section> : null}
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
  const last = Object.values(stock)
    .filter((s) => s.product && !products[s.product]?.dish && products[s.product]?.food === need.food)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  return last?.product ? productRef(last.product) : foodRef(need.food);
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
    notify(`${m.recipe.name}: zapsáno, lednice je odečtená.`, commit(changes));
    onDone();
  };
  return (
    <Sheet title="Uvařeno" onClose={onClose} footer={<Button className="flex-1" disabled={!amounts.some(Boolean)} onClick={save}>Potvrdit</Button>}>
      <p className="text-muted">Odečtu to z lednice. Uprav, čeho bylo víc nebo míň. Co v tom nebylo, dej na nulu.</p>
      <ul className="flex flex-col gap-3">
        {m.needs.map((x, i) => (
          <li key={x.food} className="flex items-end gap-3">
            <Picture item={x.item} className="size-12 bg-card text-2xl" />
            <NumberField
              label={x.packs[0]?.item.name ?? x.item.name} unit={x.item.flags.has("d") ? "ml" : "g"} value={amounts[i]}
              onChange={(g) => setAmounts(amounts.map((a, j) => (j === i ? g : a)))}
              hint={x.staple && !x.packs.length ? undefined : x.have ? `doma ${amountOf(x.item, x.have)}` : "v lednici není"}
            />
          </li>
        ))}
      </ul>
      <Stepper label="Kolik porcí sním teď" value={eaten} onChange={(v) => setEaten(Math.min(v, servings))} min={0} />
      {left > 0 ? (
        <>
          <p className="-mb-2 font-semibold">Zbylo porcí: {left}</p>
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
      <Stepper label="Porcí" value={servings} onChange={setServings} />
      <NumberField label="Čas" unit="min" value={minutes} onChange={setMinutes} />
      <Choice label="Druh jídla" options={Object.entries(MEALS) as [MealType, string][]} value={type} onChange={setType} />
      <Toggles label="Vybavení" options={Object.entries(EQUIPMENT) as [Equipment, string][]} value={equipment} onChange={setEquipment} />
      {parts.map((p, i) => {
        const item = app.item(foodRef(p.food));
        return item ? (
          <div key={p.food} className="flex items-end gap-3">
            <Picture item={item} className="size-12 bg-card text-2xl" />
            <NumberField
              label={item.name} unit={item.flags.has("d") ? "ml" : "g"} value={p.g} hint={item.unitG ? `1 ks = ${item.unitG} g` : undefined}
              onChange={(g) => setParts(parts.map((x, j) => (j === i ? { ...x, g } : x)))}
            />
            <button type="button" onClick={() => setParts(parts.filter((_, j) => j !== i))} className="min-h-12 text-sm underline">Pryč</button>
          </div>
        ) : null;
      })}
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
