"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/app-context";
import { AddFlow, Checkout, type Bought } from "@/components/add-flow";
import { TakeSheet } from "@/components/fridge-screen";
import { amountOf, ItemPicker, ProductForm } from "@/components/item-parts";
import { Button, Choice, Field, NumberField, Picture, Sheet } from "@/components/ui";
import { readCode } from "@/lib/ean";
import { tilesOf } from "@/lib/fridge";
import { change, productRef, type Ref } from "@/lib/model";
import { lookup } from "@/lib/off";
import { hasCamera, openCameraSettings, startScanner } from "@/lib/scanner";
import { commit } from "@/lib/store";

type Mode = "code" | "unpack";
type Step =
  | { kind: "add"; ref: Ref; g?: number }
  | { kind: "existing"; ref: Ref }
  | { kind: "pick"; weighed?: boolean }
  | { kind: "weight"; ref: Ref }
  | { kind: "create"; ean: string; offline: boolean }
  | { kind: "checkout" };

export function ScanScreen() {
  const app = useApp();
  const [mode, setMode] = useState<Mode>("code");
  const [step, setStep] = useState<Step>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [bag, setBag] = useState<Bought[]>([]);
  const [denied, setDenied] = useState(false);
  const [typed, setTyped] = useState("");

  const choose = (ref: Ref, g?: number) => {
    if (mode === "code") {
      setStep({ kind: "add", ref, g });
      return;
    }
    setStep(undefined);
    setBag((old) => (old.some((b) => b.ref === ref && b.g === g)
      ? old.map((b) => (b.ref === ref && b.g === g ? { ...b, count: b.count + 1 } : b))
      : [...old, { ref, count: 1, g }]));
  };

  const handle = async (raw: string) => {
    if (busy || step) return;
    setMessage("");
    const code = readCode(raw);
    if (code.kind === "notFood") return setMessage("Tohle není potravina.");
    if (code.kind === "invalid") return setMessage("Kód nesedí, zkus to ještě jednou.");
    if (code.kind === "weighed") return setStep({ kind: "pick", weighed: true });
    if (app.state.product[code.ean]) return choose(productRef(code.ean));
    setBusy(true);
    try {
      const found = await lookup(code.ean);
      if (!found) return setStep({ kind: "create", ean: code.ean, offline: false });
      commit([change("product", code.ean, found)]);
      choose(productRef(code.ean));
    } catch {
      setStep({ kind: "create", ean: code.ean, offline: true });
    } finally {
      setBusy(false);
    }
  };

  const onCode = useRef(handle);
  useEffect(() => {
    onCode.current = handle;
  });
  useEffect(() => {
    if (!hasCamera()) return;
    let off = false;
    const running = startScanner((code) => void onCode.current(code));
    running.then((stop) => !stop && !off && setDenied(true)).catch(() => setMessage("Kameru se nepodařilo spustit. Kód můžeš opsat."));
    return () => {
      off = true;
      void running.then((stop) => stop?.()).catch(() => undefined);
    };
  }, []);

  const tile = step?.kind === "existing" ? tilesOf(app.mine).find((t) => t.ref === step.ref) : undefined;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-end pt-[var(--safe-top)]">
      <div className="relative grid min-h-64 flex-1 place-items-center p-8">
        {hasCamera() && !denied ? (
          <div className="aspect-[3/2] w-full max-w-80 rounded-3xl border-4 border-white shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]" />
        ) : denied ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <p>Bez kamery nejde číst čárové kódy. Appka obraz nikam neposílá ani neukládá.</p>
            <Button onClick={() => void openCameraSettings()}>Otevřít nastavení</Button>
          </div>
        ) : (
          <p className="text-center text-muted">Kamera běží jen v telefonu. Tady kód opiš.</p>
        )}
      </div>

      <div className="relative z-1 flex flex-col gap-4 rounded-t-3xl bg-background px-5 pb-[calc(6.5rem+var(--safe-bottom))] pt-5">
        <h1 className="sr-only">Skenovat</h1>
        <Choice label="Režim" options={[["code", "Jedna věc"], ["unpack", "Vybalit nákup"]]} value={mode} onChange={setMode} />
        <p role="status" className="min-h-6 text-sm text-muted">
          {busy ? "Hledám výrobek…" : message || (mode === "code" ? "Namiř na čárový kód." : "Skenuj jednu věc za druhou. Stejný kód přidá další kus.")}
        </p>

        {mode === "unpack" && bag.length ? (
          <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
            {bag.map((b, i) => {
              const item = app.item(b.ref);
              return item ? (
                <li key={`${b.ref}|${b.g}`} className="flex items-center gap-3 rounded-xl bg-card p-2">
                  <Picture item={item} className="size-11 text-2xl" />
                  <span className="flex-1 font-medium">{item.name}{b.g ? `, ${amountOf(item, b.g)}` : ""} <span className="text-muted">{b.count}×</span></span>
                  <button type="button" onClick={() => setBag(bag.filter((_, j) => j !== i))} className="min-h-11 px-2 text-sm underline">Pryč</button>
                </li>
              ) : null;
            })}
          </ul>
        ) : null}

        <div className="flex gap-3">
          <Button look="soft" className="flex-1" onClick={() => setStep({ kind: "pick" })}>Bez kódu</Button>
          {mode === "unpack" ? <Button className="flex-1" disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>Hotovo</Button> : null}
        </div>
        <form
          className="flex items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void handle(typed);
            setTyped("");
          }}
        >
          <Field label="Opsat kód"><input className="field" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="859…" /></Field>
          <Button type="submit" look="soft" disabled={!typed.trim() || busy}>Najít</Button>
        </form>
      </div>

      {step?.kind === "pick" ? (
        <ItemPicker
          title={step.weighed ? "Zboží od pultu. Co to je?" : "Co to je?"} onClose={() => setStep(undefined)}
          onPick={(ref) => (mode === "unpack" || step.weighed ? setStep({ kind: "weight", ref }) : choose(ref))}
        />
      ) : null}
      {step?.kind === "weight" ? <WeightSheet itemRef={step.ref} onClose={() => setStep(undefined)} onDone={(g) => choose(step.ref, g)} /> : null}
      {step?.kind === "create" ? (
        <ProductForm productKey={step.ean} offline={step.offline} onClose={() => setStep(undefined)} onSaved={(ref) => choose(ref)} />
      ) : null}
      {step?.kind === "add" ? (
        <AddFlow itemRef={step.ref} grams={step.g} onClose={() => setStep(undefined)} onEatExisting={() => setStep({ kind: "existing", ref: step.ref })} />
      ) : null}
      {tile ? <TakeSheet tile={tile} onClose={() => setStep(undefined)} /> : null}
      {step?.kind === "checkout" ? (
        <Checkout
          bought={bag} onClose={() => setStep(undefined)}
          onSaved={() => {
            setBag([]);
            setStep(undefined);
          }}
        />
      ) : null}
    </main>
  );
}

function WeightSheet({ itemRef, onClose, onDone }: { itemRef: Ref; onClose: () => void; onDone: (g: number) => void }) {
  const item = useApp().item(itemRef);
  const [g, setG] = useState<number>();
  const [pieces, setPieces] = useState<number>();
  if (!item) return null;
  return (
    <Sheet title={item.name} onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Přidat</Button>}>
      <div className="flex gap-3">
        {item.unitG ? (
          <NumberField
            label="Kusů" value={pieces}
            onChange={(v) => {
              setPieces(v);
              setG(v && item.unitG ? v * item.unitG : undefined);
            }}
          />
        ) : null}
        <NumberField label="Váha" unit={item.flags.has("d") ? "ml" : "g"} value={g} onChange={setG} hint="U zboží od pultu je na etiketě." />
      </div>
    </Sheet>
  );
}
