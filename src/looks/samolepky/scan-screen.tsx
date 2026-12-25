"use client";

import { useLayoutEffect, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { SCAN_MODES, useScan } from "@/components/use-scan";
import { AddFlow, Checkout } from "@/looks/samolepky/add-flow";
import { TakeSheet } from "@/looks/samolepky/fridge-screen";
import { amountOf, bigSticker, FoodGrid, ItemPicker, ItemTitle, PictureGrid, ProductForm, SearchBox } from "@/looks/samolepky/item-parts";
import { Bag } from "@/looks/samolepky/pile";
import { AmountPicker, Button, Field, IconButton, NumberField, Segments, Sheet, Stepper, Toast } from "@/looks/samolepky/ui";
import { paint, type Color } from "@/lib/feel";
import { START } from "@/lib/foods";
import { tilesOf, type Pack } from "@/lib/fridge";
import { foodRef, type Ref } from "@/lib/model";
import { openCameraSettings } from "@/lib/scanner";

/** `color` je barva místa, ze kterého se sem přišlo. `first` je první spuštění: jediný úkol je naplnit lednici. */
export function ScanScreen({ color, first, onClose }: { color: Color; first?: boolean; onClose: () => void }) {
  useLayoutEffect(() => paint(color), [color]);
  const scan = useScan();
  const { app, mode, step, setStep, close, busy, camera, denied, bag, setBag, added } = scan;
  const total = mode === "home" ? added.length : bag.reduce((s, b) => s + b.count, 0);
  const tile = step?.kind === "existing" ? tilesOf(app.mine).find((t) => t.ref === step.ref) : undefined;
  const pack = step?.kind === "left" ? added.find((p) => p.key === step.key) : undefined;
  return (
    <>
      <main className="night fixed inset-0 z-10 mx-auto flex max-w-[34rem] flex-col" style={camera ? { background: "transparent" } : undefined}>
        <header className="relative z-1 flex items-center gap-3 px-5 pb-3 pt-[calc(0.875rem+var(--safe-top))]">
          <h1 className="wide flex-1 title">{mode === "code" ? "Co to je?" : mode === "home" ? "Co máš doma?" : total ? `V síťovce ${total}` : "Vybalit nákup"}</h1>
          <IconButton label="Zavřít skener" onClick={onClose}><X size={24} strokeWidth={3} /></IconButton>
        </header>
        <div className="relative z-1 px-5">
          {first ? <p className="text-lg leading-snug">Vezmi telefon k lednici, mrazáku a spíži a projdi je věc po věci.</p> : <Segments label="Režim" options={SCAN_MODES} value={mode} onChange={scan.setMode} />}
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
            <div className="w-full max-w-80"><CodeForm key={total} busy={busy} onFind={scan.find} /></div>
          )}
        </div>

        <div className="relative z-1 flex flex-col gap-4 pb-[calc(1.25rem+var(--safe-bottom))]">
          <p role="status" className="min-h-6 px-5 text-center text-lg font-semibold">{scan.status}</p>
          {scan.count ? <div className="px-5"><Stepper label="Kolik je kusů?" value={scan.count} onChange={scan.setCount} /></div> : null}
          {mode === "code" ? null : (
            <div className="px-5 pt-14">
              <Bag
                height={camera ? 190 : 150}
                things={mode === "home" ? added.map((p) => ({
                  id: p.key, item: p.item, label: `Upravit: ${p.item.name}, ${amountOf(p.item, p.left)}`, onClick: () => setStep({ kind: "left", key: p.key }),
                })) : bag.flatMap((b) => {
                  const item = app.item(b.ref);
                  return item ? [{
                    id: `${b.ref}|${b.g}`, item, label: `Ubrat ${item.name}`, mark: b.g ? amountOf(item, b.g * b.count) : b.count > 1 ? `${b.count}×` : undefined,
                    onClick: () => setBag(bag.flatMap((x) => (x !== b ? [x] : x.count > 1 ? [{ ...x, count: x.count - 1 }] : []))),
                  }] : [];
                })}
              />
            </div>
          )}
          <div className="flex gap-3 px-5 [&>*]:flex-1 [&>*]:px-3">
            <Button look="soft" onClick={() => setStep({ kind: "pick" })}>Bez kódu</Button>
            {camera || denied ? <Button look="soft" onClick={() => setStep({ kind: "type" })}>Opsat kód</Button> : null}
            {mode === "unpack" ? <Button disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>Vybaleno</Button> : null}
            {mode === "home" ? <Button disabled={!total} onClick={onClose}>{total ? `Hotovo (${total})` : "Hotovo"}</Button> : null}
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
      {pack ? (
        <LeftSheet
          pack={pack} onClose={close} onSave={(g) => scan.setLeft(pack, g)}
          onRemove={() => {
            scan.remove(pack.key);
            close();
          }}
        />
      ) : null}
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

/** Ovoce, zelenina a pečivo kód nemají, tak se doma jen ťukají. */
function HomePicker({ added, onPick, onClose }: { added: Pack[]; onPick: (ref: Ref) => void; onClose: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const taken = (ref: Ref) => added.some((p) => p.item.ref === ref);
  return (
    <Sheet title="Co máš bez kódu?" onClose={onClose} footer={<Button className="flex-1" onClick={onClose}>Zpátky ke skenování</Button>}>
      <p className="-mt-2 leading-snug">Odlep všechno, co doma je. Množství odhadnu a kdykoli ho upravíš.</p>
      <SearchBox value={query} onChange={setQuery} placeholder="Něco jiného, třeba avokádo" />
      {query ? <FoodGrid query={query} taken={taken} onPick={onPick} /> : <PictureGrid items={START.flatMap(([id]) => app.item(foodRef(id)) ?? [])} taken={taken} onPick={onPick} />}
    </Sheet>
  );
}

function LeftSheet({ pack, onClose, onSave, onRemove }: { pack: Pack; onClose: () => void; onSave: (g: number) => void; onRemove: () => void }) {
  const [g, setG] = useState<number | undefined>(pack.left);
  return (
    <Sheet
      title={pack.item.name} sticker={bigSticker(pack.item)} onClose={onClose}
      footer={<><Button look="danger" className="flex-1" onClick={onRemove}>Nemám to</Button><Button className="flex-1" disabled={!g} onClick={() => g && onSave(g)}>Uložit</Button></>}
    >
      <ItemTitle item={pack.item} note="Kolik toho doma je? Načaté balení stačí odhadnout." />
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
    <Sheet title={item.name} sticker={bigSticker(item)} onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Přidat</Button>}>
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
