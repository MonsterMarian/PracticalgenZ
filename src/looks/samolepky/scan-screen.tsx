"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { AddFlow, Checkout, type Bought } from "@/looks/samolepky/add-flow";
import { TakeSheet } from "@/looks/samolepky/fridge-screen";
import { amountOf, bigSticker, ItemPicker, ItemTitle, ProductForm } from "@/looks/samolepky/item-parts";
import { Bag } from "@/looks/samolepky/pile";
import { Button, Field, IconButton, NumberField, Segments, Sheet, Toast } from "@/looks/samolepky/ui";
import { readCode } from "@/lib/ean";
import { paint, tick, type Color } from "@/lib/feel";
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

/** `color` je barva místa, ze kterého se sem přišlo. */
export function ScanScreen({ color, onClose }: { color: Color; onClose: () => void }) {
  const app = useApp();
  useLayoutEffect(() => paint(color), [color]);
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

  const total = bag.reduce((s, b) => s + b.count, 0);
  const tile = step?.kind === "existing" ? tilesOf(app.mine).find((t) => t.ref === step.ref) : undefined;
  return (
    <>
      <main className="night fixed inset-0 z-10 mx-auto flex max-w-[34rem] flex-col" style={camera ? { background: "transparent" } : undefined}>
        <header className="relative z-1 flex items-center gap-3 px-5 pb-3 pt-[calc(0.875rem+var(--safe-top))]">
          <h1 className="wide flex-1 title">{mode === "code" ? "Co to je?" : total ? `V síťovce ${total}` : "Vybalit nákup"}</h1>
          <IconButton label="Zavřít skener" onClick={onClose}><X size={24} strokeWidth={3} /></IconButton>
        </header>
        <div className="relative z-1 px-5">
          <Segments label="Režim" options={[["code", "Jedna věc"], ["unpack", "Vybalit nákup"]]} value={mode} onChange={setMode} />
        </div>

        <div className="relative grid min-h-48 flex-1 place-items-center overflow-hidden px-5 py-6">
          {camera ? (
            <div className="relative aspect-[3/2] w-full max-w-80 rounded-[2rem] shadow-[0_0_0_100vmax_rgb(12_6_22/0.66),inset_0_0_0_6px_#fff]">
              <span aria-hidden className="absolute inset-x-6 top-[calc(50%-2.75rem)] h-1 animate-[samolepky-beam_1.8s_ease-in-out_infinite] rounded-full bg-[#ff3b52]" />
            </div>
          ) : denied ? (
            <div className="flex max-w-80 flex-col items-center gap-4 text-center">
              <p>Bez kamery kódy nepřečtu. Obraz nikam neposílám ani neukládám.</p>
              <Button onClick={() => void openCameraSettings()}>Povolit kameru</Button>
            </div>
          ) : (
            <div className="w-full max-w-80"><CodeForm key={total} busy={busy} onFind={find} /></div>
          )}
        </div>

        <div className="relative z-1 flex flex-col gap-4 pb-[calc(1.25rem+var(--safe-bottom))]">
          <p role="status" className="min-h-6 px-5 text-center text-lg font-semibold">
            {busy ? "Hledám výrobek…" : message || (mode === "unpack" ? (bag.length ? "" : "Skenuj jednu věc za druhou.") : camera ? "Namiř na čárový kód." : "")}
          </p>
          {mode === "unpack" ? (
            <div className="px-5 pt-14">
              <Bag
                height={camera ? 190 : 150}
                things={bag.flatMap((b) => {
                  const item = app.item(b.ref);
                  return item ? [{
                    id: `${b.ref}|${b.g}`, item, label: `Ubrat ${item.name}`, mark: b.g ? amountOf(item, b.g * b.count) : b.count > 1 ? `${b.count}×` : undefined,
                    onClick: () => setBag(bag.flatMap((x) => (x !== b ? [x] : x.count > 1 ? [{ ...x, count: x.count - 1 }] : []))),
                  }] : [];
                })}
              />
            </div>
          ) : null}
          <div className="flex gap-3 px-5 [&>*]:flex-1 [&>*]:px-3">
            <Button look="soft" onClick={() => setStep({ kind: "pick" })}>Bez kódu</Button>
            {camera || denied ? <Button look="soft" onClick={() => setStep({ kind: "type" })}>Opsat kód</Button> : null}
            {mode === "unpack" ? <Button disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>Vybaleno</Button> : null}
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
    <Sheet title={item.name} sticker={bigSticker(item)} onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Hodit do síťovky</Button>}>
      <ItemTitle item={item} note="Váhu najdeš na etiketě nebo účtence." />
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
