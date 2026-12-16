"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, CircleUserRound, Droplets, Plus, ScanBarcode } from "lucide-react";
import { AddFlow, MealForm, WhenField } from "@/components/add-flow";
import { eatChange, useApp } from "@/components/app-context";
import { TakeSheet } from "@/components/fridge-screen";
import { amountOf, ItemPicker, NutritionTable } from "@/components/item-parts";
import { Bar, Button, notify, NumberField, Section, Sheet } from "@/components/ui";
import { addDays, dayOf, formatDay } from "@/lib/days";
import { freshness, tilesOf } from "@/lib/fridge";
import { change, foodRef, type Eat, type Ref } from "@/lib/model";
import {
  dayTotals, limitTone, NUTRIENT_NAMES, scale, STOCK_NUTRIENTS, STOCKS, stockTone, takenOn, weakest, weekBudget, weekWatch,
  type Limit, type StockNutrient,
} from "@/lib/nutrition";
import { commit } from "@/lib/store";

const percent = (x: number) => `${Math.round(x * 100)} %`;
const LIMITS: Limit[] = ["salt", "sugar", "satfat"];

export function TodayScreen({ onScan, onProfile, onFill }: { onScan: () => void; onProfile: () => void; onFill: (n: StockNutrient) => void }) {
  const app = useApp();
  const { model, targets, diary, settings, now } = app;
  const [detail, setDetail] = useState<StockNutrient>();
  const [adding, setAdding] = useState<"pick" | "meal" | Ref>();
  const [existing, setExisting] = useState<Ref>();
  const current = dayOf(now);
  const totals = dayTotals(diary, current);
  const week = weekBudget(diary, targets, model.incomplete, now);
  const watch = weekWatch(diary.eats, now);
  const weak = weakest(model);
  const ending = app.mine.filter((p) => freshness(p.expires, now));
  const daily = Object.entries(app.state.supplement).filter(([, s]) => s.from <= current && (!s.to || current <= s.to));
  const skipped = app.state.day[current]?.skipped ?? [];

  const tile = existing ? tilesOf(app.mine).find((t) => t.ref === existing) : undefined;

  const stockBar = (n: StockNutrient) => {
    const level = model.levels[n];
    return (
      <Bar
        key={n} name={STOCKS[n].name} share={level.share} tone={stockTone(level)} onClick={() => setDetail(n)}
        value={level.over ? "víc není lepší" : level.estimate ? "zatím odhad" : percent(level.share)}
      />
    );
  };
  const drink = (g: number) => {
    const water = app.item(foodRef("voda"));
    if (water) notify(`Voda ${g} ml.`, commit([eatChange(water, g, new Date().toISOString())]));
  };

  return (
    <main className="page flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Dnes</h1>
        <button type="button" onClick={onProfile} aria-label="Profil a nastavení" className="-mr-2 grid size-11 place-items-center text-muted"><CircleUserRound size={26} /></button>
      </header>

      <section className="flex flex-col gap-4 rounded-2xl bg-card p-4">
        {settings.hideKcal ? null : (
          <div>
            <p className="flex items-baseline justify-between">
              <span><span className="text-4xl font-bold tabular-nums">{Math.round(totals.kcal ?? 0)}</span> <span className="text-muted">kcal{week ? ` z ${Math.round(week.today)}` : ""}</span></span>
              {week ? <span className="text-sm text-muted">týden: zbývá {Math.round(week.remaining).toLocaleString("cs-CZ")}</span> : null}
            </p>
            {week ? (
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-border">
                <div className="h-full rounded-full bg-energy" style={{ width: `${Math.min(100, ((totals.kcal ?? 0) / week.today) * 100)}%` }} />
              </div>
            ) : null}
            <p className="mt-2 text-sm text-muted">Sacharidy {Math.round(totals.carbs ?? 0)} g · tuky {Math.round(totals.fat ?? 0)} g</p>
          </div>
        )}
        <Bar name="Bílkoviny dnes" value={`${Math.round(totals.protein ?? 0)} / ${Math.round(targets.daily.protein)} g`} share={(totals.protein ?? 0) / targets.daily.protein} tone="good" onClick={() => setDetail("protein")} />
        <div className="flex items-end gap-3">
          <div className="flex-1"><Bar name="Voda dnes" value={`${((totals.water ?? 0) / 1000).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} / ${(targets.daily.water / 1000).toLocaleString("cs-CZ")} l`} share={(totals.water ?? 0) / targets.daily.water} tone="energy" onClick={() => setDetail("water")} /></div>
          {[250, 500].map((ml) => (
            <button key={ml} type="button" onClick={() => drink(ml)} aria-label={`Přidat ${ml} ml vody`} className="flex min-h-11 items-center gap-1 rounded-full border px-3 text-sm font-medium"><Droplets size={15} />{ml}</button>
          ))}
        </div>
      </section>

      <div className="flex gap-3">
        <Button className="flex-1" onClick={onScan}><ScanBarcode size={20} /> Skenovat</Button>
        <Button look="soft" className="flex-1" onClick={() => setAdding("pick")}><Plus size={20} /> Zapsat jídlo</Button>
      </div>

      {Object.keys(app.state.meal).length ? (
        <section>
          <h2 className="mb-2 font-semibold">Moje jídla</h2>
          <ul className="flex flex-wrap gap-2">
            {Object.entries(app.state.meal).map(([id, meal]) => (
              <li key={id} className="flex items-center rounded-full border">
                <button
                  type="button" className="min-h-11 pl-4 pr-2 text-sm font-medium"
                  onClick={() => {
                    const at = new Date().toISOString();
                    const changes = meal.parts.flatMap((p) => {
                      const item = app.item(p.ref);
                      return item ? [eatChange(item, p.g, at)] : [];
                    });
                    notify(changes.length ? `${meal.name}: zapsáno.` : "Složky tohohle jídla už neznám.", changes.length ? commit(changes) : undefined);
                  }}
                >
                  {meal.name}
                </button>
                <button type="button" aria-label={`Smazat ${meal.name}`} onClick={() => notify("Smazáno.", commit([change("meal", id, null)]))} className="grid size-11 place-items-center text-muted">×</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {daily.length ? (
        <section className="rounded-2xl bg-card p-4">
          <h2 className="font-semibold">Dnešní doplňky</h2>
          {daily.map(([id, s]) => (
            <label key={id} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox" checked={!skipped.includes(id)} className="size-5 accent-accent"
                onChange={(e) => commit([change("day", current, { ...app.state.day[current], skipped: e.target.checked ? skipped.filter((x) => x !== id) : [...skipped, id] })])}
              />
              {s.name}
            </label>
          ))}
        </section>
      ) : null}

      {ending.length ? (
        <section className="rounded-2xl border border-warn p-4">
          <h2 className="font-semibold">Brzy končí</h2>
          <p className="text-sm">{ending.slice(0, 5).map((p) => `${p.item.name} (${freshness(p.expires, now)?.label})`).join(", ")}</p>
        </section>
      ) : null}

      {weak.length ? <section className="flex flex-col gap-3 rounded-2xl bg-card p-4"><h2 className="font-semibold">Potřebuje pozornost</h2>{weak.map(stockBar)}</section> : null}
      {model.loggedDays < 14 ? <p className="text-sm text-muted">Zásoby v těle začínají na 100 %. Zpřesní se, jak budeš zapisovat jídlo.</p> : null}
      <Section title="Vitamíny">{STOCK_NUTRIENTS.filter((n) => STOCKS[n].group === "vitaminy").map(stockBar)}</Section>
      <Section title="Minerály a vláknina">{stockBar("fiber")}{STOCK_NUTRIENTS.filter((n) => STOCKS[n].group === "mineraly").map(stockBar)}</Section>
      <Section title="Hlídat">
        {LIMITS.map((k) => {
          const share = (totals[k] ?? 0) / targets.limits[k];
          return <Bar key={k} name={`${NUTRIENT_NAMES[k][0]} dnes`} value={`${(Math.round((totals[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} / ${Math.round(targets.limits[k])} g`} share={share} tone={limitTone(share)} />;
        })}
        <div>
          <p className="text-sm font-semibold">Posledních 7 dní</p>
          <ul className="text-sm text-muted">
            <li>Alkohol: {watch.drinks.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} dávek po 10 g. Bezpečné množství neexistuje.</li>
            <li>Uzeniny: {Math.round(watch.processedMeat)} g</li>
            <li>Ultrazpracované: {percent(watch.upfShare)} energie</li>
          </ul>
        </div>
      </Section>

      <Diary />

      {detail ? (
        <StockDetail
          nutrient={detail} onClose={() => setDetail(undefined)}
          onRecipes={() => {
            onFill(detail);
            setDetail(undefined);
          }}
        />
      ) : null}
      {adding === "pick" ? (
        <ItemPicker title="Co to bylo?" onClose={() => setAdding(undefined)} onPick={setAdding} onText={() => setAdding("meal")} />
      ) : adding === "meal" ? (
        <MealForm onClose={() => setAdding(undefined)} />
      ) : adding ? (
        <AddFlow
          itemRef={adding} start="eat" onClose={() => setAdding(undefined)}
          onEatExisting={() => {
            setExisting(adding);
            setAdding(undefined);
          }}
        />
      ) : null}
      {tile ? <TakeSheet tile={tile} onClose={() => setExisting(undefined)} /> : null}
      <Button look="soft" onClick={() => setAdding("meal")}>Složit jídlo z víc věcí</Button>
    </main>
  );
}

function Diary() {
  const app = useApp();
  const current = dayOf(app.now);
  const [day, setDay] = useState(current);
  const [open, setOpen] = useState<string>();
  const list = Object.entries(app.state.eat).filter(([, e]) => dayOf(e.at) === day).sort(([, a], [, b]) => a.at.localeCompare(b.at));
  const complete = Boolean(app.state.day[day]?.complete);
  const record = open ? app.state.eat[open] : undefined;
  return (
    <section className="rounded-2xl bg-card p-4">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Předchozí den" onClick={() => setDay(addDays(day, -1))} className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={20} /></button>
        <h2 className="font-semibold">Snědeno {formatDay(day, app.now)}</h2>
        <button type="button" aria-label="Další den" disabled={day >= current} onClick={() => setDay(addDays(day, 1))} className="-mr-2 grid size-11 place-items-center disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>
      {list.length ? (
        <ul>
          {list.map(([id, e]) => (
            <li key={id}>
              <button type="button" onClick={() => setOpen(id)} className="flex min-h-12 w-full items-center gap-3 border-b text-left last:border-0">
                <span aria-hidden className="text-xl">{e.icon}</span>
                <span className="flex-1">{e.name}</span>
                <span className="text-sm tabular-nums text-muted">
                  {Math.round(e.g)} g{app.settings.hideKcal ? "" : ` · ${Math.round(e.n.kcal ?? 0)} kcal`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="py-3 text-sm text-muted">Nic zapsaného.</p>}
      <label className="mt-2 flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={complete} onChange={(e) => commit([change("day", day, { ...app.state.day[day], complete: e.target.checked })])} className="size-5 accent-accent" />
        Tenhle den mám zapsáno všechno
      </label>
      {app.model.incomplete.has(day) ? <p className="text-sm text-muted">Den vypadá nedopsaný, pro zásoby v těle ho doplňuju tvým průměrem.</p> : null}
      {open && record ? <EatSheet id={open} record={record} onClose={() => setOpen(undefined)} /> : null}
    </section>
  );
}

function EatSheet({ id, record, onClose }: { id: string; record: Eat; onClose: () => void }) {
  const app = useApp();
  const [g, setG] = useState<number | undefined>(Math.round(record.g * 10) / 10);
  const [at, setAt] = useState(record.at);
  const item = record.ref ? app.item(record.ref) : undefined;
  const save = () => {
    const ratio = (g ?? record.g) / record.g;
    const part = (x: number | undefined) => (x === undefined ? undefined : x * ratio);
    commit([change("eat", id, {
      ...record, at, g: record.g * ratio, n: scale(record.n, ratio * 100),
      alcohol: part(record.alcohol), processedMeat: part(record.processedMeat), upf: part(record.upf),
    })]);
    onClose();
  };
  return (
    <Sheet
      title={record.name} onClose={onClose}
      footer={
        <>
          <Button
            look="danger" className="flex-1"
            onClick={() => {
              notify("Záznam je smazaný. V lednici se nic nezměnilo.", commit([change("eat", id, null)]));
              onClose();
            }}
          >
            Smazat
          </Button>
          <Button className="flex-1" disabled={!g} onClick={save}>Uložit</Button>
        </>
      }
    >
      <NumberField label="Kolik" unit="g" value={g} onChange={setG} hint={item && g ? amountOf(item, g) : undefined} />
      <WhenField value={at} onChange={(v) => setAt(v ?? record.at)} />
      <Section title="Živiny"><NutritionTable n={record.n} est={record.est} /></Section>
    </Sheet>
  );
}

function StockDetail({ nutrient: n, onClose, onRecipes }: { nutrient: StockNutrient; onClose: () => void; onRecipes: () => void }) {
  const app = useApp();
  const level = app.model.levels[n];
  const info = STOCKS[n];
  const since = addDays(dayOf(app.now), -30);
  const eats = app.diary.eats.filter((e) => dayOf(e.at) >= since && e.n[n]);
  const byName = new Map<string, number>();
  for (const e of eats) byName.set(e.name, (byName.get(e.name) ?? 0) + (e.n[n] ?? 0));
  for (let day = since; day <= dayOf(app.now); day = addDays(day, 1)) {
    for (const s of takenOn(app.diary, day)) if (s.n[n]) byName.set(s.name, (byName.get(s.name) ?? 0) + s.n[n]);
  }
  const top = [...byName].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const total = [...byName.values()].reduce((a, b) => a + b, 0);
  const guessed = eats.filter((e) => e.est?.includes(n)).reduce((s, e) => s + (e.n[n] ?? 0), 0);
  const amount = (x: number) => `${(Math.round(x * 10) / 10).toLocaleString("cs-CZ")} ${info.unit}`;
  const points = level.history.map((v, i) => `${level.history.length > 1 ? (i / (level.history.length - 1)) * 300 : 300},${80 - Math.min(v, 1.6) * 50}`).join(" ");
  return (
    <Sheet title={info.name} onClose={onClose}>
      <Bar name={level.estimate ? "Zatím odhad, potřebuju víc dní" : "Zásoba v těle"} value={percent(level.share)} share={level.share} tone={stockTone(level)} />
      {level.history.length > 1 ? (
        <figure>
          <svg viewBox="0 0 300 80" className="w-full text-accent" role="img" aria-label={`Vývoj za ${level.history.length} dní, teď ${percent(level.share)}`}>
            <line x1="0" x2="300" y1="30" y2="30" stroke="var(--border)" strokeDasharray="4 4" />
            <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <figcaption className="text-xs text-muted">Posledních {level.history.length} dní, čárkovaně je 100 %.</figcaption>
        </figure>
      ) : null}
      <p>Dnes <strong>{amount(level.today)}</strong> z doporučených {amount(app.targets.daily[n])}.</p>
      {level.over ? <p className="text-sm font-medium text-over">Dnes je to nad horní bezpečnou mezí {info.upper} {info.unit}. Víc není lepší.</p> : null}
      {info.note ? <p className="text-sm text-muted">{info.note}</p> : null}
      {top.length ? (
        <section>
          <h3 className="mb-1 font-semibold">Co ho nejvíc plnilo</h3>
          <ul className="text-sm">{top.map(([name, x]) => <li key={name} className="flex justify-between py-1"><span>{name}</span><span className="tabular-nums text-muted">{amount(x)}</span></li>)}</ul>
          {guessed / total >= 0.005 ? <p className="mt-1 text-xs text-muted">{percent(guessed / total)} je odhad podle podobných potravin, na obalu to nebylo.</p> : null}
        </section>
      ) : null}
      {n === "water" ? null : <Button onClick={onRecipes}>Recepty, které ho doplní</Button>}
      <p className="text-xs text-muted">Je to odhad z toho, co si zapíšeš, ne zdravotní vyšetření.</p>
    </Sheet>
  );
}
