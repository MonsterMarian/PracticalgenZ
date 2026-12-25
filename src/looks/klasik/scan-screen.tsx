"use client";

import { useState } from "react";
import { Keyboard, Minus, Search, X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { SCAN_MODES, useScan, type ScanMode } from "@/components/use-scan";
import { AddFlow, Checkout } from "@/looks/klasik/add-flow";
import { Tile } from "@/looks/klasik/food";
import { TakeSheet } from "@/looks/klasik/fridge-screen";
import { amountOf, FoodGrid, ItemHeader, ItemPicker, PictureGrid, ProductForm, SearchBox } from "@/looks/klasik/item-parts";
import { AmountPicker, Button, Field, IconButton, NumberField, Segments, Sheet, Stepper, Toast } from "@/looks/klasik/ui";
import { START } from "@/lib/foods";
import { tilesOf, type Pack } from "@/lib/fridge";
import { foodRef, PLACES, type Ref } from "@/lib/model";
import { openCameraSettings } from "@/lib/scanner";

const TITLES: Record<ScanMode, string> = { home: "Co máš doma", code: "Skenovat", unpack: "Vybalit nákup" };

/** `first` je první spuštění: jediný úkol je naplnit lednici. */
export function ScanScreen({ first, onClose }: { first?: boolean; onClose: () => void }) {
  const scan = useScan();
  const { app, mode, step, setStep, close, busy, camera, denied, bag, setBag, added } = scan;
  const total = bag.reduce((s, b) => s + b.count, 0);
  const tile = step?.kind === "existing" ? tilesOf(app.mine).find((t) => t.ref === step.ref) : undefined;
  const pack = step?.kind === "left" ? added.find((p) => p.key === step.key) : undefined;
  return (
    <>
      <main className="night fixed inset-0 z-10 flex flex-col" style={camera ? { background: "transparent" } : undefined}>
        <header className={`relative z-1 pt-[var(--safe-top)] ${camera ? "bg-black/70" : ""}`}>
          <div className="mx-auto max-w-[42rem] px-4 pb-3">
            <div className="flex min-h-14 items-center gap-3">
              <h1 className="flex-1 text-xl font-semibold tracking-tight">{TITLES[mode]}</h1>
              <IconButton label="Zavřít skener" onClick={onClose} className="-mr-2"><X size={24} /></IconButton>
            </div>
            {first ? <p className="leading-snug text-muted">Vezmi telefon k lednici, mrazáku a spíži a projdi je věc po věci.</p> : <Segments label="Režim" options={SCAN_MODES} value={mode} onChange={scan.setMode} />}
          </div>
        </header>

        <div className="relative grid min-h-44 flex-1 place-items-center overflow-hidden px-5 py-6">
          {camera ? (
            <div className="relative aspect-[3/2] w-full max-w-80 rounded-3xl shadow-[0_0_0_100vmax_rgb(0_0_0/0.7)]">
              <Frame />
              <span aria-hidden className="absolute inset-x-6 top-[calc(50%-2.75rem)] h-0.5 animate-[klasik-beam_1.8s_ease-in-out_infinite] rounded-full bg-accent" />
            </div>
          ) : denied ? (
            <div className="flex max-w-80 flex-col items-center gap-4 text-center">
              <p>Bez kamery kódy nepřečtu. Obraz nikam neposílám ani neukládám.</p>
              <Button onClick={() => void openCameraSettings()}>Povolit kameru</Button>
            </div>
          ) : (
            <div className="w-full max-w-80"><CodeForm key={total + added.length} busy={busy} onFind={scan.find} /></div>
          )}
        </div>

        <div className={`relative z-1 pb-[calc(1rem+var(--safe-bottom))] ${camera ? "bg-black/70" : ""}`}>
          <div className="mx-auto flex max-w-[42rem] flex-col gap-3 px-4 pt-3">
            <p role="status" className="min-h-6 text-center font-medium">{scan.status}</p>
            {scan.count ? <div className="card px-3 py-1"><Stepper label="Kolik je kusů?" value={scan.count} onChange={scan.setCount} /></div> : null}
            {mode === "unpack" && bag.length ? (
              <ul className={LIST}>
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
            {mode === "home" && added.length ? (
              <ul className={LIST}>
                {added.map((p) => (
                  <li key={p.key} className="flex items-center pr-1">
                    <button type="button" onClick={() => setStep({ kind: "left", key: p.key })} className="row flex min-w-0 flex-1 items-center gap-3 py-1.5 pl-3 text-left">
                      <Tile item={p.item} share={p.left / p.stock.g} className="size-13" />
                      <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{p.item.name}</span><span className="text-sm text-muted">{[p.item.brand === p.item.name ? "" : p.item.brand, amountOf(p.item, p.left), PLACES[p.stock.place].toLowerCase()].filter(Boolean).join(", ")}</span></span>
                      <span className="text-sm font-medium text-accent">Upravit</span>
                    </button>
                    <IconButton label={`Odebrat ${p.item.name}`} onClick={() => scan.remove(p.key)} className="text-muted"><X size={19} /></IconButton>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex gap-2 [&>*]:flex-1">
              <Button look="soft" onClick={() => setStep({ kind: "pick" })}><Search size={19} /> Bez kódu</Button>
              {camera || denied ? <Button look="soft" onClick={() => setStep({ kind: "type" })}><Keyboard size={20} /> Opsat kód</Button> : null}
            </div>
            {mode === "unpack" ? <Button disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>{total ? `Vybaleno (${total})` : "Vybaleno"}</Button> : null}
            {mode === "home" ? <Button disabled={!added.length} onClick={onClose}>{added.length ? `Hotovo, mám všechno (${added.length})` : "Hotovo"}</Button> : null}
          </div>
        </div>
        <Toast fresh />
      </main>

      {step?.kind === "type" ? <Sheet title="Opsat kód" onClose={close}><CodeForm busy={busy} onFind={scan.find} /></Sheet> : null}
      {step?.kind === "pick" && mode === "home" && !step.weighed ? <HomePicker added={added} onPick={scan.toggle} onClose={close} /> : step?.kind === "pick" ? (
        <ItemPicker
          title={step.weighed ? "Od pultu. Co to je?" : "Co to je?"} onClose={close}
          onPick={(ref) => (mode === "unpack" || step.weighed ? setStep({ kind: "weight", ref }) : scan.choose(ref))}
        />
      ) : null}
      {step?.kind === "weight" ? <WeightSheet itemRef={step.ref} onClose={close} onDone={(g) => scan.choose(step.ref, g)} /> : null}
      {step?.kind === "create" ? (
        <ProductForm productKey={step.ean} initial={step.draft} offline={step.offline} onClose={close} onSaved={(ref) => scan.choose(ref)} />
      ) : null}
      {step?.kind === "add" ? (
        <AddFlow itemRef={step.ref} grams={step.g} onClose={close} onEatExisting={() => setStep({ kind: "existing", ref: step.ref })} />
      ) : null}
      {pack ? <LeftSheet pack={pack} onClose={close} onSave={(g) => scan.setLeft(pack, g)} /> : null}
      {tile ? <TakeSheet tile={tile} onClose={close} /> : null}
      {step?.kind === "checkout" ? (
        <Checkout
          bought={bag} onClose={close}
          onSaved={() => {
            setBag([]);
            close();
          }}
        />
      ) : null}
    </>
  );
}

const LIST = "card max-h-[34dvh] divide-y overflow-y-auto";

/** Rohy hledáčku. */
export const Frame = () => (
  <svg viewBox="0 0 300 200" aria-hidden className="absolute inset-0 size-full fill-none stroke-current stroke-[5] [stroke-linecap:round]">
    <path d="M4 44V24A20 20 0 0 1 24 4h20M256 4h20a20 20 0 0 1 20 20v20M296 156v20a20 20 0 0 1-20 20h-20M44 196H24a20 20 0 0 1-20-20v-20" />
  </svg>
);

/** Ovoce, zelenina a pečivo kód nemají, tak se doma jen ťukají. */
function HomePicker({ added, onPick, onClose }: { added: Pack[]; onPick: (ref: Ref) => void; onClose: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const picked = (ref: Ref) => added.some((p) => p.item.ref === ref);
  return (
    <Sheet title="Co máš bez kódu?" hint="Ťukni na všechno, co doma je. Množství odhadnu, upravíš ho v seznamu." onClose={onClose} footer={<Button className="flex-1" onClick={onClose}>Zpátky ke skenování</Button>}>
      <SearchBox value={query} onChange={setQuery} placeholder="Něco jiného, třeba avokádo" />
      {query ? <FoodGrid query={query} picked={picked} onPick={onPick} /> : <PictureGrid items={START.flatMap(([id]) => app.item(foodRef(id)) ?? [])} picked={picked} onPick={onPick} />}
    </Sheet>
  );
}

function LeftSheet({ pack, onClose, onSave }: { pack: Pack; onClose: () => void; onSave: (g: number) => void }) {
  const [g, setG] = useState<number | undefined>(pack.left);
  return (
    <Sheet title={pack.item.name} onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onSave(g)}>Uložit</Button>}>
      <ItemHeader item={pack.item} note="Kolik toho doma je? Načaté balení stačí odhadnout." />
      <AmountPicker item={pack.item} whole={pack.stock.g} value={g} onChange={setG} />
    </Sheet>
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
    <Sheet title={item.name} onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Přidat</Button>}>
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
