"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Mic, X } from "lucide-react";
import { firstSteps, WATER } from "@/components/app-actions";
import { AddFlow, MealForm, WhenField } from "@/looks/samolepky/add-flow";
import { eatChange, useApp } from "@/components/app-context";
import { TakeSheet } from "@/looks/samolepky/fridge-screen";
import { amountOf, FoodGrid, NutritionTable, PictureGrid, SearchBox } from "@/looks/samolepky/item-parts";
import { Pile } from "@/looks/samolepky/pile";
import type { Wish } from "@/looks/samolepky/recipes-screen";
import { SpeakSheet } from "@/looks/samolepky/speak-sheet";
import { Lettering, Picture } from "@/looks/samolepky/sticker";
import { Bar, Button, IconButton, NumberField, Pairs, Section, Segments, Sheet } from "@/looks/samolepky/ui";
import { notify } from "@/lib/toast";
import { addDays, dayOf, formatDiaryDay } from "@/lib/days";
import { lift, tick } from "@/lib/feel";
import { formatGrams, tilesOf, type Pack, type Tile } from "@/lib/fridge";
import { change, type Eat, type Ref } from "@/lib/model";
import {
  dayTotals, enoughOf, fromHome, helpers, knowsBody, limitTone, NUTRIENT_NAMES, scale, STOCKS, takenOn, weekBudget, weekWatch,
  type Limit, type StockNutrient, type Tone,
} from "@/lib/nutrition";
import { floor } from "@/lib/pile";
import { commit } from "@/lib/store";

const percent = (x: number) => `${Math.round(x * 100)} %`;
const whole = (x: number) => Math.round(x).toLocaleString("cs-CZ");
const litres = (ml: number) => (ml / 1000).toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
const LIMITS: Limit[] = ["salt", "sugar", "satfat"];
const TIME = new Intl.DateTimeFormat("cs-CZ", { hour: "numeric", minute: "2-digit" });

/** Pan úplný den je od dna po čáru: co má víc energie, zabere úměrně víc místa. */
const LINE = 0.72;
/** Kolik místa z hromady zaberou samy věci, zbytek jsou mezery. */
const PACKING = 0.86;
const TINY = 0.009;
const REFERENCE_KCAL = 2000;

const iconOf = (app: ReturnType<typeof useApp>, e: Eat) => (e.ref && app.item(e.ref)?.icon) || e.icon || "jidlo";

type Adding = "speak" | "pick" | "meal" | { ref: Ref };

export function TodayScreen({ onCook, onScan }: { onCook: (wish: Wish) => void; onScan: () => void }) {
  const app = useApp();
  const { diary, targets, model, settings, now } = app;
  const [back, setBack] = useState(0);
  const [open, setOpen] = useState<string>();
  const [detail, setDetail] = useState<StockNutrient>();
  const [adding, setAdding] = useState<Adding>();
  const [taking, setTaking] = useState<Tile>();
  const day = addDays(dayOf(now), -back);
  const current = back === 0;
  const totals = dayTotals(diary, day);

  // Kdo má kalorie skryté, vidí na jejich místě bílkoviny.
  const unit = settings.hideKcal ? "protein" : "kcal";
  const goal = settings.hideKcal ? targets.daily.protein : current ? weekBudget(diary, targets, model.incomplete, now)?.today : targets.kcal;
  const eaten = totals[unit] ?? 0;
  const left = current && goal !== undefined ? goal - eaten : undefined;

  const eats = Object.entries(app.state.eat).filter(([, e]) => dayOf(e.at) === day).sort(([, a], [, b]) => a.at.localeCompare(b.at));
  const food = eats.filter(([, e]) => e.ref !== WATER);
  const record = open ? app.state.eat[open] : undefined;
  const shares = food.map(([, e]) => (e.n[unit] ?? 0) / (goal ?? REFERENCE_KCAL));
  // Přejedený den se zmenší, aby se vešel celý.
  const fit = Math.min(1, 1.3 / Math.max(1, shares.reduce((a, b) => a + b, 0)));
  const drink = (g: number) => {
    const water = app.item(WATER);
    if (!water) return;
    tick();
    notify(`Voda ${g} ml.`, commit([eatChange(water, g, new Date().toISOString())]));
  };

  return (
    <main className="page flex flex-col gap-14">
      <div className="flex min-h-[calc(100dvh-var(--nav)-8rem-var(--safe-top)-var(--safe-bottom))] flex-col">
        <header className="flex min-h-12 items-center gap-2">
          <h1 className="wide flex-1 title first-letter:uppercase">{formatDiaryDay(day, now)}</h1>
          <IconButton label="Předchozí den" onClick={() => setBack(back + 1)}><ChevronLeft size={24} strokeWidth={3} /></IconButton>
          <IconButton label="Další den" disabled={current} className="bg-control disabled:opacity-35" onClick={() => setBack(back - 1)}><ChevronRight size={24} strokeWidth={3} /></IconButton>
        </header>
        {current ? <FirstSteps onScan={onScan} onSpeak={() => setAdding("speak")} /> : null}
        <p className="mb-2.5 mt-4 text-lg font-bold">{left === undefined ? "Snědeno" : left >= 0 ? "Ještě zbývá" : "Nad plán"}</p>
        <Lettering as="p" text={whole(Math.abs(left ?? eaten))} tall={0.4} />
        <div className="mt-3 flex items-center justify-between gap-3 text-[min(1.125rem,4.7vw)] font-bold">
          <p>{unit === "kcal" ? "kcal" : "g bílkovin"}{goal ? ` z ${whole(goal)}` : ""}</p>
          <button type="button" onClick={() => setDetail("water")} className="press -my-2 min-h-12 text-right">voda {litres(totals.water ?? 0)} z {litres(targets.daily.water)} l</button>
        </div>

        <div className="relative -mx-5 mt-6 min-h-40 flex-1">
          <Water share={(totals.water ?? 0) / targets.daily.water} />
          {goal ? (
            <p className="absolute inset-x-0 flex items-end border-t-3 border-dashed border-ink" style={{ bottom: `${LINE * 100}%` }}>
              {eaten > goal ? null : <span className="absolute bottom-1 right-5 text-[0.9375rem] font-bold">plán</span>}
            </p>
          ) : null}
          {food.length ? null : <p className="absolute inset-x-5 bottom-[28%] text-balance text-center text-lg font-semibold">{current ? "Zatím prázdno. Co sníš a zapíšeš, spadne sem." : "Nic zapsaného."}</p>}
          <Pile
            key={day} tilts vessel={floor} className="absolute inset-0"
            things={food.map(([id, e], i) => ({
              id, item: { name: e.name, icon: iconOf(app, e) }, area: Math.max(TINY, shares[i] * fit * LINE * PACKING),
              label: `${e.name}, ${unit === "kcal" ? `${whole(e.n.kcal ?? 0)} kcal` : `${whole(e.g)} g`}`, onClick: (from) => lift(from, () => setOpen(id)),
            }))}
          />
        </div>
        {current ? (
          <div className="mt-4 grid grid-cols-4 gap-2 [&>*]:px-2">
            <Button className="col-span-4" onClick={() => setAdding("speak")}><Mic size={24} strokeWidth={2.75} /> Řekni, co jíš</Button>
            <Button small look="soft" className="col-span-2" onClick={() => setAdding("pick")}>Vybrat ze seznamu</Button>
            <Button small look="water" aria-label="Přidat sklenici vody, 250 ml" onClick={() => drink(250)}>+¼ l</Button>
            <Button small look="water" aria-label="Přidat půl litru vody" onClick={() => drink(500)}>+½ l</Button>
          </div>
        ) : <Button look="soft" className="mt-4" onClick={() => setBack(0)}>Zpátky na dnešek</Button>}
      </div>

      <Enough onOpen={setDetail} onTake={setTaking} />
      {eats.length ? <Diary day={day} eats={eats} onOpen={setOpen} /> : null}
      {current ? <Supplements /> : null}
      <Watch />

      {open && record ? <EatSheet key={open} id={open} record={record} onClose={() => setOpen(undefined)} /> : null}
      {detail ? (
        <StockDetail
          nutrient={detail} onClose={() => setDetail(undefined)}
          onTake={(tile) => {
            setDetail(undefined);
            setTaking(tile);
          }}
          onRecipes={() => {
            onCook({ nutrient: detail });
            setDetail(undefined);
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
            setTaking(tilesOf(app.mine).find((t) => t.ref === adding.ref));
            setAdding(undefined);
          }}
        />
      ) : null}
      {taking ? <TakeSheet tile={taking} onClose={() => setTaking(undefined)} /> : null}
    </main>
  );
}

/** Hladina stoupá ke stejné čáře jako jídlo. */
function Water({ share }: { share: number }) {
  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 overflow-x-clip transition-[height] duration-700 ease-spring" style={{ height: `${Math.min(1.2, share) * LINE * 100}%` }}>
      {share ? (
        <svg viewBox="0 0 800 20" preserveAspectRatio="none" className="wave absolute bottom-[calc(100%-1px)] left-0 h-3 w-[200%] fill-water">
          <path d={`M0 20V10${"q50 -14 100 0t100 0".repeat(4)}V20Z`} />
        </svg>
      ) : null}
      <span className="absolute inset-0 bg-water" />
    </div>
  );
}

/** Nejčastěji člověk jí to, co má doma, proto je to první. */
function EatPicker({ onClose, onAdd, onTake }: { onClose: () => void; onAdd: (a: Adding) => void; onTake: (tile: Tile) => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const tiles = tilesOf(app.mine);
  const home = [...new Map(tiles.map((t) => [t.ref, t.item])).values()].slice(0, 12);
  const meals = Object.entries(app.state.meal);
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
          {home.length ? (
            <section>
              <h3 className="wide mb-3 text-xl">Z domova</h3>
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
          <section>
            <h3 className="wide mb-3 text-xl">Moje jídla</h3>
            <ul className="flex flex-wrap gap-2">
              {meals.map(([id, meal]) => (
                <li key={id} className="flex items-center rounded-full bg-control">
                  <button type="button" className="min-h-12 pl-5 pr-1 font-bold" onClick={() => eatMeal(id)}>{meal.name}</button>
                  <button type="button" aria-label={`Smazat ${meal.name}`} onClick={() => notify("Smazáno.", commit([change("meal", id, null)]))} className="grid size-12 place-items-center"><X size={18} strokeWidth={3} /></button>
                </li>
              ))}
              <li><button type="button" className="press min-h-12 rounded-full bg-ink px-5 font-bold text-surface" onClick={() => onAdd("meal")}>Složit nové</button></li>
            </ul>
          </section>
        </>
      )}
      <FoodGrid query={query} onPick={(ref) => onAdd({ ref })} />
      {query.trim() ? <Button look="soft" onClick={() => onAdd("meal")}>Složit to z více věcí</Button> : null}
    </Sheet>
  );
}

function Diary({ day, eats, onOpen }: { day: string; eats: [string, Eat][]; onOpen: (id: string) => void }) {
  const app = useApp();
  const kcal = !app.settings.hideKcal;
  // Sklenice vody jsou jeden řádek, ťuknutí otevře tu poslední.
  const glasses = eats.filter(([, e]) => e.ref === WATER);
  const lastGlass = glasses.at(-1);
  const row = (id: string, e: Eat, value: string) => {
    const item = e.ref && app.item(e.ref);
    return (
      <li key={id}>
        <button type="button" onClick={(e) => lift(e.currentTarget, () => onOpen(id))} className="press flex w-full items-center gap-3 py-1 text-left">
          <Picture item={{ name: e.name, icon: iconOf(app, e) }} className="-ml-1 size-15" />
          <span className="min-w-0 flex-1 leading-tight"><span className="block text-lg font-bold">{e.name}</span><span className="text-muted">{TIME.format(new Date(e.at))}, {item ? amountOf(item, e.g) : formatGrams(e.g)}</span></span>
          <span className="display shrink-0 text-2xl">{value}</span>
        </button>
      </li>
    );
  };
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3"><h2 className="wide text-[1.75rem]">Co to bylo</h2>{kcal ? <span className="text-muted">kcal</span> : null}</div>
      <ul className="mt-3 divide-y">
        {eats.filter(([, e]) => e.ref !== WATER).map(([id, e]) => row(id, e, kcal ? whole(e.n.kcal ?? 0) : `${whole(e.g)} g`))}
        {lastGlass ? row(lastGlass[0], { ...lastGlass[1], g: glasses.reduce((s, [, e]) => s + e.g, 0) }, "") : null}
      </ul>
      <label className="mt-3 flex min-h-14 items-center gap-4 text-lg font-bold">
        <input
          type="checkbox" className="tick" checked={Boolean(app.state.day[day]?.complete)}
          onChange={(e) => {
            tick();
            commit([change("day", day, { ...app.state.day[day], complete: e.target.checked })]);
          }}
        />
        Mám zapsáno všechno
      </label>
      {app.model.incomplete.has(day) ? <p className="mt-1 text-muted">Den vypadá nedopsaný, pro zásoby v těle ho doplňuju tvým průměrem.</p> : null}
    </section>
  );
}

const FILLS: Record<Tone, string> = {
  danger: "bg-danger-fill text-white", warn: "bg-warn-fill text-paper-ink", good: "bg-ink text-field", over: "bg-over-fill text-white", muted: "bg-control",
};

const VIEWS = [["today", "Dnes"], ["body", "Dlouhodobě"]] as const;

/**
 * Hlavní otázka celé appky. Dokud nevím, co má člověk v těle, ukazuje dnešek.
 * Řádky jdou od kraje ke kraji, plná šířka obrazovky je sto procent.
 */
function Enough({ onOpen, onTake }: { onOpen: (n: StockNutrient) => void; onTake: (tile: Tile) => void }) {
  const { model, targets, mine } = useApp();
  const [view, setView] = useState<"today" | "body">(knowsBody(model) ? "body" : "today");
  const list = enoughOf(model, targets, view === "today");
  const help = fromHome(list, mine, targets);
  return (
    <section>
      <h2 className="wide flex items-baseline justify-between gap-3 whitespace-nowrap text-[min(1.75rem,7vw)]">Máš dost? <span className="display text-4xl">{list.filter((x) => x.enough).length} z {list.length}</span></h2>
      <div className="mt-4"><Segments label="Období" options={VIEWS} value={view} onChange={setView} /></div>
      {view === "body" && !knowsBody(model) ? <p className="mt-3 leading-snug">Světlé je zatím odhad. Zpřesní se, jak budeš zapisovat jídlo.</p> : null}
      {help ? <div className="mt-6"><FromHome n={help.n} packs={help.packs} onTake={onTake} /></div> : null}
      <ul className="-mx-5 mt-6 flex flex-col gap-1">
        {list.map(({ n, share, tone, enough }) => {
          const line = (
            <span className="flex h-full items-center justify-between gap-3 px-5 text-xl">
              <span className="flex items-center gap-2">{STOCKS[n].name}{enough && tone !== "over" ? <Check size={22} strokeWidth={4} aria-hidden /> : null}</span>
              <span className="tabular-nums">{percent(share)}</span>
            </span>
          );
          return (
            <li key={n}>
              <button
                type="button" onClick={() => onOpen(n)} className="display relative block h-13 w-full text-left"
                aria-label={`${STOCKS[n].name}: ${tone === "over" ? "nad bezpečnou mezí" : percent(share)}`}
              >
                <span className="absolute inset-0 bg-ink/8" />
                <span className="relative block h-full">{line}</span>
                <span
                  aria-hidden className={`absolute inset-0 transition-[clip-path] duration-700 ease-snap ${FILLS[tone]}`}
                  style={{ clipPath: `inset(0 ${(1 - Math.min(1, Math.max(0, share))) * 100}% 0 0)` }}
                >
                  {line}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Co z domova tuhle živinu doplní. */
function FromHome({ n, packs, onTake }: { n: StockNutrient; packs: Pack[]; onTake: (tile: Tile) => void }) {
  const { mine } = useApp();
  return (
    <div>
      <p className="mb-3 text-lg leading-snug"><strong>{STOCKS[n].name}</strong> doplníš z toho, co máš doma:</p>
      <PictureGrid
        items={packs.map((p) => p.item)}
        onPick={(ref) => {
          const tile = tilesOf(mine).find((t) => t.ref === ref);
          if (tile) onTake(tile);
        }}
      />
    </div>
  );
}

/** Dokud člověk nemá nic doma nebo nic zapsaného, vede ho to po krocích. */
function FirstSteps({ onScan, onSpeak }: { onScan: () => void; onSpeak: () => void }) {
  const { stocked, logged } = firstSteps(useApp());
  if (stocked && logged) return null;
  const step = (nth: number, done: boolean, next: boolean, title: string, note: string, onClick: () => void) => (
    <li>
      <button type="button" onClick={onClick} className="press flex w-full items-center gap-4 py-2 text-left">
        <span aria-hidden className={`display grid size-11 shrink-0 place-items-center rounded-full text-2xl ${next ? "bg-ink text-field" : "bg-control"}`}>{done ? <Check size={24} strokeWidth={4} /> : nth}</span>
        <span className="min-w-0 flex-1 leading-snug"><span className={`block text-lg font-bold ${done ? "line-through opacity-70" : ""}`}>{title}</span>{note}</span>
        <ChevronRight size={24} strokeWidth={3} aria-hidden className="shrink-0" />
      </button>
    </li>
  );
  return (
    <section className="mt-3 rounded-[2rem] bg-ink/8 px-4 py-2">
      <h2 className="sr-only">Jak začít</h2>
      <ol>
        {step(1, stocked, !stocked, "Naskenuj, co máš doma", stocked ? "Hotovo. Další věci přidáš kdykoli." : "Lednici, mrazák i spíž, věc po věci.", onScan)}
        {step(2, logged, stocked && !logged, "Řekni, co jíš", "Spočítám to a uberu z lednice.", onSpeak)}
      </ol>
    </section>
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
      <h2 className="wide text-[1.75rem]">Doplňky</h2>
      <ul className="mt-3">
        {daily.map(([id, s]) => (
          <li key={id}>
            <label className="flex min-h-16 items-center gap-3 text-lg font-bold">
              <Picture item={{ name: s.name, icon: "doplnky" }} blank={skipped.includes(id)} className="-ml-1 size-15" />
              <span className="flex-1">{s.name}</span>
              <input
                type="checkbox" checked={!skipped.includes(id)} className="tick"
                onChange={(e) => {
                  tick();
                  commit([change("day", current, { ...app.state.day[current], skipped: e.target.checked ? skipped.filter((x) => x !== id) : [...skipped, id] })]);
                }}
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
    <div className="border-b-2">
      <Section title="Na co si dát pozor" note={over.length ? `Dnes přes: ${over.join(", ")}` : "Sůl, cukry a nasycené tuky jsou v pohodě"}>
        {LIMITS.map((k) => {
          const share = (totals[k] ?? 0) / targets.limits[k];
          return <Bar key={k} name={`${NUTRIENT_NAMES[k][0]} dnes`} value={`${(Math.round((totals[k] ?? 0) * 10) / 10).toLocaleString("cs-CZ")} z ${Math.round(targets.limits[k])} g`} share={share} tone={limitTone(share)} />;
        })}
        <div>
          <p className="mb-1 font-bold">Posledních 7 dní</p>
          <Pairs
            rows={[
              ["Alkohol, dávky po 10 g", week.drinks.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })],
              ["Uzeniny", `${Math.round(week.processedMeat)} g`],
              ["Energie z ultrazpracovaného", percent(week.upfShare)],
            ]}
          />
        </div>
        {week.drinks ? <p className="text-muted">Bezpečné množství alkoholu neexistuje.</p> : null}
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
      title={record.name} onClose={onClose} sticker={<Picture item={{ name: record.name, icon: iconOf(app, record) }} className="size-56" />}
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
      <Lettering text={record.name} tall={0.22} most={2} />
      <NumberField label="Kolik" unit="g" value={g} onChange={setG} hint={item && g && amountOf(item, g) !== formatGrams(g) ? amountOf(item, g) : undefined} />
      <WhenField value={at} onChange={(v) => setAt(v ?? record.at)} />
      <div className="border-b-2"><Section title="Živiny"><NutritionTable n={record.n} est={record.est} /></Section></div>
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
    <Sheet title={info.name} onClose={onClose} footer={n === "water" ? undefined : <Button className="flex-1" onClick={onRecipes}>Co uvařit, aby přibyla</Button>}>
      <div>
        <Lettering as="p" text={percent(level.share)} tall={0.4} />
        <p className="mt-4">{level.estimate ? "Zatím odhad. Potřebuju víc zapsaných dní." : "Zásoba v těle. 100 % má ten, kdo jí každý den přesně doporučené množství."}</p>
      </div>
      {days > 1 ? (
        <figure className="-mx-5">
          <svg viewBox="0 0 300 96" className="block w-full" role="img" aria-label={`Vývoj za ${days} dní, teď ${percent(level.share)}`}>
            <polygon points={`0,96 ${path} 300,96`} fill="currentColor" />
            <line x1="0" x2="300" y1="37" y2="37" stroke="var(--field)" strokeWidth="1.5" strokeDasharray="5 4" />
          </svg>
          <figcaption className="mt-2 px-5 text-muted">Posledních {days} dní. Čárkovaně je 100 %.</figcaption>
        </figure>
      ) : null}
      <p>Dnes máš <strong>{amount(level.today)}</strong> z doporučených {amount(app.targets.daily[n])}.</p>
      {home.length ? <FromHome n={n} packs={home} onTake={onTake} /> : null}
      {level.over ? <p className="font-semibold text-over">Dnes je to nad horní bezpečnou mezí {info.upper} {info.unit}. Víc není lepší.</p> : null}
      {info.note ? <p className="text-muted">{info.note}</p> : null}
      {top.length ? (
        <section>
          <h3 className="wide mb-2 text-xl">Z čeho to máš</h3>
          <Pairs rows={top.map(([name, x]) => [name, amount(x)])} />
          {guessed / total >= 0.005 ? <p className="mt-2 text-muted">{percent(guessed / total)} je odhad podle podobných potravin, na obalu to nebylo.</p> : null}
        </section>
      ) : null}
      <p className="text-muted">Je to odhad z toho, co si zapíšeš, ne zdravotní vyšetření.</p>
    </Sheet>
  );
}
