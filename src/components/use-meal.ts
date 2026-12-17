"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { eatChange, useApp } from "@/components/app-context";
import { dictate } from "@/lib/dictation";
import { thud, tick } from "@/lib/feel";
import { formatAmount, take } from "@/lib/fridge";
import { change, NUTRIENTS, type Change, type Nutrients, type Ref } from "@/lib/model";
import { portionG } from "@/lib/nutrition";
import { understand, type Spoken } from "@/lib/spoken";
import { commit } from "@/lib/store";
import { notify } from "@/lib/toast";

export interface MealPart extends Omit<Spoken, "g"> {
  /** Prázdné, dokud člověk množství přepisuje. */
  g: number | undefined;
}

/** Jídlo řečí: přepis, co se z něj poznalo, ruční opravy a zápis, který zároveň ubere z lednice. */
export function useMeal(onDone: () => void) {
  const app = useApp();
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [at, setAt] = useState<string>();
  const [amounts, setAmounts] = useState<Record<Ref, number | undefined>>({});
  const [removed, setRemoved] = useState<Ref[]>([]);
  const [extra, setExtra] = useState<Ref[]>([]);
  const stop = useRef<() => void>(undefined);

  const listen = () => {
    const before = text.trim();
    let off = false;
    setProblem(undefined);
    setListening(true);
    const running = dictate(
      (spoken) => !off && setText([before, spoken].filter(Boolean).join(" ")),
      (why) => {
        if (off) return;
        setListening(false);
        setProblem(why);
      },
    ).catch(() => {
      setListening(false);
      setProblem("Poslouchání se nepodařilo spustit. Napiš to sem.");
    });
    stop.current = () => {
      off = true;
      setListening(false);
      void running.then((end) => end?.());
    };
  };
  // Otevřít a rovnou mluvit. Zavřením se mikrofon vypne.
  const first = useRef(listen);
  useEffect(() => {
    first.current();
    return () => stop.current?.();
  }, []);

  const heard = useMemo(() => understand(text, app.mine, app.item), [text, app.mine, app.item]);
  const picked = extra.filter((ref) => !heard.parts.some((p) => p.item.ref === ref)).flatMap((ref): Spoken[] => {
    const item = app.item(ref);
    return item ? [{ item, g: portionG(item), guess: true, packs: app.mine.filter((p) => p.item.ref === ref) }] : [];
  });
  const parts = [...heard.parts, ...picked].filter((p) => !removed.includes(p.item.ref)).map((p): MealPart => {
    const { ref } = p.item;
    return ref in amounts ? { ...p, g: amounts[ref], guess: false } : p;
  });
  const total = Object.fromEntries(NUTRIENTS.map((k) => [k, parts.reduce((s, p) => s + ((p.item.n[k] ?? 0) * (p.g ?? 0)) / 100, 0)])) as Nutrients;

  return {
    text, listening, problem, parts, total, unknown: heard.unknown, at, setAt,
    /** Kdo začne psát, už nemluví. Další přepis by mu text přepsal. */
    setText: (next: string) => {
      stop.current?.();
      setText(next);
    },
    toggleListening: () => {
      tick();
      if (listening) stop.current?.();
      else listen();
    },
    setAmount: (ref: Ref, g: number | undefined) => setAmounts({ ...amounts, [ref]: g }),
    remove: (ref: Ref) => setRemoved([...removed, ref]),
    add: (ref: Ref) => {
      setRemoved(removed.filter((r) => r !== ref));
      setExtra([...extra, ref]);
    },
    ready: parts.length > 0 && parts.every((p) => p.g),
    /** Co se stane s tím, co je doma. */
    note: ({ item, g = 0, guess, packs }: MealPart): string => {
      const left = packs.reduce((s, p) => s + p.left, 0);
      const amount = (x: number) => formatAmount(x, item).replace(" ", "\u00a0");
      const home = !packs.length ? "doma není" : left < g ? `doma je jen ${amount(left)}` : left - g < 1 ? "tím dojde" : `zbude ${amount(left - g)}`;
      return guess ? `odhad, ${home}` : home;
    },
    save: () => {
      const now = at ?? new Date().toISOString();
      const undo = commit(parts.flatMap(({ item, g = 0, packs, pieces }): Change[] => [
        eatChange(item, g, now),
        ...take(packs, g, "take", app.uid, new Date().toISOString()),
        // Počet plátků se u výrobku zapamatuje, příště stačí říct „plátek“.
        ...(pieces && item.product && !item.product.pieces ? [change("product", item.ref.slice(2), { ...item.product, g: item.packG ?? packs[0]?.stock.g, pieces })] : []),
      ]));
      thud();
      const taken = parts.filter((p) => p.packs.length).length;
      notify(`Zapsáno${taken ? ` a z domova ubráno: ${parts.filter((p) => p.packs.length).map((p) => p.item.name).slice(0, 3).join(", ")}${taken > 3 ? " a další" : ""}` : ""}.`, undo);
      onDone();
    },
  };
}
