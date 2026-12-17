"use client";

import { useEffect, useRef, useState } from "react";
import { stockChange, type Bought } from "@/components/app-actions";
import { useApp } from "@/components/app-context";
import { readCode } from "@/lib/ean";
import { tick } from "@/lib/feel";
import { resolve, USUAL_PACK } from "@/lib/foods";
import { defaultExpiry, type Pack } from "@/lib/fridge";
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
  const camera = hasCamera() && !denied;
  const close = () => setStep(undefined);

  const store = (ref: Ref, known?: number) => {
    // Výrobek se mohl uložit až teď a `app` ještě drží stav z minulého vykreslení.
    const item = resolve(ref, getState()?.product ?? {});
    if (!item) return;
    const g = known ?? item.packG ?? (item.product ? undefined : USUAL_PACK.get(item.food?.id ?? ""));
    if (!g) return setStep({ kind: "weight", ref });
    const stock = stockChange(app, item, g, item.place, app.shared && app.house.own === "mine", undefined, defaultExpiry(item, item.place));
    commit([stock]);
    tick();
    setAdded((old) => [stock.key, ...old]);
    setMessage(`${item.name}, uloženo.`);
  };

  const choose = (ref: Ref, g?: number) => {
    if (mode === "code") return setStep({ kind: "add", ref, g });
    if (step?.kind !== "pick" || mode === "unpack") close();
    if (mode === "home") return store(ref, g);
    tick();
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
    if (app.state.product[code.ean]) return choose(productRef(code.ean));
    setBusy(true);
    try {
      const found = await lookup(code.ean);
      if (!found?.name) return setStep({ kind: "create", ean: code.ean, offline: false, draft: found ?? undefined });
      commit([change("product", code.ean, found)]);
      choose(productRef(code.ean));
    } catch {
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

  return {
    app, mode, setMode, step, setStep, close, busy, camera, denied, choose, find, bag, setBag,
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
