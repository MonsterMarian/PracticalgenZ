"use client";

import { useEffect, useRef, useState } from "react";
import { stockChange, type Bought } from "@/components/app-actions";
import { useApp } from "@/components/app-context";
import { readCode } from "@/lib/ean";
import { tick } from "@/lib/feel";
import { resolve, USUAL_PACK } from "@/lib/foods";
import type { Pack } from "@/lib/fridge";
import { change, newKey, productRef, type Product, type Ref } from "@/lib/model";
import { lookup } from "@/lib/off";
import { hasCamera, startScanner } from "@/lib/scanner";
import { commit, getState } from "@/lib/store";

/** `home` zásoby rovnou ukládá, `code` se ptá u každé věci, `unpack` sbírá nákup a ukládá ho i s cenami najednou. */
export type ScanMode = "home" | "code" | "unpack";
export const SCAN_MODES: [ScanMode, string][] = [["home", "Mám doma"], ["code", "Jedna věc"], ["unpack", "Nákup"]];

export type ScanStep =
  | { kind: "add"; ref: Ref; g?: number }
  | { kind: "existing"; ref: Ref }
  | { kind: "pick"; weighed?: boolean }
  | { kind: "type" }
  | { kind: "weight"; ref: Ref }
  | { kind: "left"; key: string }
  | { kind: "create"; ean: string; offline: boolean; draft?: Product }
  | { kind: "checkout" };


export function useScan() {
  const app = useApp();
  // Dokud je appka nová, plní se lednice.
  const [mode, setMode] = useState<ScanMode>(() => (app.packs.length && Object.keys(app.state.eat).length ? "code" : "home"));
  const [step, setStep] = useState<ScanStep>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [bag, setBag] = useState<Bought[]>([]);
  /** Co se uložilo od otevření skeneru, nejnovější první. */
  const [added, setAdded] = useState<string[]>([]);
  const [denied, setDenied] = useState(false);
  /** Poslední naskenovaný výrobek, aby šlo hned říct, kolik je kusů. Doma `keys` jsou jeho uložené kusy. */
  const [last, setLast] = useState<{ ref: Ref; g?: number; keys: string[] }>();
  const camera = hasCamera() && !denied;
  const close = () => setStep(undefined);

  const store = (ref: Ref, known?: number) => {
    // Výrobek se mohl uložit až teď a `app` ještě drží stav z minulého vykreslení.
    const item = resolve(ref, getState()?.product ?? {});
    if (!item) return;
    const g = known ?? item.packG ?? (item.product ? undefined : USUAL_PACK.get(item.food?.id ?? ""));
    if (!g) return setStep({ kind: "weight", ref });
    const stock = stockChange(app, item, g, item.place, app.shared && app.house.own === "mine");
    commit([stock]);
    tick();
    setAdded((old) => [stock.key, ...old]);
    setLast(item.product ? { ref, keys: [stock.key] } : undefined);
    setMessage(`${item.name}, uloženo.`);
  };

  const choose = (ref: Ref, g?: number) => {
    if (mode === "code") return setStep({ kind: "add", ref, g });
    if (step?.kind !== "pick" || mode === "unpack") close();
    if (mode === "home") return store(ref, g);
    tick();
    setLast({ ref, g, keys: [] });
    setBag((old) => (old.some((b) => b.ref === ref && b.g === g)
      ? old.map((b) => (b.ref === ref && b.g === g ? { ...b, count: b.count + 1 } : b))
      : [{ ref, count: 1, g }, ...old]));
  };

  const find = async (raw: string) => {
    setMessage("");
    close();
    const code = readCode(raw);
    if (code.kind === "notFood") return setMessage("Tohle není potravina.");
    if (code.kind === "invalid") return setMessage("Kód nesedí, zkus to ještě jednou.");
    if (code.kind === "weighed") return setStep({ kind: "pick", weighed: true });
    const known = app.state.product[code.ean];
    if (known?.g) return choose(productRef(code.ean));
    setBusy(true);
    try {
      const found = await lookup(code.ean);
      // Dřív uložený výrobek bez gramáže: třeba ji databáze mezitím zná.
      if (known) {
        if (found?.g) commit([change("product", code.ean, { ...known, g: found.g })]);
        return choose(productRef(code.ean));
      }
      if (!found?.name) return setStep({ kind: "create", ean: code.ean, offline: false, draft: found ?? undefined });
      commit([change("product", code.ean, found)]);
      choose(productRef(code.ean));
    } catch {
      if (known) return choose(productRef(code.ean));
      setStep({ kind: "create", ean: code.ean, offline: true });
    } finally {
      setBusy(false);
    }
  };

  const onCode = useRef<(code: string) => boolean>(() => false);
  useEffect(() => {
    onCode.current = (code) => {
      if (busy || step) return false;
      void find(code);
      return true;
    };
  });
  useEffect(() => {
    if (!hasCamera()) return;
    let off = false;
    const running = startScanner((code) => onCode.current(code));
    running.then((stop) => !stop && !off && setDenied(true)).catch(() => setMessage("Kameru se nepodařilo spustit. Kód můžeš opsat."));
    return () => {
      off = true;
      void running.then((stop) => stop?.()).catch(() => undefined);
    };
  }, []);

  const remove = (key: string) => {
    commit([change("stock", key, null)]);
    setAdded((old) => old.filter((k) => k !== key));
    setMessage("");
  };

  const lastKeys = last?.keys.filter((k) => added.includes(k)) ?? [];
  const count = !last ? 0 : mode === "home" ? lastKeys.length : (bag.find((b) => b.ref === last.ref && b.g === last.g)?.count ?? 0);
  /** Kolik je kusů posledního výrobku: doma se kusy přidají nebo uberou, v nákupu se přepíše počet. */
  const setCount = (n: number) => {
    if (!last || n < 1) return;
    if (mode === "unpack") return setBag((old) => old.map((b) => (b.ref === last.ref && b.g === last.g ? { ...b, count: n } : b)));
    const first = getState()?.stock[lastKeys[0]];
    if (!first) return;
    const more = Array.from({ length: Math.max(0, n - lastKeys.length) }, () => change("stock", newKey(), { ...first, at: new Date().toISOString() }));
    const gone = lastKeys.slice(n);
    commit([...more, ...gone.map((k) => change("stock", k, null))]);
    setAdded((old) => [...more.map((c) => c.key), ...old.filter((k) => !gone.includes(k))]);
    setLast({ ...last, keys: [...lastKeys.slice(0, n), ...more.map((c) => c.key)] });
  };

  return {
    app, mode, setMode: (m: ScanMode) => {
      setMode(m);
      setLast(undefined);
    },
    /** Kolik kusů má poslední výrobek, 0 = neptat se. */
    count: count && last && mode !== "code" ? count : 0, setCount, step, setStep, close, busy, camera, denied, choose, find, bag, setBag,
    status: busy ? "Hledám výrobek…" : message || (camera ? (mode === "code" ? "Namiř na čárový kód." : "Skenuj jednu věc za druhou.") : ""),
    /** Uložená balení z téhle návštěvy skeneru. */
    added: added.flatMap((key): Pack[] => app.packs.filter((p) => p.key === key)),
    remove,
    /** Věc bez kódu z mřížky: druhé ťuknutí ji zase ubere. */
    toggle: (ref: Ref) => {
      const pack = app.packs.find((p) => p.item.ref === ref && added.includes(p.key));
      if (pack) remove(pack.key);
      else choose(ref);
    },
    /** Kolik toho je doopravdy: načaté balení je pohyb, větší balení se přepíše. */
    setLeft: (pack: Pack, g: number) => {
      const by = g - pack.left;
      commit([by > 0
        ? change("stock", pack.key, { ...pack.stock, g: pack.stock.g + by })
        : change("move", newKey(), { stock: pack.key, type: "fix", g: by, by: app.uid, at: new Date().toISOString() })]);
      close();
    },
  };
}
