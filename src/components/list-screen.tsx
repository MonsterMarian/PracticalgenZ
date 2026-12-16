"use client";

import { useEffect, useState } from "react";
import { Check, MoreHorizontal, Plus } from "lucide-react";
import { Checkout, type Bought } from "@/components/add-flow";
import { addToList, saveHouse, useApp, type AppData } from "@/components/app-context";
import { Rest } from "@/components/fridge-screen";
import { amountOf, FoodGrid, ItemDetail, ItemHeader, PictureGrid, SearchBox } from "@/components/item-parts";
import { Picture, Price, Sticker } from "@/components/shelf";
import { Button, Choice, Field, IconButton, notify, NumberField, Sheet, Stepper } from "@/components/ui";
import { tick, useGlide } from "@/lib/feel";
import { pricesOf, searchFoods, type Item } from "@/lib/foods";
import { change, DEPTS, foodRef, productRef, type Ref, type ShopItem } from "@/lib/model";
import { quote } from "@/lib/prices";
import { quality } from "@/lib/quality";
import { commit, watchClosely } from "@/lib/store";

/** Stejná věc od víc lidí je jedna věc na polici. */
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

function entriesOf(app: AppData): Entry[] {
  const groups = new Map<Ref, [string, ShopItem][]>();
  for (const row of Object.entries(app.state.shop)) groups.set(row[1].ref, [...(groups.get(row[1].ref) ?? []), row]);
  return [...groups].flatMap(([ref, rows]): Entry[] => {
    const item = app.item(ref);
    if (!item) return [];
    const grams = rows.flatMap(([, r]) => r.g ?? []);
    const qty = rows.reduce((s, [, r]) => s + r.qty, 0);
    const g = grams.length ? grams.reduce((a, b) => a + b, 0) : undefined;
    const price = quote(pricesOf(ref, app.state.price, app.state.product), app.settings.shop, app.now);
    const weight = g ?? (item.packG ?? item.unitG ?? 0) * qty;
    return [{ ref, item, rows, qty, g, bought: rows.every(([, r]) => r.bought), cost: price && weight ? price.perG * weight : undefined, sale: Boolean(price?.sale) }];
  });
}

const amountText = (e: Entry) => (e.g ? amountOf(e.item, e.g) : e.qty > 1 ? `${e.qty}×` : "");

export function ListScreen() {
  const app = useApp();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Ref>();
  const [checkout, setCheckout] = useState<Bought[]>();
  const glide = useGlide<HTMLDivElement>();
  useEffect(watchClosely, []);

  const entries = entriesOf(app);
  const todo = DEPTS.flatMap((dept) => entries.filter((e) => !e.bought && e.item.dept === dept));
  const bought = entries.filter((e) => e.bought);
  const toggle = (e: Entry) => {
    const at = e.bought ? undefined : new Date().toISOString();
    tick();
    commit(e.rows.map(([key, row]) => change("shop", key, { ...row, bought: at })));
  };

  const sum = (list: Entry[]) => list.reduce((s, e) => s + (e.cost ?? 0), 0);
  const unpriced = entries.filter((e) => e.cost === undefined).length;
  const forgotten = bought.some((e) => e.rows.some(([, r]) => r.bought && app.now - Date.parse(r.bought) > HALF_DAY));
  const finish = () => setCheckout(bought.map((e) => ({ ref: e.ref, count: e.qty, g: e.g, mine: e.rows.length === 1 ? e.rows[0][1].mine : undefined })));
  const current = entries.find((e) => e.ref === open);
  const goods = (e: Entry) => <Goods entry={e} onToggle={() => toggle(e)} onOpen={() => setOpen(e.ref)} />;

  return (
    <main className="page flex flex-col gap-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="display text-5xl leading-none">Nákup</h1>
          {entries.length ? (
            <p className="mt-2 flex items-end gap-2 text-[0.9375rem] text-muted">
              {unpriced === entries.length ? "Ceny zatím neznám" : <><Price value={sum(entries)} className="text-3xl text-foreground" /> {unpriced ? `a ${unpriced} bez ceny` : "odhadem"}</>}
            </p>
          ) : null}
        </div>
        <button type="button" onClick={() => setAdding(true)} className="press flex h-12 items-center gap-1.5 rounded-2xl bg-foreground pl-3.5 pr-4.5 font-bold text-background"><Plus size={22} strokeWidth={2.75} /> Přidat</button>
      </header>

      {forgotten ? (
        <div className="card flex flex-wrap items-center gap-3 p-4">
          <p className="min-w-40 flex-1 font-medium leading-snug">V košíku máš věci z dřívějška. Jsou už doma?</p>
          <Button look="soft" onClick={finish}>Dát je domů</Button>
        </div>
      ) : null}

      <div ref={glide} className="relative flex flex-col gap-7">
        {todo.length ? (
          <ul className="shelf aisles">
            {todo.map((e, i) => (
              <li key={e.ref}>{e.item.dept === todo[i - 1]?.item.dept ? null : <span className="aisle display">{e.item.dept}</span>}{goods(e)}</li>
            ))}
            <Rest count={todo.length} />
          </ul>
        ) : null}
        {bought.length ? (
          <section>
            <h2 className="display text-3xl leading-none">V košíku</h2>
            <ul className="shelf">{bought.map((e) => <li key={e.ref}>{goods(e)}</li>)}<Rest count={bought.length} /></ul>
          </section>
        ) : null}
      </div>

      {entries.length ? null : (
        <div className="flex flex-col gap-6">
          <ul aria-hidden className="shelf">{[0, 1, 2].map((i) => <li key={i}><span className="shelf-item"><span className="shelf-wall" /><span className="tag min-h-16 opacity-60" /></span></li>)}</ul>
          <div className="flex flex-col gap-2">
            <h2 className="display text-4xl leading-none">Regály jsou prázdné</h2>
            <p className="text-muted">Přidej, co dochází. V obchodě to najdeš podle obrázku a podle oddělení.</p>
          </div>
          <Button onClick={() => setAdding(true)}>Přidat první věc</Button>
        </div>
      )}

      {bought.length ? (
        <div className="dock flex animate-[rise_0.4s_var(--spring)] items-center gap-3 rounded-[1.25rem] bg-foreground p-2 pl-5 text-background shadow-[0_10px_24px_rgb(10_30_24/0.3)]">
          <span className="flex-1 leading-tight">{sum(bought) ? <Price value={sum(bought)} className="text-4xl" /> : <span className="display text-3xl leading-none">{bought.length} ks</span>}</span>
          <Button onClick={finish}>Hotovo s nákupem</Button>
        </div>
      ) : null}

      {adding ? <AddSheet onClose={() => setAdding(false)} /> : null}
      {current ? <EntrySheet entry={current} onClose={() => setOpen(undefined)} /> : null}
      {checkout ? <Checkout bought={checkout} onClose={() => setCheckout(undefined)} onSaved={() => setCheckout(undefined)} /> : null}
    </main>
  );
}

/** Ťuknutí na věc ji dá do košíku, tři tečky otevřou podrobnosti. */
function Goods({ entry: e, onToggle, onOpen }: { entry: Entry; onToggle: () => void; onOpen: () => void }) {
  const app = useApp();
  const home = app.mine.filter((p) => p.item.ref === e.ref).reduce((s, p) => s + p.left, 0);
  const q = e.item.product && !app.settings.hideQuality ? quality(e.item) : undefined;
  const notes = [amountText(e), home ? `doma ${amountOf(e.item, home)}` : "", e.rows.find(([, r]) => r.note)?.[1].note].filter(Boolean);
  return (
    <div data-glide={e.ref} className="relative flex w-full">
      <button type="button" aria-pressed={e.bought} onClick={onToggle} className="shelf-item">
        <span className="shelf-wall">
          <Picture item={e.item} className={`size-23 text-4xl ${e.bought ? "opacity-45" : ""}`} />
          {q && !e.bought ? <span className="absolute bottom-[4.25rem] left-1.5"><Sticker quality={q} className="text-base" /></span> : null}
          {e.bought ? <span className="stamp absolute bottom-6 grid size-12 -rotate-6 place-items-center rounded-full bg-[#178048] text-white [animation-delay:0s]"><Check size={28} strokeWidth={3.5} aria-hidden /></span> : null}
        </span>
        <span className="tag" data-tone={e.sale && !e.bought ? "warn" : undefined}>
          <span className={`display line-clamp-2 min-h-[2em] text-lg leading-none ${e.bought ? "opacity-60" : ""}`}>{e.item.name}</span>
          {notes.length ? <span className="tag-note line-clamp-2">{notes.join(", ")}</span> : null}
          <span className="mt-auto flex items-end justify-between gap-1 pt-0.5">
            {e.cost ? <Price value={e.cost} className="text-[1.625rem]" /> : <span />}
            {app.shared ? (
              <span className="flex gap-0.5">
                {e.rows.map(([key, r]) => (
                  <span key={key} role="img" aria-label={app.nick(r.by)} className="size-3 rounded-[0.2rem]" style={{ background: app.state.members.find((m) => m.id === r.by)?.color }} />
                ))}
              </span>
            ) : null}
          </span>
        </span>
      </button>
      <IconButton label={`Upravit ${e.item.name}`} onClick={onOpen} className="absolute right-0 top-[calc(var(--wall,6.5rem)-6.5rem)] text-muted"><MoreHorizontal size={22} strokeWidth={2.5} /></IconButton>
    </div>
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
      title={entry.item.name} bare onClose={onClose}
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
      <ItemHeader item={entry.item} price={entry.cost} onDetail={text ? undefined : () => setDetail(true)} />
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
  const known = query ? Object.entries(app.state.product).filter(([, p]) => !p.dish).map(([k]) => productRef(k)) : [];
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
      {often.length ? <section><h3 className="display mb-3 text-2xl leading-none">Často kupuješ</h3><PictureGrid items={often} onPick={add} badge={badge} /></section> : null}
      <FoodGrid query={query} refs={[...known, ...searchFoods(query).map((f) => foodRef(f.id))]} onPick={add} badge={badge} />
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