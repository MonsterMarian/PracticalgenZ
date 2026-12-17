"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Mic, X } from "lucide-react";
import { firstSteps, WATER } from "@/components/app-actions";
import { AddFlow, MealForm, WhenField } from "@/looks/regal/add-flow";
import { eatChange, useApp } from "@/components/app-context";
import { Rest, TakeSheet, TileButton } from "@/looks/regal/fridge-screen";
import { amountOf, ItemPicker, NutritionTable } from "@/looks/regal/item-parts";
import { Barcode, Picture } from "@/looks/regal/shelf";
import { SpeakSheet } from "@/looks/regal/speak-sheet";
import { Bar, Button, NumberField, Section, Segments, Sheet, TONES } from "@/looks/regal/ui";
import { notify } from "@/lib/toast";
import { getUser } from "@/lib/account";
import { addDays, dayOf, formatDiaryDay } from "@/lib/days";
import { tick } from "@/lib/feel";
import { freshness, tilesOf, type Pack, type Tile } from "@/lib/fridge";
import { change, type Eat, type Ref } from "@/lib/model";
import {
  dayTotals, enoughOf, fromHome, helpers, knowsBody, limitTone, NUTRIENT_NAMES, scale, STOCKS, takenOn, weekBudget, weekWatch,
  type Enough, type Limit, type StockNutrient,
} from "@/lib/nutrition";
import { commit } from "@/lib/store";

const percent = (x: number) => `${Math.round(x * 100)} %`;
const whole = (x: number) => Math.round(x).toLocaleString("cs-CZ");
const litres = (ml: number) => (ml / 1000).toLocaleString("cs-CZ", { maximumFractionDigits: 1 });
const LIMITS: Limit[] = ["salt", "sugar", "satfat"];
const WEEKDAY = new Intl.DateTimeFormat("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

/** Čárový kód se tiskne jen při otevření appky, ne při každém návratu na Dnes. */
let printed = false;

export function TodayScreen({ onProfile, onFill, onFridge, onScan }: {
  onProfile: () => void; onFill: (n: StockNutrient) => void; onFridge: () => void; onScan: () => void;
}) {
  const app = useApp();
  const { targets, diary, settings, now } = app;
  const [detail, setDetail] = useState<StockNutrient>();
  const [adding, setAdding] = useState<"speak" | "pick" | "meal" | Ref>();
  const [taking, setTaking] = useState<Tile>();
  useEffect(() => {
    printed = true;
  }, []);
  const current = dayOf(now);
  const totals = dayTotals(diary, current);
  const ending = tilesOf(app.mine).filter((t) => freshness(t.expires, now));
  const me = app.state.members.find((m) => m.id === app.uid);

  return (
    <main className="page flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="display text-5xl leading-none">Dnes</h1>
            <p className="mt-1 text-[0.9375rem] text-muted first-letter:uppercase">{WEEKDAY.format(now)}</p>
          </div>
          <button
            type="button" onClick={onProfile} aria-label="Profil a nastavení"
            className="press display grid size-12 place-items-center rounded-2xl bg-foreground text-2xl leading-none text-background"
            style={me?.color ? { background: me.color, color: "#fff" } : undefined}
          >
            {(me?.nick || getUser()?.email || "?").slice(0, 1).toUpperCase()}
          </button>
        </header>
        <FirstSteps onScan={onScan} onSpeak={() => setAdding("speak")} />
        <EnergyTag totals={totals} />
        <div className="flex gap-3">
          <Button className="flex-[2]" onClick={() => setAdding("speak")}><Mic size={22} strokeWidth={2.5} /> Řekni, co jíš</Button>
          <Button look="soft" className="flex-1" onClick={() => setAdding("pick")}>Vybrat</Button>
        </div>
      </div>

      <EnoughTubes onOpen={setDetail} onTake={setTaking} />

      <section className="card flex flex-col gap-5 p-5">
        {settings.hideKcal ? null : (
          <Bar
            name="Bílkoviny" value={`${whole(totals.protein ?? 0)} z ${whole(targets.daily.protein)} g`} tone="good"
            share={(totals.protein ?? 0) / targets.daily.protein} onClick={() => setDetail("protein")}
          />
        )}
        <Water total={totals.water ?? 0} goal={targets.daily.water} onDetail={() => setDetail("water")} />
      </section>

      {ending.length ? (
        <section>
          <div className="flex items-end justify-between gap-3">
            <h2 className="display text-3xl leading-none">Sněz první</h2>
            {ending.length > 3 ? <button type="button" onClick={onFridge} className="-my-3 min-h-11 font-semibold underline decoration-2 underline-offset-4">Všech {ending.length}</button> : null}
          </div>
          <ul className="shelf">{ending.slice(0, 3).map((t) => <li key={t.packs[0].key}><TileButton tile={t} onClick={() => setTaking(t)} /></li>)}<Rest count={Math.min(3, ending.length)} /></ul>
        </section>
      ) : null}

      <Diary onAdd={() => setAdding("pick")} onMeal={() => setAdding("meal")} />
      <Supplements />
      <Watch />

      {detail ? (
        <StockDetail
          nutrient={detail} onClose={() => setDetail(undefined)}
          onTake={(tile) => {
            setDetail(undefined);
            setTaking(tile);
          }}
          onRecipes={() => {
            onFill(detail);
            setDetail(undefined);
          }}
        />
      ) : null}
      {adding === "speak" ? <SpeakSheet onClose={() => setAdding(undefined)} /> : adding === "pick" ? (
        <ItemPicker title="Co to bylo?" onClose={() => setAdding(undefined)} onPick={setAdding} onText={() => setAdding("meal")} />
      ) : adding === "meal" ? (
        <MealForm onClose={() => setAdding(undefined)} />
      ) : adding ? (
        <AddFlow
          itemRef={adding} start="eat" onClose={() => setAdding(undefined)}
          onEatExisting={() => {
            setTaking(tilesOf(app.mine).find((t) => t.ref === adding));
            setAdding(undefined);
          }}
        />
      ) : null}
      {taking ? <TakeSheet tile={taking} onClose={() => setTaking(undefined)} /> : null}
    </main>
  );
}

/** Jediné obří číslo obrazovky. Kdo má kalorie skryté, vidí na jejich místě bílkoviny. */
function EnergyTag({ totals }: { totals: ReturnType<typeof dayTotals> }) {
  const { diary, targets, model, settings, now } = useApp();
  const week = weekBudget(diary, targets, model.incomplete, now);
  const [eaten, goal, unit] = settings.hideKcal
    ? [totals.protein ?? 0, targets.daily.protein, "g bílkovin"]
    : [totals.kcal ?? 0, week?.today, "kcal"];
  const left = goal === undefined ? undefined : goal - eaten;
  return (
    <section className="rounded-[1.25rem] bg-accent px-5 pb-4 pt-4 text-accent-foreground">
      <p className="font-semibold">{left === undefined ? "Dnes snědeno" : left >= 0 ? "Na dnešek zbývá" : "Dnes nad plán"}</p>
      <p className="display mt-1 flex items-start gap-1.5 font-black leading-[0.78]">
        <span className="text-[clamp(5.5rem,31vw,9rem)] tracking-[-0.015em]">{whole(Math.abs(left ?? eaten))}</span>
        <span className="pt-[0.15em] text-3xl leading-none">{unit}</span>
      </p>
      {goal ? (
        <>
          <Barcode intro={!printed} share={eaten / goal} label={`Snědeno ${percent(eaten / goal)} dnešního plánu`} className="mt-5 h-12" />
          <p className="mt-2 flex justify-between gap-3 text-[0.9375rem] font-semibold tabular-nums"><span>Snědeno {whole(eaten)}</span><span>Plán {whole(goal)}</span></p>
        </>
      ) : null}
    </section>
  );
}

const GLASS = 250;

/** Řada sklenic: ťuknutí kamkoli naleje další. */
function Water({ total, goal, onDetail }: { total: number; goal: number; onDetail: () => void }) {
  const app = useApp();
  const glasses = Math.max(Math.round(goal / GLASS), Math.min(12, Math.ceil(total / GLASS)));
  const drink = (g: number) => {
    const water = app.item(WATER);
    if (!water) return;
    tick();
    notify(`Voda ${g} ml.`, commit([eatChange(water, g, new Date().toISOString())]));
  };
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <button type="button" onClick={onDetail} className="-my-2.5 min-h-11 font-semibold">Voda</button>
        <span className="text-[0.9375rem] tabular-nums text-muted">{litres(total)} z {litres(goal)} l</span>
      </div>
      <div className="mt-2 flex items-stretch gap-3">
        <button type="button" aria-label="Přidat sklenici vody, 250 ml" onClick={() => drink(GLASS)} className="press flex min-h-12 flex-1 items-end gap-1">
          {Array.from({ length: glasses }, (_, i) => {
            const fill = Math.min(1, Math.max(0, total / GLASS - i));
            return (
              <svg key={i} viewBox="0 0 24 34" aria-hidden className="min-w-0 max-w-8 flex-1">
                <clipPath id={`glass${i}`}><path d="M1.500 1h21l-2.200 29a3 3 0 0 1-3 3H6.700a3 3 0 0 1-3-3Z" /></clipPath>
                <g clipPath={`url(#glass${i})`}>
                  <rect width="24" height="34" fill="var(--rail)" />
                  <rect width="24" height="34" fill="var(--water)" style={{ transform: `translateY(${(1 - fill * 0.86) * 34}px)`, transition: "transform 0.6s var(--spring)" }} />
                </g>
              </svg>
            );
          })}
        </button>
        <button type="button" aria-label="Přidat půl litru vody" onClick={() => drink(500)} className="press min-h-12 rounded-xl bg-control px-3.5 font-bold tabular-nums">+0,5 l</button>
      </div>
    </div>
  );
}

const SHORT: Partial<Record<StockNutrient, string>> = { vitA: "Vit. A", vitC: "Vit. C", vitD: "Vit. D", b12: "B12" };
const VIEWS = [["today", "Dnes"], ["body", "Dlouhodobě"]] as const;
/** Trubice ukáže i trochu přes plnou zásobu, 100 % je čárkou. */
const TUBE_TOP = 1.2;

/** Hlavní otázka celé appky. Dokud nevím, co má člověk v těle, ukazuje dnešek. */
function EnoughTubes({ onOpen, onTake }: { onOpen: (n: StockNutrient) => void; onTake: (tile: Tile) => void }) {
  const { model, targets, mine } = useApp();
  const [view, setView] = useState<"today" | "body">(knowsBody(model) ? "body" : "today");
  const list = enoughOf(model, targets, view === "today");
  const help = fromHome(list, mine, targets);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="display flex items-end justify-between gap-3 text-3xl leading-none">Máš dost? <span><span className="text-5xl leading-[0.8]">{list.filter((x) => x.enough).length}</span> z {list.length}</span></h2>
      <Segments label="Období" options={VIEWS} value={view} onChange={setView} />
      <ul className="grid grid-cols-6 gap-x-2 gap-y-4">{list.map((x) => <Tube key={x.n} {...x} estimate={view === "body"} onClick={() => onOpen(x.n)} />)}</ul>
      {view === "body" && !knowsBody(model) ? <p className="text-[0.9375rem] text-muted">Bledé je zatím odhad. Zpřesní se, jak budeš zapisovat jídlo.</p> : null}
      {help ? <FromHome n={help.n} packs={help.packs} onTake={onTake} /> : null}
    </section>
  );
}

/** Šrafování znamená odhad, dnešní příjem ale odhad není. */
function Tube({ n, share, tone, enough, estimate, onClick }: Enough & { estimate: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-label={`${STOCKS[n].name}: ${tone === "over" ? "nad bezpečnou mezí" : percent(share)}`} className="press flex w-full flex-col items-center gap-1.5">
        <span className="relative block h-20 w-full overflow-hidden rounded-t-[0.3125rem] rounded-b-3xl bg-rail">
          <span className={`absolute inset-x-0 bottom-0 transition-[height] duration-700 ease-spring ${TONES[tone === "muted" && !estimate ? "energy" : tone]}`} style={{ height: `${(Math.min(share, TUBE_TOP) / TUBE_TOP) * 100}%` }} />
          <span className="absolute inset-x-0 border-t-2 border-foreground/55" style={{ bottom: `${100 / TUBE_TOP}%` }} />
          {enough && tone !== "over" ? <Check size={22} strokeWidth={4} aria-hidden className="absolute inset-x-0 bottom-3 mx-auto text-white" /> : null}
        </span>
        <span aria-hidden className="display whitespace-nowrap text-[min(1rem,4vw)] leading-none">{SHORT[n] ?? STOCKS[n].name}</span>
        <span aria-hidden className="text-[0.8125rem] leading-none tabular-nums text-muted">{percent(share)}</span>
      </button>
    </li>
  );
}

/** Co z domova tuhle živinu doplní, jako na polici. */
function FromHome({ n, packs, onTake }: { n: StockNutrient; packs: Pack[]; onTake: (tile: Tile) => void }) {
  const { mine } = useApp();
  const tiles = tilesOf(mine).filter((t) => packs.some((p) => t.packs.includes(p)));
  return (
    <div>
      <p className="leading-snug"><strong>{STOCKS[n].name}</strong> doplníš z toho, co máš doma:</p>
      <ul className="shelf">{tiles.map((t) => <li key={t.packs[0].key}><TileButton tile={t} onClick={() => onTake(t)} /></li>)}<Rest count={tiles.length} /></ul>
    </div>
  );
}

/** Dokud člověk nemá nic doma nebo nic zapsaného, vede ho to po krocích. */
function FirstSteps({ onScan, onSpeak }: { onScan: () => void; onSpeak: () => void }) {
  const { stocked, logged } = firstSteps(useApp());
  if (stocked && logged) return null;
  const step = (nth: number, done: boolean, next: boolean, title: string, note: string, onClick: () => void) => (
    <li>
      <button type="button" onClick={onClick} className="press flex w-full items-center gap-4 py-2.5 text-left">
        <span aria-hidden className={`display grid h-11 w-9 shrink-0 place-items-center rounded-[0.3125rem] text-3xl leading-none ${next ? "bg-accent text-accent-foreground" : "bg-control"}`}>{done ? <Check size={22} strokeWidth={4} /> : nth}</span>
        <span className="min-w-0 flex-1 leading-snug"><span className={`block font-bold ${done ? "text-muted line-through" : ""}`}>{title}</span><span className="text-[0.9375rem] text-muted">{note}</span></span>
        <ChevronRight size={22} strokeWidth={2.5} aria-hidden className="shrink-0" />
      </button>
    </li>
  );
  return (
    <section className="receipt">
      <h2 className="display mb-1 text-3xl leading-none">Jak začít</h2>
      <ol className="divide-y-2 divide-dashed">
        {step(1, stocked, !stocked, "Naskenuj, co máš doma", stocked ? "Hotovo. Další věci přidáš kdykoli." : "Lednici, mrazák i spíž, věc po věci.", onScan)}
        {step(2, logged, stocked && !logged, "Řekni, co jíš", "Spočítám, co ti to dalo, a uberu to z lednice.", onSpeak)}
      </ol>
    </section>
  );
}
function Diary({ onAdd, onMeal }: { onAdd: () => void; onMeal: () => void }) {
  const app = useApp();
  const current = dayOf(app.now);
  const [day, setDay] = useState(current);
  const [open, setOpen] = useState<string>();
  const all = Object.entries(app.state.eat).filter(([, e]) => dayOf(e.at) === day).sort(([, a], [, b]) => a.at.localeCompare(b.at));
  // Sklenice vody jsou na účtence jeden řádek, ťuknutí otevře tu poslední.
  const list = all.filter(([, e]) => e.ref !== WATER);
  const glasses = all.filter(([, e]) => e.ref === WATER);
  const lastGlass = glasses.at(-1)?.[0];
  const complete = Boolean(app.state.day[day]?.complete);
  const record = open ? app.state.eat[open] : undefined;
  const kcal = !app.settings.hideKcal;
  const meals = Object.entries(app.state.meal);
  return (
    <section>
      <div className="receipt relative">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Předchozí den" onClick={() => setDay(addDays(day, -1))} className="press -ml-2 grid size-11 place-items-center"><ChevronLeft size={24} strokeWidth={2.5} /></button>
          <h2 className="display text-3xl leading-none">Snědeno {formatDiaryDay(day, app.now)}</h2>
          <button type="button" aria-label="Další den" disabled={day >= current} onClick={() => setDay(addDays(day, 1))} className="press -mr-2 grid size-11 place-items-center disabled:opacity-25"><ChevronRight size={24} strokeWidth={2.5} /></button>
        </div>
        {all.length ? (
          <ul className="mt-2">
            {list.map(([id, e]) => (
              <Line
                key={id} name={e.name} icon={(e.ref && app.item(e.ref)?.icon) || "jidlo"}
                value={kcal ? whole(e.n.kcal ?? 0) : `${whole(e.g)} g`} onClick={() => setOpen(id)}
              />
            ))}
            {lastGlass ? <Line name="Voda" icon="voda" value={`${litres(glasses.reduce((s, [, e]) => s + e.g, 0))} l`} onClick={() => setOpen(lastGlass)} /> : null}
          </ul>
        ) : <p className="py-5 text-center text-muted">{day === current ? "Zatím nic. Co jsi dneska měl nebo měla?" : "Nic zapsaného."}</p>}
        {list.length && kcal ? (
          <p className="mt-2 flex items-end justify-between border-t-3 border-dashed border-edge pt-3.5">
            <span className="font-bold">Celkem</span>
            <span className="display text-5xl leading-[0.8]">{whole(dayTotals(app.diary, day).kcal ?? 0)} <span className="text-2xl">kcal</span></span>
          </p>
        ) : null}
        {day === current ? (
          <div className="mt-5 flex gap-3">
            <Button look="soft" className="flex-1 px-3" onClick={onAdd}>Zapsat jídlo</Button>
            <Button look="soft" className="flex-1 px-3" onClick={onMeal}>Složit jídlo</Button>
          </div>
        ) : null}
        {meals.length && day === current ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {meals.map(([id, meal]) => (
              <li key={id} className="flex items-center rounded-xl bg-control">
                <button
                  type="button" className="min-h-11 pl-4 pr-1 text-[0.9375rem] font-semibold"
                  onClick={() => {
                    const at = new Date().toISOString();
                    const changes = meal.parts.flatMap((p) => {
                      const item = app.item(p.ref);
                      return item ? [eatChange(item, p.g, at)] : [];
                    });
                    tick();
                    notify(changes.length ? `${meal.name}: zapsáno.` : "Složky tohohle jídla už neznám.", changes.length ? commit(changes) : undefined);
                  }}
                >
                  {meal.name}
                </button>
                <button type="button" aria-label={`Smazat ${meal.name}`} onClick={() => notify("Smazáno.", commit([change("meal", id, null)]))} className="grid size-11 place-items-center text-muted"><X size={17} strokeWidth={2.5} /></button>
              </li>
            ))}
          </ul>
        ) : null}
        {all.length ? (
          <label className="mt-4 flex min-h-11 items-center gap-3 font-medium">
            <input type="checkbox" className="tick" checked={complete} onChange={(e) => commit([change("day", day, { ...app.state.day[day], complete: e.target.checked })])} />
            Mám zapsáno všechno
          </label>
        ) : null}
        {app.model.incomplete.has(day) ? <p className="mt-2 text-[0.9375rem] text-muted">Den vypadá nedopsaný, pro zásoby v těle ho doplňuju tvým průměrem.</p> : null}
        {complete ? (
          <span key={day} aria-hidden className="stamp display pointer-events-none absolute bottom-6 right-5 -rotate-12 rounded-md border-3 border-good px-2.5 py-1 text-2xl leading-none text-good [animation-delay:0s]">Zapsáno</span>
        ) : null}
      </div>
      {open && record ? <EatSheet id={open} record={record} onClose={() => setOpen(undefined)} /> : null}
    </section>
  );
}

function Line({ name, icon, value, onClick }: { name: string; icon: string; value: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="press flex min-h-13 w-full items-center gap-2.5 text-left">
        <Picture item={{ name, icon }} className="size-9 text-base" />
        <span className="min-w-0 font-medium leading-tight">{name}</span>
        <span aria-hidden className="leader mb-[1.1em]" />
        <span className="shrink-0 font-bold tabular-nums">{value}</span>
      </button>
    </li>
  );
}

function Supplements() {
  const app = useApp();
  const current = dayOf(app.now);
  const daily = Object.entries(app.state.supplement).filter(([, s]) => s.from <= current && (!s.to || current <= s.to));
  const skipped = app.state.day[current]?.skipped ?? [];
  if (!daily.length) return null;
  return (
    <section>
      <h2 className="display text-3xl leading-none">Dnešní doplňky</h2>
      <ul className="mt-2">
        {daily.map(([id, s]) => (
          <li key={id}>
            <label className="flex min-h-14 items-center gap-3 font-semibold">
              <Picture item={{ name: s.name, icon: "doplnky" }} className="size-10" />
              <span className="flex-1">{s.name}</span>
              <input
                type="checkbox" checked={!skipped.includes(id)} className="tick"
                onChange={(e) => commit([change("day", current, { ...app.state.day[current], skipped: e.target.checked ? skipped.filter((x) => x !== id) : [...skipped, id] })])}
              />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Watch() {
  const { diary, targets, now } = useApp();
  const totals = dayTotals(diary, dayOf(now));
  const week = weekWatch(diary.eats, now);
  const over = LIMITS.filter((k) => (totals[k] ?? 0) > targets.limits[k]).map((k) => NUTRIENT_NAMES[k][0].toLowerCase());
  return (
    <div className="border-b">
      <Section title="Na co si dát pozor" note={over.length ? `Dnes přes: ${over.join(", ")}` : "Sůl, cukry a nasycené tuky jsou v pohodě"}>
        {LIMITS.map((k) => {
          const share = (totals[k] ?? 0) / targets.limits[k];
          return <Bar key={k} name={`${NUTRIENT_NAMES[k][0]} dnes`} value={`${(Math.round((totals[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} z ${Math.round(targets.limits[k])} g`} share={share} tone={limitTone(share)} />;
        })}
        <dl>
          <dt className="mb-1 font-bold">Posledních 7 dní</dt>
          {([
            ["Alkohol, dávky po 10 g", week.drinks.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })],
            ["Uzeniny", `${Math.round(week.processedMeat)} g`],
            ["Energie z ultrazpracovaného", percent(week.upfShare)],
          ]).map(([name, value]) => <dd key={name} className="flex py-1">{name}<span aria-hidden className="leader mx-2" /><span className="font-semibold tabular-nums">{value}</span></dd>)}
        </dl>
        {week.drinks ? <p className="text-[0.9375rem] text-muted">Bezpečné množství alkoholu neexistuje.</p> : null}
      </Section>
    </div>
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
      <div className="border-b"><Section title="Živiny"><NutritionTable n={record.n} est={record.est} /></Section></div>
    </Sheet>
  );
}

function StockDetail({ nutrient: n, onClose, onRecipes, onTake }: { nutrient: StockNutrient; onClose: () => void; onRecipes: () => void; onTake: (tile: Tile) => void }) {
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
  const points = level.history.map((v, i) => [(i / Math.max(1, days - 1)) * 300, 92 - Math.min(v, 1.6) * 55]);
  const path = points.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <Sheet title={info.name} onClose={onClose} footer={n === "water" ? undefined : <Button className="flex-1" onClick={onRecipes}>Najít jídlo, které to doplní</Button>}>
      <div>
        <p className="display flex items-start gap-1 font-black leading-[0.78]"><span className="text-[6.5rem]">{Math.round(level.share * 100)}</span><span className="pt-[0.1em] text-4xl leading-none">%</span></p>
        <p className="mt-3 text-muted">{level.estimate ? "Zatím odhad. Potřebuju víc zapsaných dní." : "Zásoba v těle. 100 % má ten, kdo jí každý den přesně doporučené množství."}</p>
      </div>
      {days > 1 ? (
        <figure>
          <svg viewBox="0 0 300 96" className="w-full overflow-visible" role="img" aria-label={`Vývoj za ${days} dní, teď ${percent(level.share)}`}>
            <polygon points={`0,96 ${path} 300,96`} fill="var(--rail)" />
            <line x1="0" x2="300" y1="37" y2="37" stroke="var(--edge)" strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" />
            <polyline points={path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx="300" cy={points.at(-1)?.[1]} r="5" fill="var(--accent)" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          <figcaption className="mt-2 text-sm text-muted">Posledních {days} dní. Tečkovaně je 100 %.</figcaption>
        </figure>
      ) : null}
      <p>Dnes máš <strong>{amount(level.today)}</strong> z doporučených {amount(app.targets.daily[n])}.</p>
      {home.length ? <FromHome n={n} packs={home} onTake={onTake} /> : null}
      {level.over ? <p className="font-semibold text-over">Dnes je to nad horní bezpečnou mezí {info.upper} {info.unit}. Víc není lepší.</p> : null}
      {info.note ? <p className="text-[0.9375rem] text-muted">{info.note}</p> : null}
      {top.length ? (
        <section>
          <h3 className="display mb-1 text-2xl leading-none">Z čeho to máš</h3>
          <ul>{top.map(([name, x]) => <li key={name} className="flex py-1"><span>{name}</span><span aria-hidden className="leader mx-2" /><span className="font-semibold tabular-nums">{amount(x)}</span></li>)}</ul>
          {guessed / total >= 0.005 ? <p className="mt-1 text-sm text-muted">{percent(guessed / total)} je odhad podle podobných potravin, na obalu to nebylo.</p> : null}
        </section>
      ) : null}
      <p className="text-sm text-muted">Je to odhad z toho, co si zapíšeš, ne zdravotní vyšetření.</p>
    </Sheet>
  );
}
