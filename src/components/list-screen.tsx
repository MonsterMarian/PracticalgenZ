"use client";

import { useEffect, useState } from "react";
import { MoreVertical, Pin, Plus, ShoppingBasket } from "lucide-react";
import { Checkout, type Bought } from "@/components/add-flow";
import { addToList, saveHouse, useApp, type AppData } from "@/components/app-context";
import { amountOf, ItemDetail, SearchBox } from "@/components/item-parts";
import { Button, Choice, Field, notify, NumberField, Picture, QualityDot, Sheet, Stepper } from "@/components/ui";
import { normalize, pricesOf, searchFoods, type Item } from "@/lib/foods";
import { change, DEPTS, foodRef, productRef, type Ref, type ShopItem } from "@/lib/model";
import { czk, quote } from "@/lib/prices";
import { quality } from "@/lib/quality";
import { commit, watchClosely } from "@/lib/store";

/** Stejná věc od víc lidí je jedna dlaždice. */
interface Entry {
  ref: Ref;
  item: Item;
  rows: [string, ShopItem][];
  qty: number;
  g?: number;
  bought: boolean;
}

const HALF_DAY = 12 * 3_600_000;

function entriesOf(app: AppData): Entry[] {
  const groups = new Map<Ref, [string, ShopItem][]>();
  for (const row of Object.entries(app.state.shop)) groups.set(row[1].ref, [...(groups.get(row[1].ref) ?? []), row]);
  return [...groups].flatMap(([ref, rows]): Entry[] => {
    const item = app.item(ref);
    if (!item) return [];
    const grams = rows.flatMap(([, r]) => r.g ?? []);
    return [{
      ref, item, rows, qty: rows.reduce((s, [, r]) => s + r.qty, 0),
      g: grams.length ? grams.reduce((a, b) => a + b, 0) : undefined, bought: rows.every(([, r]) => r.bought),
    }];
  });
}

const amountText = (e: Entry) => (e.g ? amountOf(e.item, e.g) : e.qty > 1 ? `${e.qty}×` : "");

export function ListScreen() {
  const app = useApp();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Ref>();
  const [checkout, setCheckout] = useState<Bought[]>();
  useEffect(watchClosely, []);

  const entries = entriesOf(app);
  const todo = entries.filter((e) => !e.bought);
  const bought = entries.filter((e) => e.bought);
  const toggle = (e: Entry) => {
    const at = e.bought ? undefined : new Date().toISOString();
    commit(e.rows.map(([key, row]) => change("shop", key, { ...row, bought: at })));
  };

  const costs = entries.map((e) => {
    const q = quote(pricesOf(e.ref, app.state.price, app.state.product), app.settings.shop, app.now);
    const g = e.g ?? (e.item.packG ?? e.item.unitG ?? 0) * e.qty;
    return q && g ? q.perG * g : undefined;
  });
  const unpriced = costs.filter((c) => c === undefined).length;
  const total = costs.reduce<number>((s, c) => s + (c ?? 0), 0);
  const forgotten = bought.some((e) => e.rows.some(([, r]) => r.bought && app.now - Date.parse(r.bought) > HALF_DAY));
  const finish = () => setCheckout(bought.map((e) => ({ ref: e.ref, count: e.qty, g: e.g, mine: e.rows.length === 1 ? e.rows[0][1].mine : undefined })));
  const current = entries.find((e) => e.ref === open);

  return (
    <main className="page flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Nákup</h1>
          {entries.length ? (
            <p className="text-sm text-muted">
              {unpriced === entries.length ? "Ceny zatím nemáme" : `~ ${czk(total)}${unpriced ? ` + ${unpriced} bez ceny` : ""}`}
            </p>
          ) : null}
        </div>
        <Button onClick={() => setAdding(true)}><Plus size={20} /> Přidat</Button>
      </header>

      {forgotten ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
          <p className="flex-1 text-sm">V košíku máš věci z dřívějška. Dát koupené domů?</p>
          <Button onClick={finish}>Dát domů</Button>
        </div>
      ) : null}

      {DEPTS.map((dept) => {
        const inDept = todo.filter((e) => e.item.dept === dept);
        return inDept.length ? (
          <section key={dept}>
            <h2 className="mb-2 font-semibold">{dept}</h2>
            <Grid entries={inDept} onToggle={toggle} onOpen={setOpen} />
          </section>
        ) : null;
      })}

      {entries.length ? null : (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <ShoppingBasket size={56} className="text-muted" strokeWidth={1.2} />
          <p className="max-w-72 text-muted">Seznam je prázdný. Přidej, co dochází, a v obchodě to najdeš podle obrázku.</p>
        </div>
      )}

      {bought.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">V košíku</h2>
          <div className="opacity-50"><Grid entries={bought} onToggle={toggle} onOpen={setOpen} /></div>
          <Button onClick={finish}>Hotovo s nákupem</Button>
        </section>
      ) : null}

      {adding ? <AddSheet onClose={() => setAdding(false)} /> : null}
      {current ? <EntrySheet entry={current} onClose={() => setOpen(undefined)} /> : null}
      {checkout ? <Checkout bought={checkout} onClose={() => setCheckout(undefined)} onSaved={() => setCheckout(undefined)} /> : null}
    </main>
  );
}

function Grid({ entries, onToggle, onOpen }: { entries: Entry[]; onToggle: (e: Entry) => void; onOpen: (r: Ref) => void }) {
  const app = useApp();
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {entries.map((e) => {
        const home = app.mine.filter((p) => p.item.ref === e.ref).reduce((s, p) => s + p.left, 0);
        return (
          <li key={e.ref} className="relative">
            <button
              type="button" aria-pressed={e.bought} onClick={() => onToggle(e)}
              className="flex h-full min-h-36 w-full flex-col items-center gap-1.5 rounded-2xl bg-card p-2 pt-3 text-center"
            >
              <Picture item={e.item} className="size-18 bg-background text-4xl" />
              <span className="line-clamp-2 text-sm font-medium leading-tight">{e.item.name}</span>
              <span className="text-xs text-muted">{[amountText(e), home ? `doma ${amountOf(e.item, home)}` : "", e.rows.find(([, r]) => r.note)?.[1].note].filter(Boolean).join(" · ")}</span>
              {app.shared ? (
                <span className="flex gap-1">
                  {e.rows.map(([key, r]) => (
                    <span key={key} role="img" aria-label={app.nick(r.by)} className="size-2.5 rounded-full" style={{ background: app.state.members.find((m) => m.id === r.by)?.color }} />
                  ))}
                </span>
              ) : null}
            </button>
            {e.item.product && !app.settings.hideQuality ? <span className="absolute left-3 top-3"><QualityDot quality={quality(e.item)} /></span> : null}
            <button type="button" aria-label={`Upravit ${e.item.name}`} onClick={() => onOpen(e.ref)} className="absolute right-0 top-0 grid size-11 place-items-center text-muted">
              <MoreVertical size={18} />
            </button>
          </li>
        );
      })}
    </ul>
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
  const pinned = app.house.pinned.includes(entry.ref);
  const save = () => {
    commit([change("shop", key, { ...row, qty, g, note: note.trim() || undefined, mine })]);
    onClose();
  };
  return (
    <Sheet
      title={entry.item.name} onClose={onClose}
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
      <Stepper label={entry.rows.length > 1 ? "Kolik chci já" : "Počet"} value={qty} onChange={setQty} />
      {entry.ref.startsWith("t:") ? null : <NumberField label="Nebo množství" unit={entry.item.flags.has("d") ? "ml" : "g"} value={g} onChange={setG} />}
      <Field label="Poznámka"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Třeba jen v akci" /></Field>
      {app.shared ? <Choice label="Čí to bude" options={[["shared", "Společné"], ["mine", "Moje"]]} value={mine ? "mine" : "shared"} onChange={(v) => setMine(v === "mine")} /> : null}
      {entry.ref.startsWith("t:") ? null : (
        <div className="flex gap-3">
          <Button look="soft" className="flex-1" onClick={() => setDetail(true)}>Ceny a hodnocení</Button>
          <Button
            look="soft" aria-pressed={pinned}
            onClick={() => void saveHouse(app, { pinned: pinned ? app.house.pinned.filter((r) => r !== entry.ref) : [...app.house.pinned, entry.ref] })}
          >
            <Pin size={18} /> {pinned ? "Odepnout" : "Připnout"}
          </Button>
        </div>
      )}
      {detail ? <ItemDetail itemRef={entry.ref} onClose={() => setDetail(false)} /> : null}
    </Sheet>
  );
}

const OFTEN_DAYS = 60;

function oftenBought(app: AppData): Ref[] {
  const since = new Date(app.now - OFTEN_DAYS * 86_400_000).toISOString();
  const counts = new Map<Ref, number>();
  for (const s of Object.values(app.state.stock)) {
    if (s.at < since || (s.product && app.state.product[s.product]?.dish)) continue;
    const ref = s.product ? productRef(s.product) : foodRef(s.food ?? "");
    counts.set(ref, (counts.get(ref) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).map(([ref]) => ref);
  return [...new Set([...app.house.pinned, ...top])].slice(0, 20);
}

function AddSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const words = normalize(query);
  const known = words
    ? Object.entries(app.state.product).filter(([, p]) => !p.dish && normalize(`${p.name} ${p.brand ?? ""}`).includes(words)).map(([k]) => productRef(k))
    : [];
  const refs = [...known, ...searchFoods(query).map((f) => foodRef(f.id))];
  const often = query ? [] : oftenBought(app);
  const add = (ref: Ref) => commit([addToList(app, ref)]);
  return (
    <Sheet title="Přidat na seznam" onClose={onClose} footer={<Button className="flex-1" onClick={onClose}>Hotovo</Button>}>
      <SearchBox value={query} onChange={setQuery} placeholder="Co dochází?" />
      {often.length ? <section><h3 className="mb-2 font-semibold">Často kupuju</h3><AddGrid refs={often} onAdd={add} /></section> : null}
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
      <AddGrid refs={refs} onAdd={add} />
    </Sheet>
  );
}

function AddGrid({ refs, onAdd }: { refs: Ref[]; onAdd: (r: Ref) => void }) {
  const app = useApp();
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {refs.map((ref) => {
        const item = app.item(ref);
        const row = app.state.shop[`${ref}|${app.uid}`];
        const count = row && !row.bought ? row.qty : 0;
        return item ? (
          <li key={ref}>
            <button
              type="button" onClick={() => onAdd(ref)}
              className={`relative flex h-full w-full flex-col items-center gap-2 rounded-2xl border-2 bg-card p-2 text-center text-sm ${count ? "border-accent" : "border-transparent"}`}
            >
              <Picture item={item} />
              {item.name}
              {count ? <span className="absolute right-2 top-2 grid min-w-6 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold leading-6 text-accent-foreground">{count}×</span> : null}
            </button>
          </li>
        ) : null;
      })}
    </ul>
  );
}
