"use client";

import { useState } from "react";
import { Camera, Check, ChevronRight, Info, Search, TriangleAlert } from "lucide-react";
import { priceChange, useApp } from "@/components/app-context";
import { PhotoButton } from "@/components/photo-button";
import { Picture, Score, Tile } from "@/looks/klasik/food";
import { Bar, Button, Choice, Field, Group, Lead, NumberField, Pairs, Section, Sheet } from "@/looks/klasik/ui";
import { dayOf, formatDay } from "@/lib/days";
import { guessFood, normalize, pricesOf, searchFoods, type Item } from "@/lib/foods";
import { formatAmount, formatGrams } from "@/lib/fridge";
import { ALLERGENS, change, DEPTS, foodRef, newKey, productRef, SHOPS, type Nutrient, type Nutrients, type Product, type Ref, type Shop } from "@/lib/model";
import { dayTotals, MICRONUTRIENTS, NUTRIENT_NAMES, shareAfter, STOCK_NUTRIENTS, STOCKS } from "@/lib/nutrition";
import { labelProblem } from "@/lib/off";
import { activeSales, byShop, czk, quote, suspicious } from "@/lib/prices";
import { additiveInfo, forYou, quality, type Quality } from "@/lib/quality";
import { commit } from "@/lib/store";
import { notify } from "@/lib/toast";

export const amountOf = (item: Item, g: number): string => formatAmount(g, item);

export function Warnings({ item, portion = 100 }: { item: Item; portion?: number }) {
  const { state } = useApp();
  const list = forYou(item, state.health.profile, portion);
  if (!list.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {list.map((w) => (
        <li key={w.text} className={`flex gap-2.5 rounded-xl px-3.5 py-3 text-[0.9375rem] font-medium leading-snug ${w.danger ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"}`}>
          <TriangleAlert size={18} className="mt-0.5 shrink-0" /> {w.text}
        </li>
      ))}
    </ul>
  );
}

/** Obrázek, jedna věta o množství, kvalita a varování podle profilu. Jméno nese záhlaví listu. */
export function ItemHeader({ item, portion, note, price, onDetail }: {
  item: Item; portion?: number; note?: React.ReactNode; price?: number; onDetail?: () => void;
}) {
  const { settings } = useApp();
  const q = settings.hideQuality ? undefined : quality(item, portion);
  const about = note ?? [item.brand, item.packG ? formatGrams(item.packG, item.flags.has("d")) : undefined].filter(Boolean).join(", ");
  return (
    <div className="flex flex-col gap-3">
      <Lead item={item}>
        {about ? <p className="leading-snug">{about}</p> : null}
        {q ? <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.9375rem] leading-snug"><Score quality={q} className="text-[0.9375rem]" /> <span className="text-muted">{q.word}{q.reasons[0] ? `, ${q.reasons[0].title.toLowerCase()}` : ""}</span></p> : null}
        {price ? <p className="mt-1 font-semibold tabular-nums">{czk(price)}</p> : null}
        {onDetail ? <button type="button" onClick={onDetail} className="press -mx-2 -mb-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-left text-[0.9375rem] font-medium text-accent"><Info size={17} className="shrink-0" /> Živiny, kvalita a ceny</button> : null}
      </Lead>
      <Warnings item={item} portion={portion} />
    </div>
  );
}

function Part({ name, value }: { name: string; value?: number }) {
  return value === undefined ? (
    <p className="flex justify-between gap-3"><span className="font-medium">{name}</span><span className="text-sm text-muted">nevíme, nehodnoceno</span></p>
  ) : (
    <Bar name={name} value={`${Math.round(value)} ze 100`} share={value / 100} tone={value >= 60 ? "good" : value >= 20 ? "warn" : "danger"} />
  );
}

export function QualityDetail({ quality: q, item }: { quality: Quality; item?: Item }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-3 font-medium">
        <Score quality={q} className="text-2xl font-semibold" /> {q.word}
        {q.incomplete ? <span className="text-sm font-normal text-muted">neúplné údaje</span> : null}
      </p>
      <Part name="Výživa" value={q.nutrition} />
      <Part name="Zpracování" value={q.processing} />
      <Part name="Přídatné látky" value={q.additives} />
      <ul className="flex flex-col gap-4">
        {q.reasons.map((r) => (
          <li key={r.key} className="flex gap-3">
            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${r.good ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>
              {r.good ? <Check size={15} strokeWidth={2.5} aria-label="Plus" /> : <TriangleAlert size={14} strokeWidth={2.25} aria-label="Mínus" />}
            </span>
            <div className="min-w-0">
              <p className="font-medium leading-snug">{r.title}</p>
              <p className="mt-0.5 text-[0.9375rem]">{r.effect}</p>
              {r.context ? <p className="mt-0.5 text-[0.9375rem] font-medium">{r.context}</p> : null}
              <p className="mt-1 text-sm text-muted">
                Důkazy: {r.evidence}. Zdroj: <a href={r.source[1]} target="_blank" rel="noreferrer" className="underline underline-offset-2">{r.source[0]}</a>
              </p>
            </div>
          </li>
        ))}
      </ul>
      {item?.additives?.length ? (
        <div>
          <p className="font-medium">Éčka ve složení</p>
          <ul className="mt-1 text-[0.9375rem] text-muted">
            {item.additives.map(additiveInfo).map((a) => <li key={a.code}>{a.code} {a.name}{a.minus ? ` (−${a.minus} bodů)` : ""}</li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

const LABEL: Nutrient[] = ["kcal", "fat", "satfat", "carbs", "sugar", "fiber", "protein", "salt"];

export function NutritionTable({ n, est = [] }: { n: Nutrients; est?: Nutrient[] }) {
  const { settings } = useApp();
  const rows = ([...LABEL, ...MICRONUTRIENTS])
    .filter((k) => n[k] !== undefined && !(k === "kcal" && settings.hideKcal));
  return (
    <div>
      <Pairs
        rows={rows.map((k) => [
          <span key="name" className={k === "satfat" || k === "sugar" ? "pl-4" : "text-foreground"}>{NUTRIENT_NAMES[k][0]}</span>,
          `${est.includes(k) ? "~ " : ""}${(Math.round((n[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} ${NUTRIENT_NAMES[k][1]}`,
        ])}
      />
      {est.length ? <p className="mt-2 text-sm text-muted">~ odhad podle podobné potraviny (data USDA)</p> : null}
    </div>
  );
}

export function PriceForm({ item, onClose }: { item: Item; onClose: () => void }) {
  const app = useApp();
  const prices = pricesOf(item.ref, app.state.price, app.state.product);
  const pack = item.packG ?? (item.unitG && !item.flags.has("v") ? item.unitG : 1000);
  const [shop, setShop] = useState<Shop>(app.settings.shop ?? "Lidl");
  const last = quote(prices.filter((p) => p.ref === item.ref), shop, app.now);
  const [price, setPrice] = useState<number | undefined>(last ? Math.round(last.perG * pack * 10) / 10 : undefined);
  const [g, setG] = useState<number | undefined>(pack);
  const [kind, setKind] = useState<"normal" | "sale">("normal");
  const [until, setUntil] = useState("");
  const usual = price && g ? suspicious({ czk: price, g, sale: kind === "sale" ? true : undefined }, prices, app.now) : undefined;
  return (
    <Sheet
      title="Nová cena" hint={item.name} onClose={onClose}
      footer={
        <Button
          className="flex-1" disabled={!price || !g}
          onClick={() => {
            if (!price || !g) return;
            notify("Cena je uložená.", commit([priceChange(app, item.ref, shop, price, g, kind === "sale" ? { until: until || undefined } : undefined)]));
            onClose();
          }}
        >
          {usual ? "Ano, cena sedí" : "Uložit cenu"}
        </Button>
      }
    >
      <div className="flex gap-3">
        <NumberField label="Cena" unit="Kč" value={price} onChange={setPrice} />
        <NumberField label="Za kolik" unit={item.flags.has("d") ? "ml" : "g"} value={g} onChange={setG} />
      </div>
      {usual ? <p role="alert" className="text-[0.9375rem] font-medium text-warn">Opravdu {czk(price ?? 0)}? Obvykle {czk(usual)}.</p> : null}
      <ShopSelect value={shop} onChange={setShop} />
      <Choice label="Druh ceny" options={[["normal", "Běžná cena"], ["sale", "Akce"]]} value={kind} onChange={setKind} />
      {kind === "sale" ? (
        <Field label="Akce platí do" hint="Když nevyplníš, počítám 7 dní.">
          <input type="date" className="field" value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
      ) : null}
    </Sheet>
  );
}

export function ShopSelect({ value, onChange, label = "Obchod" }: { value: Shop | undefined; onChange: (s: Shop) => void; label?: string }) {
  return (
    <Field label={label}>
      <select className="field" value={value ?? ""} onChange={(e) => onChange(e.target.value as Shop)}>
        {value ? null : <option value="" disabled>Vyber obchod</option>}
        {SHOPS.map((s) => <option key={s}>{s}</option>)}
      </select>
    </Field>
  );
}

function Prices({ item }: { item: Item }) {
  const app = useApp();
  const [form, setForm] = useState(false);
  const prices = pricesOf(item.ref, app.state.price, app.state.product);
  const unit = item.packG ?? 1000;
  const per = item.packG ? "balení" : item.flags.has("d") ? "litr" : "kilo";
  const usual = quote(prices, undefined, app.now);
  const sales = activeSales(prices, app.now);
  const shops = byShop(prices);
  const history = prices.filter((p) => p.ref === item.ref).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  return (
    <Group>
      <div className="flex items-center gap-3 p-4">
        <p className="min-w-0 flex-1">
          <span className="block text-2xl font-bold leading-tight tracking-tight tabular-nums">{usual ? czk(usual.perG * unit) : "Cenu neznám"}</span>
          <span className="text-sm text-muted">{usual ? `obvykle za ${per}${usual.old ? ", stará cena" : usual.since ? `, cena z ${formatDay(usual.since)}` : ""}` : "Zapiš ji a budu počítat, na kolik vyjde nákup."}</span>
        </p>
        <Button small look="soft" onClick={() => setForm(true)}>{usual ? "Změnit" : "Zapsat"}</Button>
      </div>
      {sales.map((p) => (
        <p key={p.at + p.shop} className="flex items-center justify-between gap-3 bg-warn-soft px-4 py-3 font-medium text-warn">
          <span>V akci {p.shop}{p.until ? `, do ${formatDay(p.until)}` : ""}</span><span className="tabular-nums">{czk((p.czk / p.g) * unit)}</span>
        </p>
      ))}
      {shops.length > 1 ? (
        <div className="px-4 py-2"><Pairs rows={shops.map((p, i) => [<span key="shop" className={i ? "" : "font-medium text-accent"}>{p.shop}{i ? "" : ", nejlevněji"}</span>, czk((p.czk / p.g) * unit)])} /></div>
      ) : null}
      {history.length > 1 ? (
        <Section title="Historie cen">
          <Pairs rows={history.map((p) => [`${formatDay(p.at)}, ${p.shop}${p.sale ? " (akce)" : ""}`, `${czk(p.czk)} za ${formatGrams(p.g, item.flags.has("d"))}`])} />
        </Section>
      ) : null}
      {form ? <PriceForm item={item} onClose={() => setForm(false)} /> : null}
    </Group>
  );
}

export function ItemDetail({ itemRef, onClose }: { itemRef: Ref; onClose: () => void }) {
  const app = useApp();
  const [edit, setEdit] = useState(false);
  const item = app.item(itemRef);
  if (!item) return null;
  const q = quality(item, item.packG ?? 100);
  return (
    <Sheet title={item.name} onClose={onClose}>
      <ItemHeader item={item} portion={item.packG} />
      {item.product?.dish ? null : <Prices item={item} />}
      <Group>
        {app.settings.hideQuality ? null : (
          <Section title="Proč takové hodnocení">
            {q ? <QualityDetail quality={q} item={item} /> : <p className="text-muted">Bez výživových hodnot hodnotit nejde. Pomoz je doplnit z obalu.</p>}
          </Section>
        )}
        <Section title={`Živiny na 100 ${item.flags.has("d") ? "ml" : "g"}`}><NutritionTable n={item.n} est={item.est} /></Section>
        {item.product && !item.product.dish ? (
          <Section title="O výrobku">
            <p>Počítá se jako <strong className="font-semibold">{item.food?.name.toLowerCase() ?? "nezadáno"}</strong>.</p>
            {item.allergens.length ? <p>Alergeny: {item.allergens.map((a) => ALLERGENS[a]).join(", ")}</p> : null}
            {item.product.ingredients ? <p className="text-[0.9375rem] text-muted">{item.product.ingredients}</p> : null}
            <Button look="soft" onClick={() => setEdit(true)}>Opravit údaje</Button>
          </Section>
        ) : null}
      </Group>
      {edit ? <ProductForm productKey={itemRef.slice(2)} initial={item.product} onClose={() => setEdit(false)} onSaved={() => setEdit(false)} /> : null}
    </Sheet>
  );
}

/** Co se posune, když to teď sním: energie a tři zásoby, které se pohnou nejvíc. */
export function EatPreview({ n }: { n: Nutrients }) {
  const { model, targets, settings, diary, now } = useApp();
  const rows = STOCK_NUTRIENTS.map((k) => {
    const level = model.levels[k];
    return { k, level, next: shareAfter(level, k, n[k] ?? 0, targets) };
  }).sort((a, b) => b.next - b.level.share - (a.next - a.level.share)).slice(0, 3).filter((r) => r.next > r.level.share);
  const eaten = dayTotals(diary, dayOf(now)).kcal ?? 0;
  const goal = targets.kcal ?? 2000;
  return (
    <div className="card flex flex-col gap-3.5 p-4">
      {settings.hideKcal ? null : <Bar name="Energie dnes" value={`+${Math.round(n.kcal ?? 0)} kcal`} share={eaten / goal} next={(eaten + (n.kcal ?? 0)) / goal} tone="energy" />}
      {rows.map(({ k, level, next }) => <Bar key={k} name={STOCKS[k].name} value={`+${Math.round((next - level.share) * 100)} %`} share={level.share} next={next} tone="good" />)}
    </div>
  );
}

// --- výběr a zadání -------------------------------------------------------------------------

/** Výrobky, které domácnost zná, a pod nimi obecné potraviny. Bez hledání po odděleních jako v obchodě. */
export function ItemPicker({ title, onClose, onPick, productsToo = true }: {
  title: string; onClose: () => void; onPick: (ref: Ref) => void; productsToo?: boolean;
}) {
  const [query, setQuery] = useState("");
  return (
    <Sheet title={title} onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} placeholder="Třeba banán nebo rohlík" />
      <FoodGrid query={query} productsToo={productsToo} onPick={onPick} />
    </Sheet>
  );
}

interface Grid {
  onPick: (ref: Ref) => void;
  /** Štítek v rohu dlaždice. */
  badge?: (ref: Ref) => React.ReactNode;
  picked?: (ref: Ref) => boolean;
}

export function FoodGrid({ query, productsToo = true, ...grid }: Grid & { query: string; productsToo?: boolean }) {
  const app = useApp();
  const known = productsToo && query ? Object.keys(app.state.product).filter((k) => !app.state.product[k].dish).map(productRef) : [];
  const items = [...known, ...searchFoods(query).map((f) => foodRef(f.id))].flatMap((r) => app.item(r) ?? []).filter((i) => !i.product || normalize(`${i.name} ${i.brand ?? ""}`).includes(normalize(query)));
  if (!items.length) return <p className="py-8 text-center text-muted">Nic takového neznám.</p>;
  if (query) return <PictureGrid items={items} {...grid} />;
  return DEPTS.map((dept) => {
    const inDept = items.filter((i) => i.dept === dept);
    return inDept.length ? <section key={dept}><h3 className="mb-2.5 font-semibold">{dept}</h3><PictureGrid items={inDept} {...grid} /></section> : null;
  });
}

export function PictureGrid({ items, onPick, badge, picked }: Grid & { items: Item[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-x-2 gap-y-3">
      {items.map((i) => {
        const mark = badge?.(i.ref);
        const on = picked?.(i.ref) || Boolean(mark);
        return (
          <li key={i.ref}>
            <button type="button" aria-pressed={picked?.(i.ref)} onClick={() => onPick(i.ref)} className="press relative flex w-full flex-col items-center gap-1.5 text-center text-[0.8125rem] leading-tight">
              <span className={`grid aspect-square w-full place-items-center rounded-2xl border transition-colors ${on ? "border-accent bg-accent-soft" : "border-transparent bg-control"}`}><Picture item={i} className="size-[72%]" /></span>
              <span className="w-full">{i.name}</span>
              {on ? <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold tabular-nums text-accent-foreground">{mark || <Check size={14} strokeWidth={3} />}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block min-w-0 flex-1">
      <span className="sr-only">Hledat</span>
      <Search size={19} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input type="search" className="field pl-11" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

const FORM_FIELDS: [Nutrient, string][] = [
  ["kcal", "Energie"], ["fat", "Tuky"], ["satfat", "z toho nasycené"], ["carbs", "Sacharidy"], ["sugar", "z toho cukry"],
  ["fiber", "Vláknina"], ["protein", "Bílkoviny"], ["salt", "Sůl"],
];

/** Ruční zadání i oprava. Povinný je jen název, ostatní se dopočítá z obecné potraviny. */
export function ProductForm({ productKey, initial, offline, onClose, onSaved }: {
  productKey?: string; initial?: Product; offline?: boolean; onClose: () => void; onSaved: (ref: Ref) => void;
}) {
  const app = useApp();
  const [name, setName] = useState(initial?.name ?? "");
  const [chosen, setChosen] = useState(initial?.food);
  const [g, setG] = useState(initial?.g);
  const [pieces, setPieces] = useState(initial?.pieces);
  const [img, setImg] = useState(initial?.img);
  const [n, setN] = useState<Nutrients>(initial?.n ?? {});
  const [picker, setPicker] = useState(false);
  const food = chosen ?? guessFood(name)?.id;
  const shown = food ? app.item(foodRef(food)) : undefined;
  const filled = Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined)) as Nutrients;
  const problem = labelProblem(filled);
  const save = () => {
    const key = productKey ?? newKey();
    const label = name.trim() || shown?.name || "";
    commit([
      change("product", key, {
        ...initial, name: label, food, g, pieces, img, n: Object.keys(filled).length ? filled : undefined,
        ...(offline ? { pending: true as const } : {}),
      }),
    ]);
    onSaved(productRef(key));
  };
  return (
    <Sheet
      title={initial?.name ? "Opravit výrobek" : offline ? "Bez signálu" : "Tohle ještě neznám"} onClose={onClose}
      hint={initial?.name ? undefined : offline ? "Vyber, co to je. Zbytek si dohledám, až budeš online." : "Stačí název, zbytek můžeš vynechat."}
      footer={<Button className="flex-1" disabled={(!name.trim() && !shown) || Boolean(problem)} onClick={save}>Uložit výrobek</Button>}
    >
      <Lead item={{ name: name || "?", img, icon: shown?.icon ?? "neznamy" }}>
        <PhotoButton onPhoto={setImg} className="press flex min-h-12 items-center justify-center gap-2 rounded-xl bg-control px-5 font-semibold"><Camera size={19} /> {img ? "Vyfotit znovu" : "Vyfotit"}</PhotoButton>
      </Lead>
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
      <div className="card overflow-hidden">
        <button type="button" onClick={() => setPicker(true)} className="row flex w-full items-center gap-3 p-3 text-left">
          <Tile item={shown ?? { name: "?", icon: "neznamy" }} />
          <span className="flex-1"><span className="block text-sm text-muted">Počítat jako</span><span className="font-medium">{shown?.name ?? "Vybrat podobnou potravinu"}</span></span>
          <ChevronRight size={20} className="text-muted" />
        </button>
      </div>
      <div className="flex gap-3">
        <NumberField label="Balení" unit="g nebo ml" value={g} onChange={setG} />
        <NumberField label="Kusů v balení" value={pieces} onChange={setPieces} />
      </div>
      <Group>
        <Section title="Výživa z obalu na 100 g" note="Nepovinné, jinak vezmu hodnoty podobné potraviny.">
          <div className="grid grid-cols-2 gap-3">
            {FORM_FIELDS.map(([k, label]) => <NumberField key={k} label={label} unit={NUTRIENT_NAMES[k][1]} value={n[k]} onChange={(v) => setN({ ...n, [k]: v })} />)}
          </div>
        </Section>
      </Group>
      {problem ? <p role="alert" className="text-[0.9375rem] font-medium text-danger">{problem}</p> : null}
      {picker ? (
        <ItemPicker
          title="Čemu je to podobné?" productsToo={false} onClose={() => setPicker(false)}
          onPick={(ref) => {
            setChosen(ref.slice(2));
            setPicker(false);
          }}
        />
      ) : null}
    </Sheet>
  );
}
