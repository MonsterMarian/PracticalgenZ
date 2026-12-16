"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { notify } from "@/components/ui";
import { today } from "@/lib/days";
import { resolve, type Item } from "@/lib/foods";
import { packsOf, usable, type Pack } from "@/lib/fridge";
import { change, DEFAULT_HOUSE, newKey, type Change, type House, type Price, type Ref, type Settings, type Shop } from "@/lib/model";
import { bodyModel, dayTotals, eatRecord, targetsFor, type Diary, type Model, type Targets } from "@/lib/nutrition";
import { lookup } from "@/lib/off";
import type { Pantry } from "@/lib/recipes";
import { commit, type State } from "@/lib/store";

export interface AppData {
  state: State;
  now: number;
  uid: string;
  shared: boolean;
  house: House;
  settings: Settings;
  packs: Pack[];
  /** Společná a moje balení, ne cizí. */
  mine: Pack[];
  diary: Diary;
  targets: Targets;
  model: Model;
  pantry: Pantry;
  item: (ref: Ref) => Item | undefined;
  nick: (uid: string) => string;
}

const Context = createContext<AppData | null>(null);

export function useApp(): AppData {
  const app = useContext(Context);
  if (!app) throw new Error("useApp mimo AppProvider");
  return app;
}

const MINUTE = 60_000;

export function AppProvider({ state, children }: { state: State; children: React.ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 5 * MINUTE);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const { uid, stock, move, product, eat, supplement, day, price, members } = state;
  const health = state.health.profile;
  const house = useMemo(() => ({ ...DEFAULT_HOUSE, ...state.house.house }), [state.house]);
  const settings = state.settings.settings ?? {};
  const { shop } = settings;
  const packs = useMemo(() => packsOf(stock, move, product), [stock, move, product]);
  const mine = useMemo(() => usable(packs, uid), [packs, uid]);
  const diary = useMemo<Diary>(() => ({ eats: Object.values(eat), supplements: supplement, days: day }), [eat, supplement, day]);
  const targets = useMemo(() => targetsFor(health), [health]);
  // Záznam z právě uplynulé chvíle by byl proti `now` z minulého tiknutí v budoucnu.
  const clock = useMemo(() => Math.max(now, ...diary.eats.map((e) => Date.parse(e.at)).filter((t) => t < Date.now() + MINUTE)), [now, diary]);
  const model = useMemo(() => bodyModel(diary, targets, clock), [diary, targets, clock]);
  const pantry = useMemo<Pantry>(
    () => ({ packs: mine, staples: house.staples, prices: price, products: product, shop }),
    [mine, house.staples, price, product, shop],
  );

  // Kódy naskenované bez signálu se dohledají, jakmile je připojení zpátky.
  useEffect(() => {
    if (state.status !== "ok") return;
    for (const [ean, p] of Object.entries(product)) {
      if (!p.pending) continue;
      lookup(ean)
        .then((found) => {
          const { pending: _done, ...known } = p;
          commit([change("product", ean, found ? { ...found, food: p.food ?? found.food, g: p.g ?? found.g } : known)]);
        })
        .catch(() => undefined); // zkusí se znovu po další synchronizaci
    }
  }, [state.status, product]);

  const app = useMemo<AppData>(
    () => ({
      state, now: clock, uid, house, settings, packs, mine, diary, targets, model, pantry,
      shared: members.length > 1,
      item: (ref) => resolve(ref, product),
      nick: (id) => (id === uid ? "Ty" : (members.find((m) => m.id === id)?.nick ?? "Bývalý člen")),
    }),
    [state, clock, uid, house, settings, packs, mine, diary, targets, model, pantry, members, product],
  );
  return <Context value={app}>{children}</Context>;
}

// --- společné zápisy ------------------------------------------------------------------------

export const saveHouse = (app: AppData, patch: Partial<House>) => commit([change("house", "house", { ...app.house, ...patch })]);
export const saveSettings = (app: AppData, patch: Partial<Settings>) =>
  commit([change("settings", "settings", { ...app.settings, ...patch })]);

export function eatChange(item: Item, g: number, at: string): Change {
  return change("eat", newKey(), eatRecord(item, g, at));
}

/** Novinka jen tehdy, když ji má kdo číst. */
export function newsChange(app: AppData, text: string): Change[] {
  return app.shared ? [change("news", newKey(), { text, by: app.uid, at: new Date().toISOString() })] : [];
}

export function addToList(app: AppData, ref: Ref, extra: { qty?: number; g?: number } = {}): Change {
  const key = `${ref}|${app.uid}`;
  const old = app.state.shop[key];
  const open = old && !old.bought ? old : undefined;
  return change("shop", key, {
    ref, by: app.uid, at: new Date().toISOString(), note: open?.note, mine: open?.mine,
    qty: (open?.qty ?? 0) + (extra.qty ?? 1),
    g: extra.g === undefined ? open?.g : Math.max(extra.g, open?.g ?? 0),
  });
}

/** Nová cena přidá záznam, stejná ten poslední jen potvrdí, aby nestárnul. */
export function priceChange(app: AppData, ref: Ref, shop: Shop, czk: number, g: number, sale?: { until?: string }): Change {
  const date = today();
  const last = Object.entries(app.state.price)
    .filter(([, p]) => p.ref === ref && p.shop === shop && Boolean(p.sale) === Boolean(sale))
    .sort(([, a], [, b]) => (b.seen ?? b.at).localeCompare(a.seen ?? a.at))[0] as [string, Price] | undefined;
  if (last && last[1].czk === czk && Math.abs(last[1].g - g) < 1 && !sale) return change("price", last[0], { ...last[1], seen: date });
  return change("price", newKey(), { ref, shop, czk, g, at: date, by: app.uid, ...(sale ? { sale: true as const, until: sale.until } : {}) });
}

/** Po ubrání z lednice: zpráva se Zpět, a když věc dochází, i nabídka na seznam. */
export function afterTaking(app: AppData, item: Item, text: string, undo: () => void, left: number, original: number): void {
  const runsOut = !item.product?.dish && left <= original * 0.1 && !app.house.never.includes(item.ref)
    && !Object.values(app.state.shop).some((s) => s.ref === item.ref && !s.bought);
  notify(text, undo, runsOut ? [
    { label: "Na seznam", run: () => notify(`${item.name} je na seznamu.`, commit([addToList(app, item.ref)])) },
    { label: "Nenabízet", run: () => void saveHouse(app, { never: [...app.house.never, item.ref] }) },
  ] : []);
}

export const kcalToday = (app: AppData, day: string): number => dayTotals(app.diary, day).kcal ?? 0;
