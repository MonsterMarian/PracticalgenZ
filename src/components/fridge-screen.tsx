"use client";

import { useState } from "react";
import { Bell, ClipboardCheck, Refrigerator } from "lucide-react";
import { addToList, afterTaking, eatChange, newsChange, saveHouse, useApp } from "@/components/app-context";
import { WhenField } from "@/components/add-flow";
import { amountOf, EatPreview, ItemDetail, ItemHeader, SearchBox } from "@/components/item-parts";
import { AmountPicker, Button, Choice, Field, notify, NumberField, Picture, QualityDot, Section, Sheet } from "@/components/ui";
import { addDays, daysBetween, formatDay, today } from "@/lib/days";
import { normalize } from "@/lib/foods";
import { defaultExpiry, freshness, fridgeValue, take, tilesOf, wasted, type Pack, type Tile } from "@/lib/fridge";
import { change, newKey, PLACES, type Move, type Place } from "@/lib/model";
import { scale } from "@/lib/nutrition";
import { czk } from "@/lib/prices";
import { quality } from "@/lib/quality";
import { commit } from "@/lib/store";

const SORTS = [["expires", "Co končí"], ["name", "Název"], ["added", "Nejnovější"], ["quality", "Kvalita"]] as const;

const worth = (x: { value: number; unpriced: number }) => `${czk(x.value)}${x.unpriced ? ` + ${x.unpriced} bez ceny` : ""}`;

export function FridgeScreen({ onScan }: { onScan: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<Place | "all">("all");
  const [owner, setOwner] = useState<"all" | "mine" | "shared">("all");
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("expires");
  const [open, setOpen] = useState<string>();
  const [check, setCheck] = useState(false);
  const [news, setNews] = useState(false);

  const tileId = (t: Tile) => `${t.ref}|${t.packs[0].stock.owner ?? ""}|${t.packs[0].stock.place}`;
  const tiles = tilesOf(app.packs);
  const score = (t: Tile) => quality(t.item)?.score ?? -1;
  const shown = tiles
    .filter((t) => place === "all" || t.packs[0].stock.place === place)
    .filter((t) => owner === "all" || (owner === "mine" ? t.packs[0].stock.owner === app.uid : !t.packs[0].stock.owner))
    .filter((t) => normalize(`${t.item.name} ${t.item.brand ?? ""} ${t.item.food?.name ?? ""}`).includes(normalize(query)))
    .sort((a, b) =>
      sort === "name" ? a.item.name.localeCompare(b.item.name, "cs")
        : sort === "added" ? b.packs[0].stock.at.localeCompare(a.packs[0].stock.at)
          : sort === "quality" ? score(b) - score(a)
            : (a.expires ?? "9999").localeCompare(b.expires ?? "9999"));
  const current = tiles.find((t) => tileId(t) === open);
  const value = fridgeValue(app.packs);
  const waste = wasted(app.state.stock, app.state.move, app.now);
  const checkDue = app.packs.length > 0 && (!app.house.checked || daysBetween(app.house.checked, today(app.now)) >= 7)
    && app.packs.some((p) => daysBetween(today(Date.parse(p.stock.at)), today(app.now)) >= 7);

  return (
    <main className="page flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Lednice</h1>
        <span className="flex">
          {app.shared || Object.keys(app.state.news).length ? <IconButton label="Novinky v domácnosti" onClick={() => setNews(true)}><Bell size={22} /></IconButton> : null}
          {app.packs.length ? <IconButton label="Zkontrolovat lednici" onClick={() => setCheck(true)}><ClipboardCheck size={22} /></IconButton> : null}
        </span>
      </header>

      {app.packs.length ? (
        <>
          {checkDue ? (
            <button type="button" onClick={() => setCheck(true)} className="rounded-2xl border p-4 text-left text-sm">
              <strong className="block">Sedí to ještě se skutečností?</strong>
              Projdi lednici, zabere to minutu. Recepty pak budou počítat jen s tím, co opravdu máš.
            </button>
          ) : null}
          <SearchBox value={query} onChange={setQuery} placeholder="Hledat doma" />
          <Choice label="Místo" options={[["all", "Vše"], ...(Object.entries(PLACES) as [Place, string][])]} value={place} onChange={setPlace} />
          <div className="flex gap-3">
            {app.shared ? (
              <Field label="Čí">
                <select className="field" value={owner} onChange={(e) => setOwner(e.target.value as typeof owner)}>
                  <option value="all">Všechno</option><option value="shared">Společné</option><option value="mine">Moje</option>
                </select>
              </Field>
            ) : null}
            <Field label="Řadit">
              <select className="field" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                {SORTS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </select>
            </Field>
          </div>
          {shown.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {shown.map((t) => <li key={tileId(t)}><FridgeTile tile={t} onClick={() => setOpen(tileId(t))} /></li>)}
            </ul>
          ) : (
            <p className="py-6 text-center text-muted">Tomuhle filtru nic neodpovídá.</p>
          )}
          <p className="text-sm text-muted">
            {value.value ? `Doma je jídlo za ${worth(value)}.` : ""}{waste.value ? ` Za 30 dní vyhozeno ${worth(waste)}.` : ""}
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <Refrigerator size={56} className="text-muted" strokeWidth={1.2} />
          <p className="max-w-72 text-muted">Zatím tu nic není. Naskenuj první věc a appka ti pohlídá, kolik jí zbývá a kdy končí.</p>
          <Button onClick={onScan}>Naskenovat</Button>
        </div>
      )}
      {current ? <TakeSheet tile={current} onClose={() => setOpen(undefined)} /> : null}
      {check ? <CheckSheet onClose={() => setCheck(false)} /> : null}
      {news ? <NewsSheet onClose={() => setNews(false)} /> : null}
    </main>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-11 place-items-center rounded-full text-muted">{children}</button>;
}

const FRESH_TONES = { danger: "bg-danger text-background", warn: "bg-warn text-background" };

function FridgeTile({ tile, onClick }: { tile: Tile; onClick: () => void }) {
  const app = useApp();
  const { item, packs } = tile;
  const fresh = freshness(tile.expires, app.now);
  const original = packs.reduce((s, p) => s + p.stock.g, 0);
  const owner = packs[0].stock.owner;
  return (
    <button type="button" onClick={onClick} className="relative flex h-full w-full flex-col gap-2 rounded-2xl bg-card p-3 text-left">
      <Picture item={item} className="h-24 w-full bg-background text-5xl" />
      {fresh ? <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-bold ${FRESH_TONES[fresh.tone]}`}>{fresh.label}</span> : null}
      {app.settings.hideQuality ? null : <span className="absolute right-3 top-3"><QualityDot quality={quality(item)} /></span>}
      <span className="line-clamp-2 text-sm font-semibold leading-tight">{packs.length > 1 ? `${packs.length}× ` : ""}{item.name}</span>
      <span className="mt-auto text-sm text-muted">{amountOf(item, tile.left)}{owner && app.shared ? ` · ${owner === app.uid ? "moje" : app.nick(owner)}` : ""}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-border">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (tile.left / original) * 100)}%` }} />
      </span>
    </button>
  );
}

type Use = "eat" | "use" | "waste";

export function TakeSheet({ tile, onClose }: { tile: Tile; onClose: () => void }) {
  const app = useApp();
  const { item } = tile;
  const [use, setUse] = useState<Use>("eat");
  const [only, setOnly] = useState<string>();
  const [g, setG] = useState<number | undefined>(item.unitG && item.unitG < tile.left ? item.unitG : tile.left);
  const [at, setAt] = useState<string>();
  const [edit, setEdit] = useState(false);
  const [detail, setDetail] = useState(false);
  const packs = only ? tile.packs.filter((p) => p.key === only) : tile.packs;
  const left = packs.reduce((s, p) => s + p.left, 0);
  const owner = tile.packs[0].stock.owner;
  const foreign = owner && owner !== app.uid ? app.nick(owner) : undefined;
  const amount = Math.min(g ?? 0, left);

  const save = () => {
    const now = new Date().toISOString();
    const undo = commit([
      ...take(packs, amount, use === "waste" ? "waste" : "take", app.uid, now),
      ...(use === "eat" ? [eatChange(item, amount, at ?? now)] : []),
      ...(foreign ? newsChange(app, `${item.name} (patří: ${foreign}), ubráno ${amountOf(item, amount)}.`) : []),
    ]);
    const text = `${item.name}: ${use === "eat" ? "snědeno" : use === "waste" ? "vyhozeno" : "spotřebováno"} ${amountOf(item, amount)}.`;
    afterTaking(app, item, text, undo, tile.left - amount, tile.packs.reduce((s, p) => s + p.stock.g, 0));
    onClose();
  };

  return (
    <Sheet
      title={amountOf(item, tile.left)} onClose={onClose}
      footer={<Button className="flex-1" disabled={!amount} onClick={save}>{foreign ? `Patří to: ${foreign}. Přesto ubrat` : "Potvrdit"}</Button>}
    >
      <ItemHeader item={item} portion={amount || undefined} onDetail={() => setDetail(true)} />
      {tile.expires ? <p className="text-sm text-muted">Spotřebovat do: {formatDay(tile.expires, app.now)}{tile.packs[0].opened ? ", otevřené" : ""}</p> : null}
      <Choice label="Co se s tím stalo" options={[["eat", "Snědeno"], ["use", "Spotřebováno jinak"], ["waste", "Vyhozeno"]]} value={use} onChange={setUse} />
      {tile.packs.length > 1 ? (
        <Field label="Ze kterého balení">
          <select className="field" value={only ?? ""} onChange={(e) => setOnly(e.target.value || undefined)}>
            <option value="">To, které dřív končí</option>
            {tile.packs.map((p) => <option key={p.key} value={p.key}>{amountOf(item, p.left)}{p.expires ? `, do ${formatDay(p.expires, app.now)}` : ""}</option>)}
          </select>
        </Field>
      ) : null}
      <AmountPicker item={item} whole={left} value={g} onChange={setG} strict />
      {use === "eat" && amount ? <><WhenField value={at} onChange={setAt} /><EatPreview n={scale(item.n, amount)} /></> : null}
      <div className="flex gap-3">
        <Button look="soft" className="flex-1" onClick={() => setEdit(true)}>Upravit</Button>
        {item.product?.dish ? null : (
          <Button look="soft" className="flex-1" onClick={() => notify(`${item.name} je na seznamu.`, commit([addToList(app, item.ref)]))}>Na seznam</Button>
        )}
      </div>
      {edit ? <EditStock pack={packs[0]} onClose={() => setEdit(false)} /> : null}
      {detail ? <ItemDetail itemRef={item.ref} onClose={() => setDetail(false)} /> : null}
    </Sheet>
  );
}

function EditStock({ pack, onClose }: { pack: Pack; onClose: () => void }) {
  const app = useApp();
  const { stock, item, key } = pack;
  const [place, setPlace] = useState(stock.place);
  const [mine, setMine] = useState(Boolean(stock.owner));
  const [expires, setExpires] = useState(stock.expires ?? "");
  const [left, setLeft] = useState<number | undefined>(Math.round(pack.left));
  const moves = Object.entries(app.state.move).filter(([, m]) => m.stock === key).sort(([, a], [, b]) => b.at.localeCompare(a.at));
  const foreign = stock.owner !== null && stock.owner !== app.uid;
  const save = () => {
    const correction = (left ?? pack.left) - pack.left;
    const move: Move = { stock: key, type: "fix", g: correction, by: app.uid, at: new Date().toISOString() };
    notify("Upraveno.", commit([
      change("stock", key, { ...stock, place, owner: foreign ? stock.owner : mine ? app.uid : null, expires: expires || undefined }),
      ...(Math.abs(correction) >= 1 ? [change("move", newKey(), move)] : []),
    ]));
    onClose();
  };
  return (
    <Sheet title="Upravit" onClose={onClose} footer={<Button className="flex-1" onClick={save}>Uložit</Button>}>
      <Choice
        label="Kde to je" options={Object.entries(PLACES) as [Place, string][]} value={place}
        onChange={(p) => {
          // Rozmražené vydrží jako čerstvě otevřené, zmražené zase měsíce.
          if (p === "mrazak") setExpires(defaultExpiry(item, p) ?? "");
          else if (stock.place === "mrazak" && p !== place) setExpires(addDays(today(), item.open ?? 1));
          setPlace(p);
        }}
      />
      {app.shared && !foreign ? <Choice label="Čí to je" options={[["shared", "Společné"], ["mine", "Moje"]]} value={mine ? "mine" : "shared"} onChange={(v) => setMine(v === "mine")} /> : null}
      <NumberField label="Zbývá" unit={item.flags.has("d") ? "ml" : "g"} value={left} onChange={setLeft} />
      <Field label="Spotřebovat do"><input type="date" className="field" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
      {moves.length ? (
        <Section title="Historie">
          <ul className="text-sm">
            {moves.map(([id, m]) => (
              <li key={id} className="flex items-center justify-between gap-2 border-b last:border-0">
                <span>{formatDay(today(Date.parse(m.at)), app.now)} · {app.nick(m.by)}: {m.type === "fix" ? "oprava" : "ubráno"} {amountOf(item, Math.abs(m.g))}</span>
                <button type="button" onClick={() => notify("Pohyb je vrácený.", commit([change("move", id, null)]))} className="min-h-11 underline">Vrátit</button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </Sheet>
  );
}

/** Jedna věc po druhé. Bez rozhodnutí člověka se nic nemaže. */
function CheckSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [queue] = useState(() => app.mine.map((p) => p.key));
  const [i, setI] = useState(0);
  const [partial, setPartial] = useState(false);
  const pack = app.mine.find((p) => p.key === queue[i]);
  const [g, setG] = useState<number>();
  const next = () => {
    setPartial(false);
    setG(undefined);
    setI(i + 1);
    if (i + 1 >= queue.length) saveHouse(app, { checked: today() });
  };
  const fix = (left: number) => {
    if (pack) commit([change("move", newKey(), { stock: pack.key, type: "fix", g: left - pack.left, by: app.uid, at: new Date().toISOString() })]);
    next();
  };
  if (i >= queue.length) {
    return <Sheet title="Hotovo" onClose={onClose}><p>Lednice v appce teď odpovídá té doma.</p><Button onClick={onClose}>Zavřít</Button></Sheet>;
  }
  if (!pack) return <Sheet title="Kontrola" onClose={onClose}><p>Tohle mezitím někdo spotřeboval.</p><Button onClick={next}>Další</Button></Sheet>;
  return (
    <Sheet title={`Kontrola ${i + 1} z ${queue.length}`} onClose={onClose}>
      <div className="flex flex-col items-center gap-2 text-center">
        <Picture item={pack.item} className="size-32 bg-card text-7xl" />
        <p className="text-lg font-semibold">{pack.item.name}</p>
        <p className="text-muted">Mělo by zbývat {amountOf(pack.item, pack.left)}</p>
      </div>
      {partial ? (
        <>
          <AmountPicker item={pack.item} whole={pack.stock.g} value={g} onChange={setG} />
          <Button disabled={g === undefined} onClick={() => fix(g ?? 0)}>Tolik zbývá</Button>
        </>
      ) : (
        <>
          <Button onClick={next}>Sedí</Button>
          <Button look="soft" onClick={() => setPartial(true)}>Zbývá jinak…</Button>
          <Button look="danger" onClick={() => fix(0)}>Je pryč</Button>
        </>
      )}
    </Sheet>
  );
}

function NewsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const list = Object.entries(app.state.news).sort(([, a], [, b]) => b.at.localeCompare(a.at)).slice(0, 50);
  return (
    <Sheet title="Novinky v domácnosti" onClose={onClose}>
      {list.length ? (
        <ul className="flex flex-col gap-3">
          {list.map(([id, n]) => (
            <li key={id}><p>{n.text}</p><p className="text-sm text-muted">{app.nick(n.by)} · {formatDay(today(Date.parse(n.at)), app.now)}</p></li>
          ))}
        </ul>
      ) : <p className="text-muted">Zatím klid.</p>}
    </Sheet>
  );
}
