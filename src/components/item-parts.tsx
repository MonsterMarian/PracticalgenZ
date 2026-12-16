"use client";

import { useState } from "react";
import { AlertTriangle, ExternalLink, Search } from "lucide-react";
import { priceChange, useApp } from "@/components/app-context";
import { Bar, Button, Choice, Field, NumberField, notify, Picture, QualityBadge, Section, Sheet } from "@/components/ui";
import { dayOf, formatDay } from "@/lib/days";
import { guessFood, pricesOf, searchFoods, type Item } from "@/lib/foods";
import { formatAmount, formatGrams } from "@/lib/fridge";
import { ALLERGENS, change, foodRef, newKey, productRef, SHOPS, type Nutrient, type Nutrients, type Product, type Ref, type Shop } from "@/lib/model";
import { dayTotals, NUTRIENT_NAMES, shareAfter, STOCK_NUTRIENTS, STOCKS } from "@/lib/nutrition";
import { labelProblem } from "@/lib/off";
import { activeSales, byShop, czk, quote, suspicious } from "@/lib/prices";
import { additiveInfo, forYou, quality, type Quality } from "@/lib/quality";
import { commit } from "@/lib/store";

export function Warnings({ item, portion = 100 }: { item: Item; portion?: number }) {
  const { state } = useApp();
  const list = forYou(item, state.health.profile, portion);
  if (!list.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {list.map((w) => (
        <li key={w.text} className={`flex gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${w.danger ? "border-danger text-danger" : "border-warn text-warn"}`}>
          <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {w.text}
        </li>
      ))}
    </ul>
  );
}

/** Hlavička karty: co to je, odznak, hlavní důvod a varování podle profilu. */
export function ItemHeader({ item, portion, onDetail }: { item: Item; portion?: number; onDetail?: () => void }) {
  const { settings } = useApp();
  const q = settings.hideQuality ? undefined : quality(item, portion);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <Picture item={item} className="size-20 bg-card text-5xl" />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{item.name}</p>
          <p className="text-sm text-muted">
            {[item.brand, item.packG ? formatGrams(item.packG, item.flags.has("d")) : undefined].filter(Boolean).join(" · ")}
          </p>
          {q ? <QualityBadge quality={q} /> : null}
          {q?.reasons[0] ? <p className="text-sm text-muted">{q.reasons[0].title}</p> : null}
        </div>
      </div>
      <Warnings item={item} portion={portion} />
      {onDetail ? <Button look="soft" onClick={onDetail}>Hodnocení, živiny a ceny</Button> : null}
    </div>
  );
}

function Part({ name, value }: { name: string; value?: number }) {
  return value === undefined ? (
    <p className="flex justify-between text-sm"><span className="font-medium">{name}</span><span className="text-muted">nevíme, nehodnoceno</span></p>
  ) : (
    <Bar name={name} value={`${Math.round(value)} / 100`} share={value / 100} tone={value >= 60 ? "good" : value >= 20 ? "warn" : "danger"} />
  );
}

export function QualityDetail({ quality: q, item }: { quality: Quality; item?: Item }) {
  return (
    <div className="flex flex-col gap-4">
      <QualityBadge quality={q} />
      <Part name="Výživa" value={q.nutrition} />
      <Part name="Zpracování" value={q.processing} />
      <Part name="Přídatné látky" value={q.additives} />
      <ul className="flex flex-col gap-3">
        {q.reasons.map((r) => (
          <li key={r.key} className={`rounded-xl border-l-4 bg-background p-3 ${r.good ? "border-good" : "border-danger"}`}>
            <p className="font-semibold">{r.title}</p>
            <p className="mt-1 text-sm">{r.effect}</p>
            {r.context ? <p className="mt-1 text-sm font-medium">{r.context}</p> : null}
            <p className="mt-2 text-xs text-muted">
              Důkazy: {r.evidence} ·{" "}
              <a href={r.source[1]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                {r.source[0]} <ExternalLink size={12} />
              </a>
            </p>
          </li>
        ))}
      </ul>
      {item?.additives?.length ? (
        <div>
          <p className="text-sm font-semibold">Éčka ve složení</p>
          <ul className="mt-1 text-sm text-muted">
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
  const rows = ([...LABEL, "vitC", "vitD", "b12", "folate", "iron", "calcium", "magnesium", "potassium"] as Nutrient[])
    .filter((k) => n[k] !== undefined && !(k === "kcal" && settings.hideKcal));
  return (
    <div>
      <table className="w-full text-sm">
        <tbody>
          {rows.map((k) => (
            <tr key={k} className="border-b last:border-0">
              <th scope="row" className="py-1.5 text-left font-normal">{NUTRIENT_NAMES[k][0]}</th>
              <td className="py-1.5 text-right tabular-nums">
                {est.includes(k) ? "~ " : ""}{(Math.round((n[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} {NUTRIENT_NAMES[k][1]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {est.length ? <p className="mt-2 text-xs text-muted">~ odhad podle podobné potraviny (data USDA)</p> : null}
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
      title="Aktualizovat cenu" onClose={onClose}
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
      {usual ? <p role="alert" className="text-sm font-medium text-warn">Opravdu {czk(price ?? 0)}? Obvykle {czk(usual)}.</p> : null}
      <ShopSelect value={shop} onChange={setShop} />
      <Choice label="Druh ceny" options={[["normal", "Běžná"], ["sale", "Akce"]]} value={kind} onChange={setKind} />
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
  const per = item.packG ? "balení" : item.flags.has("d") ? "l" : "kg";
  const usual = quote(prices, undefined, app.now);
  const history = prices.filter((p) => p.ref === item.ref).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  return (
    <div className="flex flex-col gap-3">
      {usual ? (
        <p>
          Obvykle <strong>{czk(usual.perG * unit)}</strong> za {per}
          {usual.old ? <span className="text-warn"> (stará cena)</span> : usual.since ? <span className="text-muted"> (cena z {formatDay(usual.since)})</span> : null}
        </p>
      ) : (
        <p className="text-muted">Víš, kolik to stojí?</p>
      )}
      {activeSales(prices, app.now).map((p) => (
        <p key={p.at + p.shop} className="text-sm font-medium text-good">V akci {p.shop}: {czk((p.czk / p.g) * unit)}{p.until ? ` do ${formatDay(p.until)}` : ""}</p>
      ))}
      {byShop(prices).length > 1 ? (
        <ul className="text-sm">
          {byShop(prices).map((p, i) => (
            <li key={p.shop} className="flex justify-between py-1">
              <span>{p.shop}{i === 0 ? " (nejlevněji)" : ""}</span>
              <span className="tabular-nums">{czk((p.czk / p.g) * unit)} <span className="text-muted">{formatDay(p.seen ?? p.at)}</span></span>
            </li>
          ))}
        </ul>
      ) : null}
      {history.length > 1 ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 text-muted">Historie cen</summary>
          <ul>
            {history.map((p) => (
              <li key={p.at + p.shop + p.czk} className="flex justify-between py-1">
                <span>{formatDay(p.at)} · {p.shop}{p.sale ? " · akce" : ""}</span>
                <span className="tabular-nums">{czk(p.czk)} / {formatGrams(p.g, item.flags.has("d"))}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <Button look="soft" className="bg-background" onClick={() => setForm(true)}>{usual ? "Aktualizovat cenu" : "Zadat cenu"}</Button>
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
  const key = itemRef.slice(2);
  return (
    <Sheet title={item.name} onClose={onClose}>
      <ItemHeader item={item} portion={item.packG} />
      {item.product?.dish ? null : <Section title="Ceny" open><Prices item={item} /></Section>}
      {app.settings.hideQuality ? null : (
        <Section title="Proč takové hodnocení">
          {q ? <QualityDetail quality={q} item={item} /> : <p className="text-sm text-muted">Bez výživových hodnot hodnotit nejde. Pomoz je doplnit z obalu.</p>}
        </Section>
      )}
      <Section title={`Živiny na 100 ${item.flags.has("d") ? "ml" : "g"}`}><NutritionTable n={item.n} est={item.est} /></Section>
      {item.product && !item.product.dish ? (
        <Section title="O výrobku">
          <p className="text-sm">Počítá se jako: <strong>{item.food?.name ?? "nezadáno"}</strong></p>
          {item.allergens.length ? <p className="text-sm">Alergeny: {item.allergens.map((a) => ALLERGENS[a]).join(", ")}</p> : null}
          {item.product.ingredients ? <p className="text-sm text-muted">{item.product.ingredients}</p> : null}
          <Button look="soft" className="bg-background" onClick={() => setEdit(true)}>Opravit údaje</Button>
        </Section>
      ) : null}
      {edit ? <ProductForm productKey={key} initial={item.product} onClose={() => setEdit(false)} onSaved={() => setEdit(false)} /> : null}
    </Sheet>
  );
}

/** Posun barů, když to teď sním: energie a tři zásoby, které se pohnou nejvíc. */
export function EatPreview({ n }: { n: Nutrients }) {
  const { model, targets, settings, diary, now } = useApp();
  const rows = STOCK_NUTRIENTS.map((k) => {
    const level = model.levels[k];
    return { k, level, next: shareAfter(level, k, n[k] ?? 0, targets) };
  }).sort((a, b) => b.next - b.level.share - (a.next - a.level.share)).slice(0, 3).filter((r) => r.next > r.level.share);
  const eaten = dayTotals(diary, dayOf(now)).kcal ?? 0;
  const goal = targets.kcal ?? 2000;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-card p-4">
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

/** Výrobky, které domácnost zná, a pod nimi obecné potraviny. */
export function ItemPicker({ title, onClose, onPick, onText, productsToo = true }: {
  title: string; onClose: () => void; onPick: (ref: Ref) => void; onText?: (text: string) => void; productsToo?: boolean;
}) {
  const { state, item } = useApp();
  const [query, setQuery] = useState("");
  return (
    <Sheet title={title} onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} placeholder="Třeba banán nebo rohlík" />
      <PickerResults
        query={query}
        refs={[
          ...(productsToo && query ? Object.keys(state.product).filter((k) => !state.product[k].dish).map(productRef) : []),
          ...searchFoods(query).map((f) => foodRef(f.id)),
        ]}
        onPick={onPick}
        item={item}
      />
      {onText && query.trim() ? <Button look="soft" onClick={() => onText(query.trim())}>Přidat „{query.trim()}“ jako text</Button> : null}
    </Sheet>
  );
}

function PickerResults({ query, refs, onPick, item }: { query: string; refs: Ref[]; onPick: (r: Ref) => void; item: (r: Ref) => Item | undefined }) {
  const words = query.toLowerCase();
  const items = refs.flatMap((r) => item(r) ?? []).filter((i) => !i.product || `${i.name} ${i.brand ?? ""}`.toLowerCase().includes(words));
  if (!items.length) return <p className="text-muted">Nic takového neznám.</p>;
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {items.map((i) => (
        <li key={i.ref}>
          <button type="button" onClick={() => onPick(i.ref)} className="flex h-full w-full flex-col items-center gap-2 rounded-2xl bg-card p-3 text-center text-sm">
            <Picture item={i} />
            {i.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">Hledat</span>
      <Search size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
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
  const [picked, setPicked] = useState(initial?.food);
  const [g, setG] = useState(initial?.g);
  const [pieces, setPieces] = useState(initial?.pieces);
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
        ...initial, name: label, food, g, pieces, n: Object.keys(filled).length ? filled : undefined,
        ...(offline ? { pending: true as const } : {}),
      }),
    ]);
    onSaved(productRef(key));
  };
  return (
    <Sheet
      title={initial ? "Opravit výrobek" : offline ? "Bez signálu" : "Nový výrobek"} onClose={onClose}
      footer={<Button className="flex-1" disabled={(!name.trim() && !shown) || Boolean(problem)} onClick={save}>Uložit</Button>}
    >
      {initial ? null : (
        <p className="text-muted">
          {offline ? "Vyber, co to je. Zbytek si dohledám, až budeš online." : "Tenhle kód databáze nezná. Stačí název, zbytek můžeš vynechat."}
        </p>
      )}
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
      <button type="button" onClick={() => setPicker(true)} className="flex items-center gap-3 rounded-2xl bg-card p-3 text-left">
        <Picture item={shown ?? { icon: "❔" }} />
        <span className="flex-1">
          <span className="block text-sm text-muted">Počítat jako</span>
          <span className="font-semibold">{shown?.name ?? "Vybrat podobnou potravinu"}</span>
        </span>
        <span className="text-sm underline">Změnit</span>
      </button>
      <div className="flex gap-3">
        <NumberField label="Balení" unit="g nebo ml" value={g} onChange={setG} />
        <NumberField label="Kusů v balení" value={pieces} onChange={setPieces} />
      </div>
      <Section title="Výživa z obalu na 100 g">
        <div className="grid grid-cols-2 gap-3">
          {FORM_FIELDS.map(([k, label]) => (
            <NumberField key={k} label={label} unit={NUTRIENT_NAMES[k][1]} value={n[k]} onChange={(v) => setN({ ...n, [k]: v })} />
          ))}
        </div>
      </Section>
      {problem ? <p role="alert" className="text-sm font-medium text-danger">{problem}</p> : null}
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
