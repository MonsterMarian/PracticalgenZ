"use client";

import { useState } from "react";
import { Check, Minus, X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { SCAN_MODES, useScan } from "@/components/use-scan";
import { AddFlow, Checkout } from "@/looks/regal/add-flow";
import { TakeSheet } from "@/looks/regal/fridge-screen";
import { amountOf, FoodGrid, ItemHeader, ItemPicker, PictureGrid, ProductForm, SearchBox } from "@/looks/regal/item-parts";
import { Picture } from "@/looks/regal/shelf";
import { AmountPicker, Button, Field, IconButton, NumberField, Segments, Sheet, Stepper, Toast } from "@/looks/regal/ui";
import { searchFoods, START } from "@/lib/foods";
import { tilesOf, type Pack } from "@/lib/fridge";
import { foodRef, productRef, type Ref } from "@/lib/model";
import { openCameraSettings } from "@/lib/scanner";

/** `first` je první spuštění: jediný úkol je naplnit lednici. */
export function ScanScreen({ first, onClose }: { first?: boolean; onClose: () => void }) {
  const scan = useScan();
  const { app, mode, step, setStep, close, busy, camera, denied, bag, setBag, added } = scan;
  const tile = step?.kind === "existing" ? tilesOf(app.mine).find((t) => t.ref === step.ref) : undefined;
  const pack = step?.kind === "left" ? added.find((p) => p.key === step.key) : undefined;
  return (
    <>
      <main className={`night fixed inset-0 z-10 mx-auto flex max-w-[40rem] flex-col ${camera ? "" : "bg-background"}`}>
        <header className="relative z-1 flex items-center gap-3 px-5 pb-3 pt-[calc(1rem+var(--safe-top))]">
          <h1 className="display flex-1 text-4xl leading-none">{first ? "Co máš doma" : "Skenovat"}</h1>
          <IconButton label="Zavřít skener" onClick={onClose}><X size={22} strokeWidth={2.5} /></IconButton>
        </header>
        <div className="relative z-1 px-5">
          {first ? <p className="leading-snug">Vezmi telefon k lednici, mrazáku a spíži a projdi je věc po věci.</p> : <Segments label="Režim" options={SCAN_MODES} value={mode} onChange={scan.setMode} />}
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
            <div className="w-full max-w-80"><CodeForm key={bag.reduce((s, b) => s + b.count, added.length)} busy={busy} onFind={scan.find} /></div>
          )}
        </div>

        <div className="relative z-1 flex flex-col gap-4 pb-[calc(1.25rem+var(--safe-bottom))]">
          <p role="status" className="min-h-6 px-5 text-center font-medium">{scan.status}</p>
          {scan.count ? <div className="px-5"><Stepper label="Kolik je kusů?" value={scan.count} onChange={scan.setCount} /></div> : null}
          {mode === "unpack" ? (
            <Belt>
              {bag.map((b) => {
                const item = app.item(b.ref);
                return item ? (
                  <BeltItem
                    key={`${b.ref}|${b.g}|${b.count}`} label={`Ubrat ${item.name}`} note={b.g ? amountOf(item, b.g * b.count) : b.count > 1 ? `${b.count}×` : undefined}
                    onClick={() => setBag(bag.flatMap((x) => (x !== b ? [x] : x.count > 1 ? [{ ...x, count: x.count - 1 }] : [])))}
                  >
                    <span className="absolute -right-1 top-0 z-1 grid size-6 place-items-center rounded-full bg-white text-[#14201c]"><Minus size={15} strokeWidth={3.5} aria-hidden /></span>
                    <Picture item={item} className="size-24 text-4xl" />
                  </BeltItem>
                ) : null;
              })}
            </Belt>
          ) : null}
          {mode === "home" ? (
            <Belt>
              {added.map((p) => (
                <BeltItem key={p.key} label={`Upravit: ${p.item.name}, ${amountOf(p.item, p.left)}`} note={amountOf(p.item, p.left)} onClick={() => setStep({ kind: "left", key: p.key })}>
                  <Picture item={p.item} className="size-24 text-4xl" />
                </BeltItem>
              ))}
            </Belt>
          ) : null}
          <div className="flex gap-3 px-5">
            <Button look="soft" className="flex-1 px-3" onClick={() => setStep({ kind: "pick" })}>Bez kódu</Button>
            {camera || denied ? <Button look="soft" className="flex-1 px-3" onClick={() => setStep({ kind: "type" })}>Opsat kód</Button> : null}
            {mode === "unpack" ? <Button className="flex-1 px-3" disabled={!bag.length} onClick={() => setStep({ kind: "checkout" })}>Vybaleno</Button> : null}
            {mode === "home" ? <Button className="flex-1 px-3" disabled={!added.length} onClick={onClose}>{added.length ? `Hotovo (${added.length})` : "Hotovo"}</Button> : null}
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

/** Pás u pokladny, na který naskenované věci dopadají. */
const Belt = ({ children }: { children: React.ReactNode }) => (
  <div>
    <ul className="flex h-30 items-end gap-3 overflow-x-auto px-5">{children}</ul>
    <div className="belt h-9" />
  </div>
);

function BeltItem({ label, note, onClick, children }: { label: string; note?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <li className="shrink-0 animate-[regal-drop-in_0.5s_var(--snap)]">
      <button type="button" aria-label={label} className="press relative flex flex-col items-center" onClick={onClick}>
        {children}
        {note ? <span className="display absolute bottom-0 whitespace-nowrap rounded-[0.25rem] bg-accent px-1.5 py-0.5 text-lg leading-none text-accent-foreground">{note}</span> : null}
      </button>
    </li>
  );
}

/** Ovoce, zelenina a pečivo kód nemají, tak se doma jen ťukají. */
function HomePicker({ added, onPick, onClose }: { added: Pack[]; onPick: (ref: Ref) => void; onClose: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const badge = (ref: Ref) => (added.some((p) => p.item.ref === ref) ? <Check size={18} strokeWidth={4} aria-label="Mám" /> : null);
  const known = Object.keys(app.state.product).filter((k) => !app.state.product[k].dish).map(productRef);
  return (
    <Sheet title="Co máš bez kódu?" onClose={onClose} footer={<Button className="flex-1" onClick={onClose}>Zpátky ke skenování</Button>}>
      <p className="-mt-2 text-muted">Ťukni na všechno, co doma je. Množství odhadnu a kdykoli ho upravíš.</p>
      <SearchBox value={query} onChange={setQuery} placeholder="Něco jiného, třeba avokádo" />
      {query ? <FoodGrid query={query} refs={[...known, ...searchFoods(query).map((f) => foodRef(f.id))]} badge={badge} onPick={onPick} />
        : <PictureGrid items={START.flatMap(([id]) => app.item(foodRef(id)) ?? [])} badge={badge} onPick={onPick} />}
    </Sheet>
  );
}

function LeftSheet({ pack, onClose, onSave, onRemove }: { pack: Pack; onClose: () => void; onSave: (g: number) => void; onRemove: () => void }) {
  const [g, setG] = useState<number | undefined>(pack.left);
  return (
    <Sheet
      title={pack.item.name} bare onClose={onClose}
      footer={<><Button look="danger" className="flex-1" onClick={onRemove}>Nemám to</Button><Button className="flex-1" disabled={!g} onClick={() => g && onSave(g)}>Uložit</Button></>}
    >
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
    <Sheet title={item.name} bare onClose={onClose} footer={<Button className="flex-1" disabled={!g} onClick={() => g && onDone(g)}>Přidat</Button>}>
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
