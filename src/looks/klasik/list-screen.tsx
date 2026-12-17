"use client";

import { useState } from "react";
import { MoreVertical, Plus, ShoppingCart } from "lucide-react";
import { entriesOf, oftenBought, type Entry } from "@/components/app-actions";
import { addToList, saveHouse, useApp } from "@/components/app-context";
import { Checkout, type Bought } from "@/looks/klasik/add-flow";
import { Tile } from "@/looks/klasik/food";
import { amountOf, FoodGrid, ItemDetail, ItemHeader, PictureGrid, SearchBox } from "@/looks/klasik/item-parts";
import { Button, Choice, Empty, Fab, Field, Group, IconButton, NumberField, PageHead, Sheet, Stepper, Switch } from "@/looks/klasik/ui";
import { tick, useGlide } from "@/lib/feel";
import { change, DEPTS, type Ref } from "@/lib/model";
import { czk } from "@/lib/prices";
import { commit } from "@/lib/store";
import { notify } from "@/lib/toast";

const HALF_DAY = 12 * 3_600_000;

const things = (n: number) => `${n} ${n === 1 ? "věc" : n < 5 ? "věci" : "věcí"}`;
const sum = (list: Entry[]) => list.reduce((s, e) => s + (e.cost ?? 0), 0);

export function ListScreen() {
  const app = useApp();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Ref>();
  const [checkout, setCheckout] = useState<Bought[]>();
  const glide = useGlide<HTMLDivElement>();

  const entries = entriesOf(app);
  const todo = entries.filter((e) => !e.bought);
  const bought = entries.filter((e) => e.bought);
  const toggle = (e: Entry) => {
    const at = e.bought ? undefined : new Date().toISOString();
    tick();
    commit(e.rows.map(([key, row]) => change("shop", key, { ...row, bought: at })));
  };
  const forgotten = bought.some((e) => e.rows.some(([, r]) => r.bought && app.now - Date.parse(r.bought) > HALF_DAY));
  const finish = () => setCheckout(bought.map((e) => ({ ref: e.ref, count: e.qty, g: e.g, mine: e.rows.length === 1 ? e.rows[0][1].mine : undefined })));
  const current = entries.find((e) => e.ref === open);
  const row = (e: Entry) => <Line key={e.ref} entry={e} onToggle={() => toggle(e)} onOpen={() => setOpen(e.ref)} />;

  return (
    <main className="page flex flex-col gap-4">
      <PageHead
        title="Nákup"
        hint={todo.length ? `Zbývá ${things(todo.length)}${sum(todo) ? `, vyjde asi na ${czk(Math.round(sum(todo)))}` : ""}` : bought.length ? "Máš všechno, co bylo na seznamu" : undefined}
      />
      {entries.length ? (
        <div ref={glide} className="relative flex flex-col gap-5">
          {DEPTS.map((dept) => {
            const inDept = todo.filter((e) => e.item.dept === dept);
            return inDept.length ? <Group key={dept} title={dept}>{inDept.map(row)}</Group> : null;
          })}
          {bought.length ? <Group title="V košíku" note={bought.length}>{bought.map(row)}</Group> : null}
        </div>
      ) : (
        <Empty icon={ShoppingCart} title="Nic na seznamu" action={<Button onClick={() => setAdding(true)}><Plus size={20} /> Přidat první věc</Button>}>
          Napiš si, co dochází. V obchodě to odškrtáš a po zaplacení uložím rovnou domů.
        </Empty>
      )}

      {entries.length ? <Fab icon={Plus} onClick={() => setAdding(true)}>Přidat</Fab> : null}
      {bought.length ? (
        <div className="dock border-t bg-popover">
          <div className="mx-auto flex h-17 max-w-[42rem] items-center gap-3 px-4">
            <p className="flex-1 leading-tight"><span className="block text-sm text-muted">V košíku {things(bought.length)}</span><span className="text-xl font-bold tracking-tight tabular-nums">{sum(bought) ? czk(Math.round(sum(bought))) : "bez ceny"}</span></p>
            <Button onClick={finish}>{forgotten ? "Už je to doma" : "Zaplaceno"}</Button>
          </div>
        </div>
      ) : null}

      {adding ? <AddSheet onClose={() => setAdding(false)} /> : null}
      {current ? <EntrySheet entry={current} onClose={() => setOpen(undefined)} /> : null}
      {checkout ? <Checkout bought={checkout} onClose={() => setCheckout(undefined)} onSaved={() => setCheckout(undefined)} /> : null}
    </main>
  );
}

function Line({ entry: e, onToggle, onOpen }: { entry: Entry; onToggle: () => void; onOpen: () => void }) {
  const app = useApp();
  const home = app.mine.filter((p) => p.item.ref === e.ref).reduce((s, p) => s + p.left, 0);
  const notes = [e.sale ? "v akci" : "", e.g ? amountOf(e.item, e.g) : e.qty > 1 ? `${e.qty}×` : "", home ? `doma ${amountOf(e.item, home)}` : "", e.rows.find(([, r]) => r.note)?.[1].note].filter(Boolean);
  return (
    <div data-glide={e.ref} className="flex items-center bg-card">
      <button type="button" aria-pressed={e.bought} onClick={onToggle} className="row flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left">
        <span aria-hidden className="tick" />
        <Tile item={e.item} faded={e.bought} className="size-11" />
        <span className="min-w-0 flex-1">
          <span className={`block font-medium leading-snug ${e.bought ? "text-muted line-through" : ""}`}>{e.item.name}</span>
          {notes.length || app.shared ? (
            <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
              {notes.join(", ")}
              {app.shared ? <span className="flex gap-1">{e.rows.map(([key, r]) => <span key={key} role="img" aria-label={app.nick(r.by)} className="size-2.5 rounded-full bg-edge" style={{ background: app.state.members.find((m) => m.id === r.by)?.color }} />)}</span> : null}
            </span>
          ) : null}
        </span>
        {e.cost ? <span className={`whitespace-nowrap text-sm tabular-nums ${e.sale ? "font-medium text-warn" : "text-muted"}`}>{czk(Math.round(e.cost))}</span> : null}
      </button>
      <IconButton label={`Upravit ${e.item.name}`} onClick={onOpen} className="mr-1 text-muted"><MoreVertical size={20} /></IconButton>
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
      <ItemHeader item={entry.item} price={entry.cost} onDetail={text ? undefined : () => setDetail(true)} />
      <Stepper label={entry.rows.length > 1 ? "Kolik chci já" : "Počet"} value={qty} onChange={setQty} />
      {text ? null : <NumberField label="Nebo množství" unit={entry.item.flags.has("d") ? "ml" : "g"} value={g} onChange={setG} />}
      <Field label="Poznámka"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Třeba jen v akci" /></Field>
      {app.shared ? <Choice label="Čí to bude" options={[["shared", "Společné"], ["mine", "Moje"]]} value={mine ? "mine" : "shared"} onChange={(v) => setMine(v === "mine")} /> : null}
      {text ? null : (
        <div className="card">
          <Switch
            label="Nabízet mezi častými" hint="Bude hned nahoře, když přidáváš na seznam." checked={pinned}
            onChange={(on) => void saveHouse(app, { pinned: on ? [...app.house.pinned, entry.ref] : app.house.pinned.filter((r) => r !== entry.ref) })}
          />
        </div>
      )}
      {detail ? <ItemDetail itemRef={entry.ref} onClose={() => setDetail(false)} /> : null}
    </Sheet>
  );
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
    <Sheet title="Co dochází?" hint="Ťukni, kolikrát to chceš." onClose={onClose} footer={<Button className="flex-1" onClick={onClose}>Hotovo</Button>}>
      <SearchBox value={query} onChange={setQuery} placeholder="Třeba mléko nebo prací gel" />
      {query.trim() ? (
        <Button
          look="soft"
          onClick={() => {
            add(`t:${query.trim()}`);
            setQuery("");
          }}
        >
          <Plus size={19} /> Přidat „{query.trim()}“ jako text
        </Button>
      ) : null}
      {often.length ? <section><h3 className="mb-2.5 font-semibold">Často kupuješ</h3><PictureGrid items={often} onPick={add} badge={badge} /></section> : null}
      <FoodGrid query={query} onPick={add} badge={badge} />
    </Sheet>
  );
}
