"use client";

import { useState } from "react";
import { Camera, Check, ChevronRight, Search, TriangleAlert } from "lucide-react";
import { priceChange, useApp } from "@/components/app-context";
import { PhotoButton } from "@/components/photo-button";
import { Lettering, Picture, Price, Score } from "@/looks/samolepky/sticker";
import { Bar, Button, Choice, Field, NumberField, Pairs, Section, Sheet } from "@/looks/samolepky/ui";
import { notify } from "@/lib/toast";
import { dayOf, formatDay } from "@/lib/days";
import { guessFood, normalize, pricesOf, searchFoods, type Item } from "@/lib/foods";
import { formatAmount, formatGrams } from "@/lib/fridge";
import { ALLERGENS, change, DEPTS, foodRef, newKey, productRef, SHOPS, type Nutrient, type Nutrients, type Product, type Ref, type Shop } from "@/lib/model";
import { dayTotals, MICRONUTRIENTS, NUTRIENT_NAMES, shareAfter, STOCK_NUTRIENTS, STOCKS } from "@/lib/nutrition";
import { labelProblem } from "@/lib/off";
import { activeSales, byShop, czk, quote, suspicious } from "@/lib/prices";
import { additiveInfo, forYou, quality, type Quality } from "@/lib/quality";
import { commit } from "@/lib/store";

/** Pruh přes celou šířku listu, aby ho nešlo přehlédnout. */
export function Warnings({ item, portion = 100 }: { item: Item; portion?: number }) {
  const { state } = useApp();
  const list = forYou(item, state.health.profile, portion);
  if (!list.length) return null;
  return (
    <ul className="-mx-5">
      {list.map((w) => (
        <li key={w.text} className={`flex gap-3 px-5 py-3.5 font-bold leading-snug ${w.danger ? "bg-danger-fill text-white" : "bg-warn-fill text-paper-ink"}`}>
          <TriangleAlert size={22} strokeWidth={2.75} className="mt-px shrink-0" /> {w.text}
        </li>
      ))}
    </ul>
  );
}

/** Velká samolepka nad hranou listu. */
export const bigSticker = (item: Item) => <Picture item={item} className="size-56" />;

/** Jméno od kraje ke kraji, pod ním kolik a za kolik. Pak hodnocení a varování podle profilu. */
export function ItemTitle({ item, portion, note, price, onDetail }: {
  item: Item; portion?: number; note?: React.ReactNode; price?: number; onDetail?: () => void;
}) {
  const { settings } = useApp();
  const q = settings.hideQuality ? undefined : quality(item, portion);
  const verdict = (
    <>
      {q ? <Score quality={q} className="text-2xl" /> : null}
      <span className="min-w-0 flex-1 leading-snug">{q ? <><strong>{q.word}</strong>{q.reasons[0] ? `. ${q.reasons[0].title}` : ""}</> : <strong>Živiny a ceny</strong>}</span>
    </>
  );
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Lettering text={item.name} tall={0.22} most={2} />
        <div className="mt-3 flex items-end justify-between gap-4">
          <p className="leading-snug">{note ?? [item.brand, item.packG ? formatGrams(item.packG, item.flags.has("d")) : undefined].filter(Boolean).join(", ")}</p>
          {price ? <Price value={price} className="text-4xl" /> : null}
        </div>
      </div>
      {onDetail ? (
        <button type="button" onClick={onDetail} className="press flex min-h-14 items-center gap-4 text-left">{verdict}<ChevronRight size={24} strokeWidth={3} aria-hidden className="shrink-0" /></button>
      ) : q ? <p className="flex items-center gap-4">{verdict}</p> : null}
      <Warnings item={item} portion={portion} />
    </div>
  );
}

function Part({ name, value }: { name: string; value?: number }) {
  return value === undefined ? (
    <p className="flex justify-between gap-3"><span className="font-bold">{name}</span><span className="text-muted">nevíme, nehodnoceno</span></p>
  ) : (
    <Bar name={name} value={`${Math.round(value)} ze 100`} share={value / 100} tone={value >= 60 ? "good" : value >= 20 ? "warn" : "danger"} />
  );
}

export function QualityDetail({ quality: q, item }: { quality: Quality; item?: Item }) {
  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-center gap-4 text-xl font-bold">
        <Score quality={q} className="text-3xl" />
        <span>{q.word}{q.incomplete ? <span className="block text-base font-normal text-muted">Neúplné údaje</span> : null}</span>
      </p>
      <Part name="Výživa" value={q.nutrition} />
      <Part name="Zpracování" value={q.processing} />
      <Part name="Přídatné látky" value={q.additives} />
      <ul className="flex flex-col gap-6">
        {q.reasons.map((r) => (
          <li key={r.key} className="flex gap-3.5">
            <span className={`mt-px grid size-8 shrink-0 place-items-center rounded-full text-white ${r.good ? "bg-[#0c7a42]" : "bg-danger-fill"}`}>
              {r.good ? <Check size={19} strokeWidth={3.5} aria-label="Plus" /> : <TriangleAlert size={17} strokeWidth={2.75} aria-label="Mínus" />}
            </span>
            <div className="min-w-0">
              <p className="text-lg font-bold leading-snug">{r.title}</p>
              <p className="mt-1">{r.effect}</p>
              {r.context ? <p className="mt-1 font-semibold">{r.context}</p> : null}
              <p className="mt-1.5 text-muted">
                Důkazy: {r.evidence}. Zdroj: <a href={r.source[1]} target="_blank" rel="noreferrer" className="underline underline-offset-2">{r.source[0]}</a>
              </p>
            </div>
          </li>
        ))}
      </ul>
      {item?.additives?.length ? (
        <div>
          <p className="font-bold">Éčka ve složení</p>
          <ul className="mt-1 text-muted">
            {item.additives.map(additiveInfo).map((a) => (
              <li key={a.code}>{a.code} {a.name}{a.minus ? ` (−${a.minus} bodů)` : ""}</li>
            ))}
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
          <span key="name" className={k === "satfat" || k === "sugar" ? "pl-4 text-muted" : ""}>{NUTRIENT_NAMES[k][0]}</span>,
          `${est.includes(k) ? "~ " : ""}${(Math.round((n[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} ${NUTRIENT_NAMES[k][1]}`,
        ])}
      />
      {est.length ? <p className="mt-2 text-muted">~ odhad podle podobné potraviny (data USDA)</p> : null}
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
      title="Nová cena" onClose={onClose}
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
      {usual ? <p role="alert" className="font-semibold text-warn">Opravdu {czk(price ?? 0)}? Obvykle {czk(usual)}.</p> : null}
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
    <div className="flex flex-col gap-4">
      {usual ? (
        <p className="flex items-end gap-3">
          <Price value={usual.perG * unit} className="text-6xl font-black" />
          <span className="leading-tight">obvykle za {per}{usual.old || usual.since ? <span className="block text-muted">{usual.old ? "stará cena" : `cena z ${formatDay(usual.since ?? "")}`}</span> : null}</span>
        </p>
      ) : null}
      {sales.map((p) => (
        <p key={p.at + p.shop} className="-mx-5 flex items-center justify-between gap-3 bg-warn-fill px-5 py-3.5 font-bold text-paper-ink">
          <span>V akci {p.shop}{p.until ? `, do ${formatDay(p.until)}` : ""}</span><Price value={(p.czk / p.g) * unit} className="text-3xl" />
        </p>
      ))}
      {shops.length > 1 ? (
        <Pairs rows={shops.map((p, i) => [<span key="shop" className={i ? "" : "font-bold text-good"}>{p.shop}{i ? "" : ", nejlevněji"}</span>, czk((p.czk / p.g) * unit)])} />
      ) : null}
      {history.length > 1 ? (
        <details>
          <summary className="min-h-12 cursor-pointer py-2.5 font-bold underline decoration-2 underline-offset-4">Historie cen</summary>
          <Pairs rows={history.map((p) => [`${formatDay(p.at)}, ${p.shop}${p.sale ? " (akce)" : ""}`, `${czk(p.czk)} za ${formatGrams(p.g, item.flags.has("d"))}`])} />
        </details>
      ) : null}
      <Button look="soft" onClick={() => setForm(true)}>{usual ? "Zapsat novou cenu" : "Zapsat, kolik to stojí"}</Button>
      {form ? <PriceForm item={item} onClose={() => setForm(false)} /> : null}
    </div>
  );
}

export function ItemDetail({ itemRef, onClose }: { itemRef: Ref; onClose: () => void }) {
  const app = useApp();
  const [edit, setEdit] = useState(false);
  const item = app.item(itemRef);
  if (!item) return null;
  const q = quality(item, item.packG ?? 100);
  return (
    <Sheet title={item.name} sticker={<Picture item={item} className="size-56" />} onClose={onClose}>
      <ItemTitle item={item} portion={item.packG} />
      {item.product?.dish ? null : <Prices item={item} />}
      <div className="border-b-2">
        {app.settings.hideQuality ? null : (
          <Section title="Proč takové hodnocení">
            {q ? <QualityDetail quality={q} item={item} /> : <p className="text-muted">Bez výživových hodnot hodnotit nejde. Pomoz je doplnit z obalu.</p>}
          </Section>
        )}
        <Section title={`Živiny na 100 ${item.flags.has("d") ? "ml" : "g"}`}><NutritionTable n={item.n} est={item.est} /></Section>
        {item.product && !item.product.dish ? (
          <Section title="O výrobku">
            <p>Počítá se jako <strong>{item.food?.name.toLowerCase() ?? "nezadáno"}</strong>.</p>
            {item.allergens.length ? <p>Alergeny: {item.allergens.map((a) => ALLERGENS[a]).join(", ")}</p> : null}
            {item.product.ingredients ? <p className="text-muted">{item.product.ingredients}</p> : null}
            <Button look="soft" onClick={() => setEdit(true)}>Opravit údaje</Button>
          </Section>
        ) : null}
      </div>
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
    <div className="flex flex-col gap-4">
      {settings.hideKcal ? null : (
        <Bar name="Energie dnes" value={`+${Math.round(n.kcal ?? 0)} kcal`} share={eaten / goal} next={(eaten + (n.kcal ?? 0)) / goal} tone="energy" />
      )}
      {rows.map(({ k, level, next }) => (
        <Bar key={k} name={STOCKS[k].name} value={`+${Math.round((next - level.share) * 100)} %`} share={level.share} next={next} tone="good" />
      ))}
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
  onPick: (ref: Ref, from: HTMLElement) => void;
  /** Štítek na samolepce. */
  badge?: (ref: Ref) => React.ReactNode;
  /** Samolepka je pryč, zbyl po ní bílý obrys. */
  taken?: (ref: Ref) => boolean;
}

export function FoodGrid({ query, productsToo = true, ...grid }: Grid & { query: string; productsToo?: boolean }) {
  const app = useApp();
  const known = productsToo && query ? Object.keys(app.state.product).filter((k) => !app.state.product[k].dish).map(productRef) : [];
  const items = [...known, ...searchFoods(query).map((f) => foodRef(f.id))].flatMap((r) => app.item(r) ?? []).filter((i) => !i.product || normalize(`${i.name} ${i.brand ?? ""}`).includes(normalize(query)));
  if (!items.length) return <p className="py-6 text-center text-muted">Nic takového neznám.</p>;
  if (query) return <PictureGrid items={items} {...grid} />;
  return DEPTS.map((dept) => {
    const inDept = items.filter((i) => i.dept === dept);
    return inDept.length ? (
      <section key={dept}><h3 className="wide mb-3 text-xl">{dept}</h3><PictureGrid items={inDept} {...grid} /></section>
    ) : null;
  });
}

export function PictureGrid({ items, onPick, badge, taken }: Grid & { items: Item[] }) {
  return (
    <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5">
      {items.map((i) => {
        const mark = badge?.(i.ref);
        return (
          <li key={i.ref}>
            <button type="button" aria-pressed={taken?.(i.ref)} onClick={(e) => onPick(i.ref, e.currentTarget)} className="press relative flex w-full flex-col items-center gap-1 text-center text-[min(0.9375rem,3.9vw)] font-semibold leading-tight">
              <Picture item={i} blank={taken?.(i.ref)} className="aspect-square w-full" />
              <span className="w-full">{i.name}</span>
              {mark ? <span key={String(mark)} className="pop flag display absolute -right-1 top-0 text-lg shadow-[0_0_0_2px_var(--paper-ink)]">{mark}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">Hledat</span>
      <Search size={22} strokeWidth={3} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
      <input type="search" className="field pl-13" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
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
  const [picked, setPicked] = useState(initial?.food);
  const [g, setG] = useState(initial?.g);
  const [pieces, setPieces] = useState(initial?.pieces);
  const [img, setImg] = useState(initial?.img);
  const [n, setN] = useState<Nutrients>(initial?.n ?? {});
  const [picker, setPicker] = useState(false);
  const food = picked ?? guessFood(name)?.id;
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
      footer={<Button className="flex-1" disabled={(!name.trim() && !shown) || Boolean(problem)} onClick={save}>Uložit výrobek</Button>}
    >
      {initial?.name ? null : (
        <p className="-mt-2">
          {offline ? "Vyber, co to je. Zbytek si dohledám, až budeš online." : "Stačí název, zbytek můžeš vynechat."}
        </p>
      )}
      <div className="flex items-center gap-4">
        <Picture item={{ name: name || "?", img, icon: shown?.icon ?? "neznamy" }} className="-ml-1 size-28" />
        <PhotoButton onPhoto={setImg} className="press flex min-h-15 flex-1 items-center justify-center gap-2 rounded-full bg-control px-6 text-lg font-bold"><Camera size={22} strokeWidth={2.75} /> {img ? "Vyfotit znovu" : "Vyfotit"}</PhotoButton>
      </div>
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
      <button type="button" onClick={() => setPicker(true)} className="press flex items-center gap-4 text-left">
        <Picture item={shown ?? { name: "?", icon: "neznamy" }} className="-ml-1 size-22" />
        <span className="flex-1">
          <span className="block text-muted">Počítat jako</span>
          <span className="text-lg font-bold leading-tight">{shown?.name ?? "Vybrat podobnou potravinu"}</span>
        </span>
        <span className="font-bold underline decoration-2 underline-offset-4">Změnit</span>
      </button>
      <div className="flex gap-3">
        <NumberField label="Balení" unit="g nebo ml" value={g} onChange={setG} />
        <NumberField label="Kusů v balení" value={pieces} onChange={setPieces} />
      </div>
      <Section title="Výživa z obalu na 100 g" note="Nepovinné, jinak vezmu hodnoty podobné potraviny.">
        <div className="grid grid-cols-2 gap-3">
          {FORM_FIELDS.map(([k, label]) => (
            <NumberField key={k} label={label} unit={NUTRIENT_NAMES[k][1]} value={n[k]} onChange={(v) => setN({ ...n, [k]: v })} />
          ))}
        </div>
      </Section>
      {problem ? <p role="alert" className="font-semibold text-danger">{problem}</p> : null}
      {picker ? (
        <ItemPicker
          title="Čemu je to podobné?" productsToo={false} onClose={() => setPicker(false)}
          onPick={(ref) => {
            setPicked(ref.slice(2));
            setPicker(false);
          }}
        />
      ) : null}
    </Sheet>
  );
}

export const amountOf = (item: Item, g: number): string => formatAmount(g, item);
