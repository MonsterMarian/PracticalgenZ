"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { AddFlow, Checkout, type Bought } from "@/looks/regal/add-flow";
import { TakeSheet } from "@/looks/regal/fridge-screen";
import { amountOf, ItemHeader, ItemPicker, ProductForm } from "@/looks/regal/item-parts";
import { Picture } from "@/looks/regal/shelf";
import { Button, Field, IconButton, NumberField, Segments, Sheet, Toast } from "@/looks/regal/ui";
import { readCode } from "@/lib/ean";
import { tick } from "@/lib/feel";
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
  | { kind: "type" }
  | { kind: "weight"; ref: Ref }
  | { kind: "create"; ean: string; offline: boolean }
  | { kind: "checkout" };

export function ScanScreen({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [mode, setMode] = useState<Mode>("code");
  const [step, setStep] = useState<Step>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [bag, setBag] = useState<Bought[]>([]);
  const [denied, setDenied] = useState(false);
  const camera = hasCamera() && !denied;

  const choose = (ref: Ref, g?: number) => {
    if (mode === "code") {
      setStep({ kind: "add", ref, g });
      return;
    }
    setStep(undefined);
    tick();
    setBag((old) => (old.some((b) => b.ref === ref && b.g === g)
      ? old.map((b) => (b.ref === ref && b.g === g ? { ...b, count: b.count + 1 } : b))
      : [{ ref, count: 1, g }, ...old]));
  };

  const find = async (raw: string) => {
    setMessage("");
    setStep(undefined);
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

  const onCode = useRef(find);
  useEffect(() => {
    onCode.current = async (code) => {
      if (!busy && !step) await find(code);
    };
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
    <>
      <main className={`night fixed inset-0 z-10 mx-auto flex max-w-[40rem] flex-col ${camera ? "" : "bg-background"}`}>
        <header className="relative z-1 flex items-center gap-3 px-5 pb-3 pt-[calc(1rem+var(--safe-top))]">
          <h1 className="display flex-1 text-4xl leading-none">Skenovat</h1>
          <IconButton label="Zavřít skener" onClick={onClose}><X size={22} strokeWidth={2.5} /></IconButton>
        </header>
        <div className="relative z-1 px-5">
          <Segments label="Režim" options={[["code", "Jedna věc"], ["unpack", "Vybalit nákup"]]} value={mode} onChange={setMode} />
        </div>

        <div className="relative grid min-h-48 flex-1 place-items-center overflow-hidden px-5 py-6">
          {camera ? (
            <div className="relative aspect-[3/2] w-full max-w-80 rounded-[1.75rem] shadow-[0_0_0_100vmax_rgb(8_14_12/0.62),inset_0_0_0_4px_#ffd02b]">
              <span aria-hidden className="absolute inset-x-5 top-[calc(50%-2.75rem)] h-0.5 animate-[regal-beam_1.8s_ease-in-out_infinite] bg-[#ff4b36]" />
            </div>
          ) : denied ? (
            <div className="flex max-w-80 flex-col items-center gap-4 text-center">
              <p>Bez kamery kódy nepřečtu. Obraz nikam neposílám ani neukládám.</p>
              <Button onClick={() => void openCameraSettings()}>Povolit kameru</Button>
            </div>
          ) : (
            <div className="w-full max-w-80"><CodeForm key={bag.reduce((s, b) => s + b.count, 0)} busy={busy} onFind={find} /></div>
          )}
        </div>

        <div className="relative z-1 flex flex-col gap-4 pb-[calc(1.25rem+var(--safe-bottom))]">
          <p role="status" className="min-h-6 px-5 text-center font-medium">
            {busy ? "Hledám výrobek…" : message || (mode === "unpack" ? (bag.length ? "" : "Skenuj jednu věc za druhou.") : camera ? "Namiř na čárový kód." : "")}
          </p>
          {mode === "unpack" ? (
            <div>
              <ul className="flex h-30 items-end gap-3 overflow-x-auto px-5">
                {bag.map((b) => {
                  const item = app.item(b.ref);
                  return item ? (
                    <li key={`${b.ref}|${b.g}|${b.count}`} className="shrink-0 animate-[regal-drop-in_0.5s_var(--snap)]">
                      <button
                        type="button" aria-label={`Ubrat ${item.name}`} className="press relative flex flex-col items-center"
                        onClick={() => setBag(bag.flatMap((x) => (x !== b ? [x] : x.count > 1 ? [{ ...x, count: x.count - 1 }] : [])))}
                      >
                        <span className="absolute -right-1 top-0 z-1 grid size-6 place-items-center rounded-full bg-white text-[#14201c]"><Minus size={15} strokeWidth={3.5} aria-hidden /></span>
                        <Picture item={item} className="size-24 text-4xl" />
                        {b.count > 1 || b.g ? <span className="display absolute -bottom-1 rounded-[0.25rem] bg-accent px-1.5 py-0.5 text-lg leading-none text-accent-foreground">{b.g ? amountOf(item, b.g * b.count) : `${b.count}×`}</span> : null}
                      </button>
                    </li>
                  ) : null;
                })}
              </ul>
              <div className="belt h-9" />
            </div>
          ) : null}
          <div className="flex gap-3 px-5">
            <Button look="soft" className="flex-1 px-3" onClick={() => setStep({ kind: "pick" })}>Bez kódu</Button>
            {camera || denied ? <Button look="soft" className="flex-1 px-3" onClick={() => setStep({ kind: "type" })}>Opsat kód</Button> : null}
            {mode === "unpack" ? <Button className="flex-1 px-3" disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>Vybaleno</Button> : null}
          </div>
        </div>
        <Toast fresh />
      </main>

      {step?.kind === "type" ? <Sheet title="Opsat kód" onClose={() => setStep(undefined)}><CodeForm busy={busy} onFind={find} /></Sheet> : null}
      {step?.kind === "pick" ? (
        <ItemPicker
          title={step.weighed ? "Od pultu. Co to je?" : "Co to je?"} onClose={() => setStep(undefined)}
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
    </>
  );
}

function CodeForm({ busy, onFind }: { busy: boolean; onFind: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onFind(code);
      }}
    >
      <Field label="Číslo pod čárovým kódem">
        <input className="field display h-18 text-center text-4xl tracking-wider" inputMode="numeric" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} placeholder="8594…" />
      </Field>
      <Button type="submit" busy={busy} disabled={!code.trim()}>Najít výrobek</Button>
    </form>
  );
}

function WeightSheet({ itemRef, onClose, onDone }: { itemRef: Ref; onClose: () => void; onDone: (g: number) => void }) {
  const item = useApp().item(itemRef);
  const [g, setG] = useState<number>();
  const [pieces, setPieces] = useState<number>();
  if (!item) return null;
  return (
    <Sheet title={item.name} bare onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Přidat do nákupu</Button>}>
      <ItemHeader item={item} note="Váhu najdeš na etiketě nebo účtence." />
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
        <NumberField label="Váha" unit={item.flags.has("d") ? "ml" : "g"} value={g} onChange={setG} />
      </div>
    </Sheet>
  );
}
