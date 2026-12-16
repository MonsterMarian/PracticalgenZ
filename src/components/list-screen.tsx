"use client";

import { useRef, useState } from "react";
import { MoreVertical } from "lucide-react";
import { Checkout, type Bought } from "@/components/add-flow";
import { addToList, saveHouse, useApp, type AppData } from "@/components/app-context";
import { amountOf, bigSticker, FoodGrid, ItemDetail, ItemTitle, PictureGrid, SearchBox } from "@/components/item-parts";
import { Bag } from "@/components/pile";
import { Lettering, Picture, Price } from "@/components/sticker";
import { Button, Choice, Field, IconButton, notify, NumberField, Sheet, Stepper } from "@/components/ui";
import { lift, tick, useGlide } from "@/lib/feel";
import { pricesOf, type Item } from "@/lib/foods";
import { change, DEPTS, foodRef, productRef, type Ref, type ShopItem } from "@/lib/model";
import { portionOf, quote } from "@/lib/prices";
import { commit } from "@/lib/store";

/** Stejná věc od víc lidí je jeden řádek. */
interface Entry {
  ref: Ref;
  item: Item;
  rows: [string, ShopItem][];
  qty: number;
  g?: number;
  bought: boolean;
  cost?: number;
  sale: boolean;
}

const HALF_DAY = 12 * 3_600_000;
const BAG_PX = 224;

function entriesOf(app: AppData): Entry[] {
  const groups = new Map<Ref, [string, ShopItem][]>();
  for (const row of Object.entries(app.state.shop)) groups.set(row[1].ref, [...(groups.get(row[1].ref) ?? []), row]);
  return [...groups].flatMap(([ref, rows]): Entry[] => {
    const item = app.item(ref);
    if (!item) return [];
    const grams = rows.flatMap(([, r]) => r.g ?? []);
    const qty = rows.reduce((s, [, r]) => s + r.qty, 0);
    const g = grams.length ? grams.reduce((a, b) => a + b, 0) : undefined;
    const prices = pricesOf(ref, app.state.price, app.state.product);
    const price = quote(prices, app.settings.shop, app.now);
    const usual = portionOf(item, qty, prices);
    const weight = g ?? (usual.g ?? 0) * usual.count;
    return [{ ref, item, rows, qty, g, bought: rows.every(([, r]) => r.bought), cost: price && weight ? price.perG * weight : undefined, sale: Boolean(price?.sale) }];
  });
}

const amountText = (e: Entry) => (e.g ? amountOf(e.item, e.g) : e.qty > 1 ? `${e.qty}×` : "");
const things = (n: number) => `${n} ${n === 1 ? "věc" : n < 5 ? "věci" : "věcí"}`;

/** Nahoře co ještě chybí, dole síťovka. Ťuknutí na řádek věc opravdu hodí dovnitř. */
export function ListScreen() {
  const app = useApp();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Ref>();
  const [checkout, setCheckout] = useState<Bought[]>();
  const launches = useRef(new Map<string, DOMRect>());
  const glide = useGlide<HTMLDivElement>();

  const entries = entriesOf(app);
  const todo = entries.filter((e) => !e.bought);
  const bought = entries.filter((e) => e.bought);
  const toggle = (e: Entry) => {
    const at = e.bought ? undefined : new Date().toISOString();
    tick();
    commit(e.rows.map(([key, row]) => change("shop", key, { ...row, bought: at })));
  };

  const sum = (list: Entry[]) => list.reduce((s, e) => s + (e.cost ?? 0), 0);
  const forgotten = bought.some((e) => e.rows.some(([, r]) => r.bought && app.now - Date.parse(r.bought) > HALF_DAY));
  const finish = () => setCheckout(bought.map((e) => ({ ref: e.ref, count: e.qty, g: e.g, mine: e.rows.length === 1 ? e.rows[0][1].mine : undefined })));
  const current = entries.find((e) => e.ref === open);

  return (
    <main className="page flex flex-col">
      <header className="flex min-h-12 items-center justify-between gap-3">
        <h1 className="wide title">{todo.length ? `Ještě ${things(todo.length)}` : "Koupit"}</h1>
        {entries.length ? <Button small onClick={() => setAdding(true)}>Přidat</Button> : null}
      </header>

      {todo.length ? (
        <div ref={glide} className="relative mt-6 flex flex-col gap-8">
          {DEPTS.map((dept) => {
            const inDept = todo.filter((e) => e.item.dept === dept);
            return inDept.length ? (
              <section key={dept}>
                <h2 className="font-semibold">{dept}</h2>
                <ul>
                  {inDept.map((e) => (
                    <Line
                      key={e.ref} entry={e} onOpen={() => setOpen(e.ref)}
                      onToss={(from) => {
                        launches.current.set(e.ref, from);
                        toggle(e);
                      }}
                    />
                  ))}
                </ul>
              </section>
            ) : null;
          })}
          {sum(todo) ? <p className="flex items-end justify-between gap-3 border-t-3 border-ink pt-4 text-lg font-bold">Vyjde asi na <Price value={Math.round(sum(todo))} className="text-5xl font-black" /></p> : null}
        </div>
      ) : (
        <div className="flex flex-col items-start pt-8">
          <Lettering text={bought.length ? "Máš všechno" : "Co dochází?"} tall={0.36} />
          <p className="mt-5 text-lg leading-snug">{bought.length ? "Až zaplatíš, uložím nákup rovnou domů." : "Přidej, co koupit. V obchodě na to jen ťukneš a spadne to do síťovky."}</p>
          {bought.length ? null : <Button className="mt-6" onClick={() => setAdding(true)}>Přidat první věc</Button>}
        </div>
      )}

      <div className="min-h-24 flex-1" />
      <Bag
        height={BAG_PX} launches={launches}
        things={bought.map((e) => ({ id: e.ref, item: e.item, label: `Vrátit na seznam: ${e.item.name}`, mark: e.qty > 1 && !e.g ? `${e.qty}×` : undefined, onClick: () => toggle(e) }))}
      />
      {bought.length ? (
        <div className="sticky bottom-[calc(var(--nav)+1.25rem+var(--safe-bottom))] z-10 mt-4 flex justify-center">
          <div className="pop flex max-w-full items-center gap-4 rounded-full bg-paper p-1.5 pl-6 text-paper-ink shadow-[0_0_0_3px_var(--paper-ink)]">
            <span className="display text-[min(1.875rem,8vw)] leading-none">{sum(bought) ? <Price value={Math.round(sum(bought))} /> : things(bought.length)}</span>
            <button type="button" onClick={finish} className="press min-h-12 rounded-full bg-paper-ink px-[min(1.5rem,5vw)] text-lg font-bold text-white">{forgotten ? "Už je to doma" : "Zaplaceno"}</button>
          </div>
        </div>
      ) : null}

      {adding ? <AddSheet onClose={() => setAdding(false)} /> : null}
      {current ? <EntrySheet entry={current} onClose={() => setOpen(undefined)} /> : null}
      {checkout ? <Checkout bought={checkout} onClose={() => setCheckout(undefined)} onSaved={() => setCheckout(undefined)} /> : null}
    </main>
  );
}

function Line({ entry: e, onToss, onOpen }: { entry: Entry; onToss: (from: DOMRect) => void; onOpen: () => void }) {
  const app = useApp();
  const row = useRef<HTMLLIElement>(null);
  const sticker = useRef<HTMLSpanElement>(null);
  const home = app.mine.filter((p) => p.item.ref === e.ref).reduce((s, p) => s + p.left, 0);
  const notes = [amountText(e), home ? `doma ${amountOf(e.item, home)}` : "", e.rows.find(([, r]) => r.note)?.[1].note].filter(Boolean);
  return (
    <li ref={row} data-glide={e.ref} className="flex items-center">
      <button type="button" aria-label={`Do síťovky: ${e.item.name}`} onClick={() => sticker.current && onToss(sticker.current.getBoundingClientRect())} className="press flex min-w-0 flex-1 items-center gap-3 py-1 text-left">
        <span ref={sticker} className="-ml-2 shrink-0"><Picture item={e.item} className="size-[min(6rem,26vw)]" /></span>
        <span className="min-w-0 flex-1">
          <span className="display block text-[min(1.75rem,8vw)]">{e.item.name}</span>
          {e.cost || notes.length ? (
            <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 leading-tight text-muted">
              {e.cost ? <span className={e.sale ? "flag -ml-1" : "text-ink"} data-tone="warn"><Price value={e.cost} className="text-xl" /></span> : null}
              {notes.join(", ")}
            </span>
          ) : null}
          {app.shared ? (
            <span className="mt-1.5 flex gap-1">
              {e.rows.map(([key, r]) => <span key={key} role="img" aria-label={app.nick(r.by)} className="size-3.5 rounded-full bg-ink" style={{ background: app.state.members.find((m) => m.id === r.by)?.color }} />)}
            </span>
          ) : null}
        </span>      </button>
      <IconButton label={`Upravit ${e.item.name}`} onClick={() => row.current && lift(row.current, onOpen)} className="-mr-4"><MoreVertical size={24} strokeWidth={3} /></IconButton>
    </li>
  );
}

function EntrySheet({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const app = useApp();
  // Když to chce jen spolubydlící, upravuje se jeho řádek, ať se počet nezdvojí.
  const [key, row] = entry.rows.find(([, r]) => r.by === app.uid) ?? entry.rows[0];
  const [qty, setQty] = useState(row.qty);
  const [g, setG] = useState(row.g);
  const [note, setNote] = useState(row.note ?? "");
  const [mine, setMine] = useState(row.mine ?? (app.shared && app.house.own === "mine"));
  const [detail, setDetail] = useState(false);
  const text = entry.ref.startsWith("t:");
  const pinned = app.house.pinned.includes(entry.ref);
  const save = () => {
    commit([change("shop", key, { ...row, qty, g, note: note.trim() || undefined, mine })]);
    onClose();
  };
  return (
    <Sheet
      title={entry.item.name} sticker={bigSticker(entry.item)} onClose={onClose}
      footer={
        <>
          <Button
            look="danger" className="flex-1"
            onClick={() => {
              notify("Smazáno ze seznamu.", commit(entry.rows.map(([id]) => change("shop", id, null))));
              onClose();
            }}
          >
            Smazat
          </Button>
          <Button className="flex-1" onClick={save}>Uložit</Button>
        </>
      }
    >
      <ItemTitle item={entry.item} price={entry.cost} onDetail={text ? undefined : () => setDetail(true)} />
      <Stepper label={entry.rows.length > 1 ? "Kolik chci já" : "Počet"} value={qty} onChange={setQty} />
      {text ? null : <NumberField label="Nebo množství" unit={entry.item.flags.has("d") ? "ml" : "g"} value={g} onChange={setG} />}
      <Field label="Poznámka"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Třeba jen v akci" /></Field>
      {app.shared ? <Choice label="Čí to bude" options={[["shared", "Společné"], ["mine", "Moje"]]} value={mine ? "mine" : "shared"} onChange={(v) => setMine(v === "mine")} /> : null}
      {text ? null : (
        <Button
          look="soft" aria-pressed={pinned}
          onClick={() => void saveHouse(app, { pinned: pinned ? app.house.pinned.filter((r) => r !== entry.ref) : [...app.house.pinned, entry.ref] })}
        >
          {pinned ? "Nenabízet mezi častými" : "Nabízet mezi častými"}
        </Button>
      )}
      {detail ? <ItemDetail itemRef={entry.ref} onClose={() => setDetail(false)} /> : null}
    </Sheet>
  );
}

const OFTEN_DAYS = 60;

function oftenBought(app: AppData): Item[] {
  const since = new Date(app.now - OFTEN_DAYS * 86_400_000).toISOString();
  const counts = new Map<Ref, number>();
  for (const s of Object.values(app.state.stock)) {
    if (s.at < since || (s.product && app.state.product[s.product]?.dish)) continue;
    const ref = s.product ? productRef(s.product) : foodRef(s.food ?? "");
    counts.set(ref, (counts.get(ref) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).map(([ref]) => ref);
  return [...new Set([...app.house.pinned, ...top])].slice(0, 12).flatMap((ref) => app.item(ref) ?? []);
}

function AddSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const often = query ? [] : oftenBought(app);
  const add = (ref: Ref) => {
    tick();
    commit([addToList(app, ref)]);
  };
  const badge = (ref: Ref) => {
    const row = app.state.shop[`${ref}|${app.uid}`];
    return row && !row.bought ? `${row.qty}×` : null;
  };
  return (
    <Sheet title="Co dochází?" onClose={onClose} footer={<Button className="flex-1" onClick={onClose}>Hotovo</Button>}>
      <SearchBox value={query} onChange={setQuery} placeholder="Třeba mléko nebo prací gel" />
      {often.length ? <section><h3 className="wide mb-3 text-xl">Často kupuješ</h3><PictureGrid items={often} onPick={add} badge={badge} /></section> : null}
      <FoodGrid query={query} onPick={add} badge={badge} />
      {query.trim() ? (
        <Button
          look="soft"
          onClick={() => {
            add(`t:${query.trim()}`);
            setQuery("");
          }}
        >
          Přidat „{query.trim()}“ jako text
        </Button>
      ) : null}
    </Sheet>
  );
}
