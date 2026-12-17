"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Droplet, Mic, Plus, ScanLine, X, type LucideIcon } from "lucide-react";
import { firstSteps, WATER } from "@/components/app-actions";
import { eatChange, useApp } from "@/components/app-context";
import { AddFlow, MealForm, WhenField } from "@/looks/klasik/add-flow";
import { Tile } from "@/looks/klasik/food";
import { TakeSheet } from "@/looks/klasik/fridge-screen";
import { amountOf, FoodGrid, NutritionTable, PictureGrid, SearchBox } from "@/looks/klasik/item-parts";
import type { Wish } from "@/looks/klasik/recipes-screen";
import { SpeakSheet } from "@/looks/klasik/speak-sheet";
import { Bar, Button, FAB, Group, IconButton, NumberField, PageHead, Pairs, Section, Segments, Sheet } from "@/looks/klasik/ui";
import { addDays, dayOf, formatDiaryDay } from "@/lib/days";
import { tick } from "@/lib/feel";
import { formatGrams, tilesOf, type Pack, type Tile as Stored } from "@/lib/fridge";
import { change, type Eat, type Ref } from "@/lib/model";
import {
  dayTotals, enoughOf, fromHome, helpers, knowsBody, limitTone, NUTRIENT_NAMES, scale, STOCKS, takenOn, weekBudget, weekWatch,
  type Limit, type StockNutrient,
} from "@/lib/nutrition";
import { commit } from "@/lib/store";
import { notify } from "@/lib/toast";

const percent = (x: number) => `${Math.round(x * 100)} %`;
const whole = (x: number) => Math.round(x).toLocaleString("cs-CZ");
const litres = (ml: number) => (ml / 1000).toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
const LIMITS: Limit[] = ["salt", "sugar", "satfat"];
const TIME = new Intl.DateTimeFormat("cs-CZ", { hour: "numeric", minute: "2-digit" });
const WEEKDAY = new Intl.DateTimeFormat("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

const iconOf = (app: ReturnType<typeof useApp>, e: Eat) => (e.ref && app.item(e.ref)?.icon) || e.icon || "jidlo";

type Adding = "speak" | "pick" | "meal" | { ref: Ref };

export function TodayScreen({ onCook, onScan }: { onCook: (wish: Wish) => void; onScan: () => void }) {
  const app = useApp();
  const [back, setBack] = useState(0);
  const [open, setOpen] = useState<string>();
  const [detail, setDetail] = useState<StockNutrient>();
  const [adding, setAdding] = useState<Adding>();
  const [taking, setTaking] = useState<Stored>();
  const day = addDays(dayOf(app.now), -back);
  const current = back === 0;
  const eats = Object.entries(app.state.eat).filter(([, e]) => dayOf(e.at) === day).sort(([, a], [, b]) => a.at.localeCompare(b.at));
  const record = open ? app.state.eat[open] : undefined;
  const takeFrom = (ref: Ref) => setTaking(tilesOf(app.mine).find((t) => t.ref === ref));

  return (
    <main className="page flex flex-col gap-5">
      <PageHead title={formatDiaryDay(day, app.now)} hint={<span className="inline-block first-letter:uppercase">{WEEKDAY.format(new Date(`${day}T12:00`))}</span>}>
        <IconButton label="Předchozí den" className="border border-edge" onClick={() => setBack(back + 1)}><ChevronLeft size={21} /></IconButton>
        <IconButton label="Další den" disabled={current} className="ml-1 border border-edge disabled:opacity-35" onClick={() => setBack(back - 1)}><ChevronRight size={21} /></IconButton>
      </PageHead>

      {current ? <FirstSteps onScan={onScan} onSpeak={() => setAdding("speak")} /> : null}
      {current ? <EnoughCard onOpen={setDetail} onTake={takeFrom} /> : null}
      <Summary day={day} current={current} onDetail={setDetail} />
      <Meals day={day} current={current} eats={eats} onOpen={setOpen} />
      {current ? (
        <>
          <Supplements />
          <Watch />
          <div className="fab flex gap-2">
            <button type="button" aria-label="Vybrat jídlo ze seznamu" onClick={() => setAdding("pick")} className={`${FAB} w-13 justify-center border bg-popover text-foreground`}><Plus size={23} /></button>
            <button type="button" onClick={() => setAdding("speak")} className={`${FAB} bg-accent pl-4 pr-5 text-accent-foreground`}><Mic size={21} strokeWidth={2.25} /> Řekni, co jíš</button>
          </div>
        </>
      ) : <Button look="soft" onClick={() => setBack(0)}>Zpátky na dnešek</Button>}

      {open && record ? <EatSheet key={open} id={open} record={record} onClose={() => setOpen(undefined)} /> : null}
      {detail ? (
        <StockDetail
          nutrient={detail} onClose={() => setDetail(undefined)}
          onRecipes={() => {
            onCook({ nutrient: detail });
            setDetail(undefined);
          }}
          onTake={(ref) => {
            setDetail(undefined);
            takeFrom(ref);
          }}
        />
      ) : null}
      {adding === "speak" ? <SpeakSheet onClose={() => setAdding(undefined)} /> : null}
      {adding === "pick" ? <EatPicker onClose={() => setAdding(undefined)} onAdd={setAdding} onTake={setTaking} /> : null}
      {adding === "meal" ? <MealForm onClose={() => setAdding(undefined)} /> : null}
      {typeof adding === "object" ? (
        <AddFlow
          itemRef={adding.ref} start="eat" onClose={() => setAdding(undefined)}
          onEatExisting={() => {
            takeFrom(adding.ref);
            setAdding(undefined);
          }}
        />
      ) : null}
      {taking ? <TakeSheet tile={taking} onClose={() => setTaking(undefined)} /> : null}
    </main>
  );
}

/** Dokud člověk nemá nic doma nebo nic zapsaného, vede ho to po krocích. */
function FirstSteps({ onScan, onSpeak }: { onScan: () => void; onSpeak: () => void }) {
  const { stocked, logged } = firstSteps(useApp());
  if (stocked && logged) return null;
  const step = (done: boolean, next: boolean, Icon: LucideIcon, title: string, note: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="row flex min-h-18 w-full items-center gap-3.5 px-4 py-3 text-left">
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${next ? "bg-accent text-accent-foreground" : done ? "bg-accent-soft text-accent" : "bg-control text-muted"}`}>{done ? <Check size={21} strokeWidth={3} aria-label="Hotovo" /> : <Icon size={21} />}</span>
      <span className="min-w-0 flex-1 leading-snug"><span className={`block font-semibold ${done ? "text-muted" : ""}`}>{title}</span><span className="text-[0.9375rem] text-muted">{note}</span></span>
      <ChevronRight size={20} className="shrink-0 text-muted" />
    </button>
  );
  return (
    <Group title="Jak začít">
      {step(stocked, !stocked, ScanLine, "Naskenuj, co máš doma", stocked ? "Hotovo. Další věci přidáš kdykoli." : "Lednici, mrazák i spíž, věc po věci.", onScan)}
      {step(logged, stocked && !logged, Mic, "Řekni, co jíš", "Spočítám, co ti to dalo, a uberu to z lednice.", onSpeak)}
    </Group>
  );
}

const VIEWS = [["today", "Dnes"], ["body", "Dlouhodobě"]] as const;

/** Hlavní otázka celé appky. Dokud nevím, co má člověk v těle, ukazuje dnešek. */
function EnoughCard({ onOpen, onTake }: { onOpen: (n: StockNutrient) => void; onTake: (ref: Ref) => void }) {
  const { model, targets, mine } = useApp();
  const [view, setView] = useState<"today" | "body">(knowsBody(model) ? "body" : "today");
  const list = enoughOf(model, targets, view === "today");
  const help = fromHome(list, mine, targets);
  return (
    <section className="card flex flex-col gap-4 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Máš dost?</h2>
        <p className="text-muted"><strong className="text-2xl font-bold tabular-nums text-foreground">{list.filter((x) => x.enough).length}</strong> z {list.length}</p>
      </div>
      <Segments label="Období" options={VIEWS} value={view} onChange={setView} />
      <div className="grid grid-cols-2 gap-x-5 gap-y-1">
        {list.map(({ n, share, tone, enough }) => (
          <Bar
            key={n} name={STOCKS[n].name} share={share} tone={tone} onClick={() => onOpen(n)}
            value={tone === "over" ? "nad mezí" : enough ? <Check size={17} strokeWidth={3} aria-label={percent(share)} className="translate-y-0.5 text-accent" /> : percent(share)}
          />
        ))}
      </div>
      {view === "body" && !knowsBody(model) ? <p className="text-sm text-muted">Světlé je zatím odhad. Zpřesní se, jak budeš zapisovat jídlo.</p> : null}
      {help ? <FromHome n={help.n} packs={help.packs} onTake={onTake} /> : null}
    </section>
  );
}

/** Co z domova tuhle živinu doplní. */
function FromHome({ n, packs, onTake }: { n: StockNutrient; packs: Pack[]; onTake: (ref: Ref) => void }) {
  return (
    <div className="rounded-xl bg-accent-soft p-3">
      <p className="mb-2 text-[0.9375rem] leading-snug"><strong className="font-semibold">{STOCKS[n].name}</strong> doplníš z toho, co máš doma:</p>
      <div className="flex gap-2">
        {packs.map(({ item }) => (
          <button key={item.ref} type="button" onClick={() => onTake(item.ref)} className="press flex min-w-0 flex-1 flex-col items-center gap-1 text-center text-[0.8125rem] font-medium leading-tight">
            <Tile item={item} className="size-13" /><span className="line-clamp-2">{item.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const RADIUS = 52;
const ROUND = 2 * Math.PI * RADIUS;

/** Kruh s energií a pod ním bílkoviny a voda. Kdo má kalorie skryté, vidí v kruhu bílkoviny. */
function Summary({ day, current, onDetail }: { day: string; current: boolean; onDetail: (n: StockNutrient) => void }) {
  const app = useApp();
  const { diary, targets, model, settings, now } = app;
  const totals = dayTotals(diary, day);
  const protein = totals.protein ?? 0;
  const [eaten, goal, unit] = settings.hideKcal
    ? [protein, targets.daily.protein, "g bílkovin"] as const
    : [totals.kcal ?? 0, current ? weekBudget(diary, targets, model.incomplete, now)?.today : targets.kcal, "kcal"] as const;
  const left = current && goal !== undefined ? goal - eaten : undefined;
  const water = totals.water ?? 0;
  const drink = (g: number) => {
    const item = app.item(WATER);
    if (!item) return;
    tick();
    notify(`Voda ${g} ml.`, commit([eatChange(item, g, new Date().toISOString())]));
  };
  return (
    <section className="card flex flex-col gap-5 p-4">
      <div className="flex items-center gap-[min(1.25rem,4vw)]">
        <div className="relative grid size-[min(8.5rem,34vw)] shrink-0 place-items-center">
          <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0 -rotate-90">
            <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="var(--rail)" strokeWidth="10" />
            <circle
              cx="60" cy="60" r={RADIUS} fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round" strokeDasharray={ROUND}
              strokeDashoffset={ROUND * (1 - Math.min(1, goal ? eaten / goal : 0))} className={`transition-[stroke-dashoffset] duration-700 ease-snap ${eaten ? "" : "opacity-0"}`}
            />
          </svg>
          <p className="text-center"><span className="block text-[1.75rem] font-bold leading-none tracking-tight tabular-nums">{whole(Math.abs(left ?? eaten))}</span><span className="mt-1 block text-[0.8125rem] leading-tight text-muted">{unit}<br />{left === undefined ? "snědeno" : left >= 0 ? "zbývá" : "nad plán"}</span></p>
        </div>
        <div className="min-w-0 flex-1">
          <Pairs rows={[["Snědeno", whole(eaten)], ["Plán", goal ? whole(goal) : "bez cíle"], ...(goal ? [["Splněno", percent(eaten / goal)] as [string, string]] : [])]} />
        </div>
      </div>
      {settings.hideKcal ? null : <Bar name="Bílkoviny" value={`${whole(protein)} z ${whole(targets.daily.protein)} g`} share={protein / targets.daily.protein} tone="good" onClick={() => onDetail("protein")} />}
      <div className="flex flex-col gap-3">
        <Bar name="Voda" value={`${litres(water)} z ${litres(targets.daily.water)} l`} share={water / targets.daily.water} tone="water" onClick={() => onDetail("water")} />
        {current ? (
          <div className="grid grid-cols-2 gap-2">
            {[250, 500].map((g) => <Button key={g} small look="soft" onClick={() => drink(g)}><Droplet size={17} className="fill-water text-water" /> {g} ml</Button>)}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Meals({ day, current, eats, onOpen }: { day: string; current: boolean; eats: [string, Eat][]; onOpen: (id: string) => void }) {
  const app = useApp();
  const kcal = !app.settings.hideKcal;
  // Sklenice vody jsou jeden řádek, ťuknutí otevře tu poslední.
  const glasses = eats.filter(([, e]) => e.ref === WATER);
  const lastGlass = glasses.at(-1);
  const row = (id: string, e: Eat, value: string) => {
    const item = e.ref && app.item(e.ref);
    return (
      <button key={id} type="button" onClick={() => onOpen(id)} className="row flex w-full items-center gap-3 px-3 py-2 text-left">
        <Tile item={{ name: e.name, icon: iconOf(app, e) }} className="size-11" />
        <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{e.name}</span><span className="text-sm text-muted">{TIME.format(new Date(e.at))}, {item ? amountOf(item, e.g) : formatGrams(e.g)}</span></span>
        <span className="shrink-0 tabular-nums">{value}</span>
      </button>
    );
  };
  if (!eats.length) return <p className="rounded-2xl border border-dashed border-edge px-6 py-7 text-center text-[0.9375rem] text-muted">{current ? "Zatím nic. Zapiš, co sníš, a uvidíš, co ti to dalo." : "Nic zapsaného."}</p>;
  return (
    <section>
      <Group title="Jídla" note={kcal ? "kcal" : undefined}>
        {eats.filter(([, e]) => e.ref !== WATER).map(([id, e]) => row(id, e, kcal ? whole(e.n.kcal ?? 0) : `${whole(e.g)} g`))}
        {lastGlass ? row(lastGlass[0], { ...lastGlass[1], g: glasses.reduce((s, [, e]) => s + e.g, 0) }, "") : null}
        <label className="flex min-h-13 items-center gap-3 px-4 py-2.5 font-medium">
          <input
            type="checkbox" className="tick" checked={Boolean(app.state.day[day]?.complete)}
            onChange={(e) => {
              tick();
              commit([change("day", day, { ...app.state.day[day], complete: e.target.checked })]);
            }}
          />
          Mám zapsáno všechno
        </label>
      </Group>
      {app.model.incomplete.has(day) ? <p className="mt-2 px-1 text-sm text-muted">Den vypadá nedopsaný, pro zásoby v těle ho doplňuju tvým průměrem.</p> : null}
    </section>
  );
}

/** Nejčastěji člověk jí to, co má doma, proto je to první. */
function EatPicker({ onClose, onAdd, onTake }: { onClose: () => void; onAdd: (a: Adding) => void; onTake: (tile: Stored) => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const tiles = tilesOf(app.mine);
  const home = [...new Map(tiles.map((t) => [t.ref, t.item])).values()].slice(0, 12);
  const eatMeal = (id: string) => {
    const meal = app.state.meal[id];
    const at = new Date().toISOString();
    const changes = meal.parts.flatMap((p) => {
      const item = app.item(p.ref);
      return item ? [eatChange(item, p.g, at)] : [];
    });
    tick();
    notify(changes.length ? `${meal.name}: zapsáno.` : "Složky tohohle jídla už neznám.", changes.length ? commit(changes) : undefined);
    onClose();
  };
  return (
    <Sheet title="Co to bylo?" onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} placeholder="Třeba banán nebo rohlík" />
      {query ? null : (
        <>
          <section>
            <h3 className="mb-2.5 font-semibold">Moje jídla</h3>
            <ul className="flex flex-wrap gap-2">
              {Object.entries(app.state.meal).map(([id, meal]) => (
                <li key={id} className="flex items-center rounded-full bg-control">
                  <button type="button" className="min-h-11 pl-4 pr-1 text-[0.9375rem] font-medium" onClick={() => eatMeal(id)}>{meal.name}</button>
                  <button type="button" aria-label={`Smazat ${meal.name}`} onClick={() => notify("Smazáno.", commit([change("meal", id, null)]))} className="grid size-11 place-items-center text-muted"><X size={17} /></button>
                </li>
              ))}
              <li><button type="button" className="press flex min-h-11 items-center gap-1.5 rounded-full border border-edge pl-3 pr-4 text-[0.9375rem] font-medium" onClick={() => onAdd("meal")}><Plus size={17} /> Složit nové</button></li>
            </ul>
          </section>
          {home.length ? (
            <section>
              <h3 className="mb-2.5 font-semibold">Z domova</h3>
              <PictureGrid
                items={home}
                onPick={(ref) => {
                  const tile = tiles.find((t) => t.ref === ref);
                  if (!tile) return;
                  onClose();
                  onTake(tile);
                }}
              />
            </section>
          ) : null}
        </>
      )}
      <FoodGrid query={query} onPick={(ref) => onAdd({ ref })} />
      {query.trim() ? <Button look="soft" onClick={() => onAdd("meal")}>Složit to z více věcí</Button> : null}
    </Sheet>
  );
}

function Supplements() {
  const app = useApp();
  const current = dayOf(app.now);
  const daily = Object.entries(app.state.supplement).filter(([, s]) => s.from <= current && (!s.to || current <= s.to));
  const skipped = app.state.day[current]?.skipped ?? [];
  if (!daily.length) return null;
  return (
    <Group title="Doplňky">
      {daily.map(([id, s]) => (
        <label key={id} className="flex min-h-13 items-center gap-3 px-4 py-2.5 font-medium">
          <input
            type="checkbox" checked={!skipped.includes(id)} className="tick"
            onChange={(e) => {
              tick();
              commit([change("day", current, { ...app.state.day[current], skipped: e.target.checked ? skipped.filter((x) => x !== id) : [...skipped, id] })]);
            }}
          />
          <span className="flex-1">{s.name}</span>
        </label>
      ))}
    </Group>
  );
}

function Watch() {
  const { diary, targets, now } = useApp();
  const totals = dayTotals(diary, dayOf(now));
  const week = weekWatch(diary.eats, now);
  const over = LIMITS.filter((k) => (totals[k] ?? 0) > targets.limits[k]).map((k) => NUTRIENT_NAMES[k][0].toLowerCase());
  return (
    <Group>
      <Section title="Na co si dát pozor" note={over.length ? <span className="font-medium text-danger">Dnes přes: {over.join(", ")}</span> : "Sůl, cukry a nasycené tuky jsou v pohodě"}>
        {LIMITS.map((k) => {
          const share = (totals[k] ?? 0) / targets.limits[k];
          return <Bar key={k} name={`${NUTRIENT_NAMES[k][0]} dnes`} value={`${(Math.round((totals[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} z ${Math.round(targets.limits[k])} g`} share={share} tone={limitTone(share)} />;
        })}
        <div>
          <p className="mb-1 font-medium">Posledních 7 dní</p>
          <Pairs
            rows={[
              ["Alkohol, dávky po 10 g", week.drinks.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })],
              ["Uzeniny", `${Math.round(week.processedMeat)} g`],
              ["Energie z ultrazpracovaného", percent(week.upfShare)],
            ]}
          />
        </div>
        {week.drinks ? <p className="text-sm text-muted">Bezpečné množství alkoholu neexistuje.</p> : null}
      </Section>
    </Group>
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
              notify("Záznam je smazaný. Doma se nic nezměnilo.", commit([change("eat", id, null)]));
              onClose();
            }}
          >
            Smazat
          </Button>
          <Button className="flex-1" disabled={!g} onClick={save}>Uložit</Button>
        </>
      }
    >
      <NumberField label="Kolik" unit="g" value={g} onChange={setG} hint={item && g && amountOf(item, g) !== formatGrams(g) ? amountOf(item, g) : undefined} />
      <WhenField value={at} onChange={(v) => setAt(v ?? record.at)} />
      <Group><Section title="Živiny"><NutritionTable n={record.n} est={record.est} /></Section></Group>
    </Sheet>
  );
}

function StockDetail({ nutrient: n, onClose, onRecipes, onTake }: { nutrient: StockNutrient; onClose: () => void; onRecipes: () => void; onTake: (ref: Ref) => void }) {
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
  const home = n === "water" ? [] : helpers(app.mine, n, app.targets);
  const days = level.history.length;
  const path = level.history.map((v, i) => `${(i / Math.max(1, days - 1)) * 300},${92 - Math.min(v, 1.6) * 55}`).join(" ");
  return (
    <Sheet title={info.name} onClose={onClose} footer={n === "water" ? undefined : <Button className="flex-1" onClick={onRecipes}>Co uvařit, aby přibyla</Button>}>
      <div>
        <p className="text-5xl font-bold tracking-tight tabular-nums">{percent(level.share)}</p>
        <p className="mt-1.5 text-[0.9375rem] text-muted">{level.estimate ? "Zatím odhad. Potřebuju víc zapsaných dní." : "Zásoba v těle. 100 % má ten, kdo jí každý den přesně doporučené množství."}</p>
      </div>
      {days > 1 ? (
        <figure>
          <svg viewBox="0 0 300 96" className="block w-full rounded-xl bg-control" role="img" aria-label={`Vývoj za ${days} dní, teď ${percent(level.share)}`}>
            <polygon points={`0,96 ${path} 300,96`} fill="var(--accent)" opacity="0.18" />
            <polyline points={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
            <line x1="0" x2="300" y1="37" y2="37" stroke="var(--edge)" strokeWidth="1" strokeDasharray="4 4" />
          </svg>
          <figcaption className="mt-2 text-sm text-muted">Posledních {days} dní. Čárkovaně je 100 %.</figcaption>
        </figure>
      ) : null}
      <p>Dnes máš <strong className="font-semibold">{amount(level.today)}</strong> z doporučených {amount(app.targets.daily[n])}.</p>
      {home.length ? <FromHome n={n} packs={home} onTake={onTake} /> : null}
      {level.over ? <p className="font-medium text-over">Dnes je to nad horní bezpečnou mezí {info.upper} {info.unit}. Víc není lepší.</p> : null}
      {info.note ? <p className="text-[0.9375rem] text-muted">{info.note}</p> : null}
      {top.length ? (
        <section>
          <h3 className="mb-1 font-semibold">Z čeho to máš</h3>
          <Pairs rows={top.map(([name, x]) => [name, amount(x)])} />
          {guessed / total >= 0.005 ? <p className="mt-2 text-sm text-muted">{percent(guessed / total)} je odhad podle podobných potravin, na obalu to nebylo.</p> : null}
        </section>
      ) : null}
      <p className="text-sm text-muted">Je to odhad z toho, co si zapíšeš, ne zdravotní vyšetření.</p>
    </Sheet>
  );
}
