"use client";

import { useMemo, useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { addToList, newsChange, useApp } from "@/components/app-context";
import { amountOf, EatPreview, ItemPicker, NutritionTable, QualityDetail, Warnings } from "@/components/item-parts";
import { Picture, Price, Sticker } from "@/components/shelf";
import { AmountRow, Button, Choice, Field, IconButton, notify, NumberField, Section, Segments, Sheet, Stepper, Toggles } from "@/components/ui";
import { thud } from "@/lib/feel";
import { freshness } from "@/lib/fridge";
import {
  change, EQUIPMENT, foodRef, MEALS, newKey, productRef, type Change, type Equipment, type MealType, type Recipe,
} from "@/lib/model";
import { eatRecord, STOCK_NUTRIENTS, STOCKS, weakest, type StockNutrient } from "@/lib/nutrition";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, cook, dietConflict, matchRecipe, type Cost, type Matched, type Need } from "@/lib/recipes";
import { commit } from "@/lib/store";

const GROUPS = ["Uvaříš hned", "Chybí jedna nebo dvě věci", "Chce to nákup"];

function CostPrice({ cost, className }: { cost: Cost; className?: string }) {
  if (cost.rough && !cost.czk) return <span className="tag-note">cenu neznám</span>;
  return <span className="inline-flex items-end gap-1">{cost.rough ? <span className="text-sm leading-none">asi</span> : null}<Price value={cost.czk} className={className} /></span>;
}

export function RecipesScreen({ fill, onFill }: { fill?: StockNutrient; onFill: (n: StockNutrient | undefined) => void }) {
  const app = useApp();
  const [type, setType] = useState<MealType | "all">("all");
  const [minutes, setMinutes] = useState(0);
  const [limit, setLimit] = useState<number>();
  const [limitKind, setLimitKind] = useState<"buy" | "portion">("buy");
  const [everything, setEverything] = useState(false);
  const [filters, setFilters] = useState(false);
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
  const [first, ...others] = list;
  const active = [minutes, limit, everything].filter(Boolean).length;
  const current = open ? book[open] : undefined;
  const row = (m: Matched) => <li key={m.id}><RecipeRow matched={m} fill={fill} onClick={() => setOpen(m.id)} /></li>;

  return (
    <main className="page flex flex-col gap-6">
      <header className="flex items-center gap-2">
        <h1 className="display flex-1 text-5xl leading-none">Recepty</h1>
        <IconButton label="Přidat vlastní recept" onClick={() => setCreate(true)}><Plus size={23} strokeWidth={2.75} /></IconButton>
        <IconButton label={active ? `Filtr, zapnuto ${active}` : "Filtr"} className={active ? "bg-foreground text-background" : "bg-control"} onClick={() => setFilters(true)}><SlidersHorizontal size={20} strokeWidth={2.5} /></IconButton>
      </header>
      <div className="-mx-5 -my-3 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
        {([["all", "Vše"], ...Object.entries(MEALS)] as [MealType | "all", string][]).map(([id, name]) => (
          <button
            key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)}
            className={`press min-h-11 shrink-0 rounded-xl px-4 font-semibold ${type === id ? "bg-foreground text-background" : "bg-control"}`}
          >
            {name}
          </button>
        ))}
      </div>
      {fill ? (
        <p className="flex items-center gap-3 font-medium leading-snug">
          <span className="flex-1">Seřazeno podle toho, kolik mají: <strong>{STOCKS[fill].name.toLowerCase()}</strong>.</span>
          <button type="button" onClick={() => onFill(undefined)} className="min-h-11 font-semibold underline decoration-2 underline-offset-4">Zrušit</button>
        </p>
      ) : null}

      {first ? <Featured matched={first} fill={fill} onClick={() => setOpen(first.id)} /> : null}
      {fill ? <ul className="flex flex-col gap-7">{others.map(row)}</ul> : GROUPS.map((name, group) => {
        const inGroup = others.filter((m) => m.group === group);
        return inGroup.length ? (
          <section key={name}><h2 className="display text-3xl leading-none">{name}</h2><ul className="mt-5 flex flex-col gap-7">{inGroup.map(row)}</ul></section>
        ) : null;
      })}
      {list.length ? null : <p className="py-10 text-center text-muted">Tomuhle filtru nic neodpovídá. Zkus zvednout cenu nebo čas.</p>}
      {hiddenCount ? (
        <Button look="soft" onClick={() => setEverything(!everything)}>
          {everything ? "Skrýt, co mi nesedí" : `Ukázat i skryté podle diety a vybavení (${hiddenCount})`}
        </Button>
      ) : null}
      {filters ? (
        <Sheet title="Filtr" onClose={() => setFilters(false)} footer={<Button className="flex-1" onClick={() => setFilters(false)}>Ukázat recepty ({list.length})</Button>}>
          <div className="flex flex-col gap-3">
            <Segments label="Co nesmí stát moc" options={[["buy", "Dokoupení"], ["portion", "Jedna porce"]]} value={limitKind} onChange={setLimitKind} />
            <NumberField label="Nejvýš" unit="Kč" value={limit} onChange={setLimit} />
          </div>
          <Choice label="Čas" options={[[0, "Nespěchám"], [10, "do 10 min"], [20, "do 20 min"], [30, "do 30 min"]]} value={minutes} onChange={setMinutes} />
          <Field label="Co chceš doplnit">
            <select className="field" value={fill ?? ""} onChange={(e) => onFill((e.target.value || undefined) as StockNutrient | undefined)}>
              <option value="">Cokoli</option>
              {STOCK_NUTRIENTS.filter((n) => n !== "water").map((n) => <option key={n} value={n}>{STOCKS[n].name}</option>)}
            </select>
          </Field>
        </Sheet>
      ) : null}
      {open && current ? <RecipeSheet key={open} id={open} recipe={current} weak={weak} onClose={() => setOpen(undefined)} /> : null}
      {create ? <RecipeForm onClose={() => setCreate(false)} /> : null}
    </main>
  );
}

/** Suroviny stojí na lince, co chybí, je jen duch. */
function Ingredients({ matched: m, size, max }: { matched: Matched; size: string; max: number }) {
  const main = m.needs.filter((x) => !x.staple).sort((a, b) => Number(a.state === "missing") - Number(b.state === "missing"));
  return (
    <span aria-hidden className="flex items-end">
      {main.slice(0, max).map((x) => <Picture key={x.food} item={x.item} className={`${size} -mr-1.5 ${x.state === "missing" ? "opacity-25 grayscale" : ""}`} />)}
      {main.length > max ? <span className="display pb-1.5 pl-3 text-xl leading-none">+{main.length - max}</span> : null}
    </span>
  );
}

function useStatus(m: Matched, fill?: StockNutrient): { text: string; tone: string } {
  const { targets, now } = useApp();
  const names = (list: Need[]) => list.slice(0, 2).map((x) => x.item.name.toLowerCase()).join(", ") + (list.length > 2 ? ` a ${list.length - 2} další` : "");
  if (fill) return { text: `V porci ${Math.round(((m.n[fill] ?? 0) / targets.daily[fill]) * 100)} % denní dávky`, tone: "text-good" };
  if (m.missing.length) return { text: `Chybí ${names(m.missing)}`, tone: "text-muted" };
  const ends = m.needs.find((x) => !x.staple && x.packs.some((p) => freshness(p.expires, now)));
  return ends ? { text: `Zachrání, co končí: ${ends.item.name.toLowerCase()}`, tone: "text-warn" } : { text: "Máš všechno", tone: "text-good" };
}

/** Jediné doporučení, které má člověk opravdu zvážit. */
function Featured({ matched: m, fill, onClick }: { matched: Matched; fill?: StockNutrient; onClick: () => void }) {
  const { text } = useStatus(m, fill);
  return (
    <button type="button" onClick={onClick} className="press block overflow-hidden rounded-[1.25rem] bg-accent text-left text-accent-foreground">
      <span className="block px-5 pt-5">
        <span className="font-semibold">{text}</span>
        <span className="display mt-1.5 block text-[2.75rem] font-black leading-[0.9] text-balance">{m.recipe.name}</span>
      </span>
      <span className="mt-4 block px-4"><Ingredients matched={m} size="size-[clamp(4rem,21vw,6.5rem)]" max={4} /></span>
      <span className="flex items-center justify-between bg-accent-foreground px-5 py-3.5 font-bold text-white">
        {m.recipe.minutes} minut <span className="flex items-end gap-2"><span className="text-sm font-medium leading-none">porce</span> <CostPrice cost={m.portionCost} className="text-3xl" /></span>
      </span>
    </button>
  );
}

function RecipeRow({ matched: m, fill, onClick }: { matched: Matched; fill?: StockNutrient; onClick: () => void }) {
  const { text, tone } = useStatus(m, fill);
  return (
    <button type="button" onClick={onClick} className="press block w-full text-left">
      <Ingredients matched={m} size="size-15" max={5} />
      <span className="flex items-start gap-3 border-t-4 border-rail pt-2.5">
        <span className="min-w-0 flex-1">
          <span className="display block text-[1.625rem] leading-none">{m.recipe.name}</span>
          <span className={`mt-1 block text-[0.9375rem] font-medium leading-snug ${tone}`}>{text}</span>
        </span>
        <span className="tag m-0 flex-none items-end gap-1 px-2.5 py-2"><CostPrice cost={m.portionCost} className="text-2xl" /><span className="tag-note">{m.recipe.minutes} min</span></span>
      </span>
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
    <Sheet title={recipe.name} onClose={onClose} footer={<Button className="flex-1" onClick={() => setCooking(true)}>Mám uvařeno</Button>}>
      <p className="-mt-3 text-muted">
        {recipe.minutes} minut, {recipe.equipment.length ? recipe.equipment.map((e) => EQUIPMENT[e].toLowerCase()).join(", ") : "bez vaření"}
      </p>
      {conflict ? <p className="font-semibold text-danger">Pozor: {conflict}.</p> : null}
      <Warnings item={m.mix} portion={m.portionG} />
      <div className="-mx-5 -mb-1">
        <div className="px-4"><Ingredients matched={m} size="size-[clamp(3.5rem,17vw,5rem)]" max={5} /></div>
        <dl className="flex gap-2 border-t-4 border-(--plate) bg-rail px-4 py-2.5">
          <div className="tag m-0 px-3 py-2.5"><dt className="tag-note">Porce vyjde na</dt><dd className="mt-auto pt-1"><CostPrice cost={m.portionCost} className="text-4xl" /></dd></div>
          <div className="tag m-0 px-3 py-2.5"><dt className="tag-note">Dokoupit za</dt><dd className="mt-auto pt-1">{missing.length ? <CostPrice cost={m.toBuy} className="text-4xl" /> : <span className="display text-3xl leading-[0.8]">nic</span>}</dd></div>
        </dl>
      </div>
      <Stepper label="Počet porcí" value={servings} onChange={setServings} />
      <section>
        <h3 className="display text-2xl leading-none">Suroviny</h3>
        <ul className="mt-2">
          {m.needs.map((x) => (
            <li key={x.food} className="flex min-h-14 items-center gap-3 border-b py-1.5 last:border-0">
              <Picture item={x.item} className={`size-11 text-lg ${x.state === "missing" ? "opacity-35 grayscale" : ""}`} />
              <span className="flex-1 font-medium leading-tight">{x.item.name}{x.optional ? <span className="text-muted"> (nemusí být)</span> : null}<span className="block text-[0.9375rem] font-normal tabular-nums text-muted">{amountOf(x.item, x.g)}</span></span>
              <span className={`text-right font-semibold ${STATES[x.state][1]}`}>
                {x.packs.some((p) => freshness(p.expires, app.now)?.label === "prošlé") ? "prošlé, zkontroluj" : STATES[x.state][0]}
              </span>
            </li>
          ))}
        </ul>
        {missing.length ? (
          <Button
            look="soft" className="mt-3 w-full"
            onClick={() => notify("Chybějící věci jsou na seznamu.", commit(missing.map((x) => addToList(app, usualRef(app.state.stock, app.state.product, x), { g: Math.ceil(x.g - x.have) }))))}
          >
            Přidat chybějící na seznam
          </Button>
        ) : null}
      </section>
      <section>
        <h3 className="display text-2xl leading-none">Postup</h3>
        <ol className="mt-3 flex flex-col gap-5">
          {recipe.steps.map((s, i) => <li key={s} className="flex gap-4 text-lg leading-snug"><span aria-hidden className="display w-6 shrink-0 text-4xl leading-[0.85]">{i + 1}</span>{s}</li>)}
        </ol>
      </section>
      <section className="flex flex-col gap-3"><h3 className="display text-2xl leading-none">Co udělá jedna porce</h3><EatPreview n={m.n} /></section>
      <div className="border-b">
        <Section title="Živiny na porci"><NutritionTable n={m.n} /></Section>
        {m.quality && !app.settings.hideQuality ? (
          <Section title={<span className="flex items-center gap-3">Hodnocení <Sticker quality={m.quality} className="text-base" /></span>}><QualityDetail quality={m.quality} /></Section>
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
    thud();
    notify(`${m.recipe.name}: zapsáno, lednice je odečtená.`, commit(changes));
    onDone();
  };
  return (
    <Sheet title="Dobrou chuť" onClose={onClose} footer={<Button className="flex-1" disabled={!amounts.some(Boolean)} onClick={save}>Zapsat a odečíst</Button>}>
      <p className="text-muted">Odečtu to z lednice. Uprav, čeho bylo víc nebo míň. Co v tom nebylo, dej na nulu.</p>
      <ul className="-my-2">
        {m.needs.map((x, i) => (
          <AmountRow
            key={x.food} item={x.item} name={x.packs[0]?.item.name} value={amounts[i]}
            onChange={(g) => setAmounts(amounts.map((a, j) => (j === i ? g : a)))}
            hint={x.staple && !x.packs.length ? undefined : x.have ? `doma ${amountOf(x.item, x.have)}` : "v lednici není"}
          />
        ))}
      </ul>
      <Stepper label="Kolik porcí sním teď" value={eaten} onChange={(v) => setEaten(Math.min(v, servings))} min={0} />
      {left > 0 ? (
        <>
          <p className="-mb-3 font-semibold">Zbylo porcí: {left}</p>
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
