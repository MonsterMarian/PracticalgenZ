"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard, Minus, Search, X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { AddFlow, Checkout, type Bought } from "@/looks/klasik/add-flow";
import { Tile } from "@/looks/klasik/food";
import { TakeSheet } from "@/looks/klasik/fridge-screen";
import { amountOf, ItemHeader, ItemPicker, ProductForm } from "@/looks/klasik/item-parts";
import { Button, Field, IconButton, NumberField, Segments, Sheet, Toast } from "@/looks/klasik/ui";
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

  const total = bag.reduce((s, b) => s + b.count, 0);
  const tile = step?.kind === "existing" ? tilesOf(app.mine).find((t) => t.ref === step.ref) : undefined;
  const status = busy ? "Hledám výrobek…" : message || (camera ? (mode === "unpack" ? "Skenuj jednu věc za druhou." : "Namiř na čárový kód.") : "");
  return (
    <>
      <main className="night fixed inset-0 z-10 flex flex-col" style={camera ? { background: "transparent" } : undefined}>
        <header className={`relative z-1 pt-[var(--safe-top)] ${camera ? "bg-black/70" : ""}`}>
          <div className="mx-auto max-w-[42rem] px-4 pb-3">
            <div className="flex min-h-14 items-center gap-3">
              <h1 className="flex-1 text-xl font-semibold tracking-tight">{mode === "code" ? "Skenovat" : "Vybalit nákup"}</h1>
              <IconButton label="Zavřít skener" onClick={onClose} className="-mr-2"><X size={24} /></IconButton>
            </div>
            <Segments label="Režim" options={[["code", "Jedna věc"], ["unpack", "Celý nákup"]]} value={mode} onChange={setMode} />
          </div>
        </header>

        <div className="relative grid min-h-44 flex-1 place-items-center overflow-hidden px-5 py-6">
          {camera ? (
            <div className="relative aspect-[3/2] w-full max-w-80 rounded-3xl shadow-[0_0_0_100vmax_rgb(0_0_0/0.7)]">
              <svg viewBox="0 0 300 200" aria-hidden className="absolute inset-0 size-full fill-none stroke-white stroke-[5] [stroke-linecap:round]">
                <path d="M4 44V24A20 20 0 0 1 24 4h20M256 4h20a20 20 0 0 1 20 20v20M296 156v20a20 20 0 0 1-20 20h-20M44 196H24a20 20 0 0 1-20-20v-20" />
              </svg>
              <span aria-hidden className="absolute inset-x-6 top-[calc(50%-2.75rem)] h-0.5 animate-[klasik-beam_1.8s_ease-in-out_infinite] rounded-full bg-accent" />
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

        <div className={`relative z-1 pb-[calc(1rem+var(--safe-bottom))] ${camera ? "bg-black/70" : ""}`}>
          <div className="mx-auto flex max-w-[42rem] flex-col gap-3 px-4 pt-3">
            <p role="status" className="min-h-6 text-center font-medium">{status}</p>
            {mode === "unpack" && bag.length ? (
              <ul className="card max-h-[34dvh] divide-y overflow-y-auto">
                {bag.map((b) => {
                  const item = app.item(b.ref);
                  return item ? (
                    <li key={`${b.ref}|${b.g}`} className="flex items-center gap-3 py-1.5 pl-3 pr-1">
                      <Tile item={item} className="size-11" />
                      <span className="min-w-0 flex-1 font-medium leading-snug">{item.name}{b.g ? <span className="block text-sm font-normal text-muted">{amountOf(item, b.g)}</span> : null}</span>
                      <span className="tabular-nums text-muted">{b.count}×</span>
                      <IconButton label={`Ubrat ${item.name}`} onClick={() => setBag(bag.flatMap((x) => (x !== b ? [x] : x.count > 1 ? [{ ...x, count: x.count - 1 }] : [])))}><Minus size={19} /></IconButton>
                    </li>
                  ) : null;
                })}
              </ul>
            ) : null}
            <div className="flex gap-2 [&>*]:flex-1">
              <Button look="soft" onClick={() => setStep({ kind: "pick" })}><Search size={19} /> Bez kódu</Button>
              {camera || denied ? <Button look="soft" onClick={() => setStep({ kind: "type" })}><Keyboard size={20} /> Opsat kód</Button> : null}
            </div>
            {mode === "unpack" ? <Button disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>{total ? `Vybaleno (${total})` : "Vybaleno"}</Button> : null}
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
        <input className="field h-14 text-center text-2xl font-semibold tracking-wider" inputMode="numeric" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} placeholder="8594…" />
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
    <Sheet title={item.name} onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Přidat do nákupu</Button>}>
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
