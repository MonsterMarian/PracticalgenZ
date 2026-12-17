"use client";

import { useState } from "react";
import { Bell, ClipboardCheck, Search } from "lucide-react";
import { addToList, afterTaking, eatChange, newsChange, saveHouse, useApp } from "@/components/app-context";
import { WhenField } from "@/looks/regal/add-flow";
import { amountOf, EatPreview, ItemDetail, ItemHeader, SearchBox } from "@/looks/regal/item-parts";
import { Barcode, Picture, Price, Sticker } from "@/looks/regal/shelf";
import { AmountPicker, Button, Choice, Field, IconButton, NumberField, Section, Segments, Sheet } from "@/looks/regal/ui";
import { notify } from "@/lib/toast";
import { addDays, daysBetween, formatDay, today } from "@/lib/days";
import { thud, useGlide } from "@/lib/feel";
import { normalize } from "@/lib/foods";
import { daysLeft, defaultExpiry, freshness, fridgeValue, take, tilesOf, wasted, type Pack, type Tile } from "@/lib/fridge";
import { change, newKey, PLACES, type Move, type Place } from "@/lib/model";
import { scale } from "@/lib/nutrition";
import { quality } from "@/lib/quality";
import { commit } from "@/lib/store";

const SORTS = [["expires", "Co končí"], ["name", "Název"], ["added", "Nejnovější"], ["quality", "Kvalita"]] as const;
const PLACE_LIST = Object.entries(PLACES) as [Place, string][];

const tileId = (t: Tile) => `${t.ref}|${t.packs[0].stock.owner ?? ""}|${t.packs[0].stock.place}`;

export function FridgeScreen({ onScan }: { onScan: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const [tools, setTools] = useState(false);
  const [place, setPlace] = useState<Place | "all">("all");
  const [owner, setOwner] = useState<"all" | "mine" | "shared">("all");
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("expires");
  const [open, setOpen] = useState<string>();
  const [check, setCheck] = useState(false);
  const [news, setNews] = useState(false);
  const glide = useGlide<HTMLDivElement>();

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
  const ending = (t: Tile) => Boolean(freshness(t.expires, app.now));
  const shelves: [string, Tile[]][] = sort !== "expires" || query ? [["", shown]] : [
    ["Sněz první", shown.filter(ending)],
    ...PLACE_LIST.map(([id, name]): [string, Tile[]] => [name, shown.filter((t) => !ending(t) && t.packs[0].stock.place === id)]),
  ];
  const current = tiles.find((t) => tileId(t) === open);
  const value = fridgeValue(app.packs);
  const waste = wasted(app.state.stock, app.state.move, app.now);
  const checkDue = app.packs.length > 0 && (!app.house.checked || daysBetween(app.house.checked, today(app.now)) >= 7)
    && app.packs.some((p) => daysBetween(today(Date.parse(p.stock.at)), today(app.now)) >= 7);

  return (
    <main className="page flex flex-col gap-5">
      <header className="flex items-center gap-2">
        <h1 className="display flex-1 text-5xl leading-none">Lednice</h1>
        {app.shared || Object.keys(app.state.news).length ? <IconButton label="Novinky v domácnosti" onClick={() => setNews(true)}><Bell size={21} strokeWidth={2.25} /></IconButton> : null}
        {app.packs.length ? (
          <>
            <IconButton label="Zkontrolovat lednici" onClick={() => setCheck(true)}><ClipboardCheck size={21} strokeWidth={2.25} /></IconButton>
            <IconButton
              label="Hledat a řadit" aria-expanded={tools} className={tools ? "bg-foreground text-background" : "bg-control"}
              onClick={() => {
                setTools(!tools);
                setQuery("");
              }}
            >
              <Search size={21} strokeWidth={2.5} />
            </IconButton>
          </>
        ) : null}
      </header>

      {app.packs.length ? (
        <>
          <Segments label="Místo" options={[["all", "Vše"], ...PLACE_LIST]} value={place} onChange={setPlace} />
          {tools ? (
            <div className="flex flex-col gap-3">
              <SearchBox value={query} onChange={setQuery} placeholder="Hledat doma" />
              <div className="flex gap-3">
                {app.shared ? (
                  <Field label="Čí">
                    <select className="field" value={owner} onChange={(e) => setOwner(e.target.value as typeof owner)}>
                      <option value="all">Všechno</option><option value="shared">Společné</option><option value="mine">Moje</option>
                    </select>
                  </Field>
                ) : null}
                <Field label="Řadit podle">
                  <select className="field" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                    {SORTS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          ) : null}
          {checkDue ? (
            <div className="card flex flex-col gap-3 p-5">
              <p className="display text-2xl leading-none">Sedí to ještě?</p>
              <p className="text-muted">Projdi lednici, zabere to minutu. Recepty pak počítají jen s tím, co opravdu máš.</p>
              <Button look="soft" onClick={() => setCheck(true)}>Projít lednici</Button>
            </div>
          ) : null}

          <div ref={glide} className="relative flex flex-col gap-7">
            {shelves.map(([name, list]) => list.length ? (
              <section key={name}>
                {name ? <h2 className="display text-3xl leading-none">{name}</h2> : null}
                <ul className="shelf">{list.map((t) => <li key={tileId(t)}><TileButton tile={t} onClick={() => setOpen(tileId(t))} /></li>)}<Rest count={list.length} /></ul>
              </section>
            ) : null)}
            {shown.length ? null : (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <p className="text-muted">{query ? `Nic jako „${query}“ doma není.` : "Tady nic není."}</p>
                <Button look="soft" onClick={onScan}>Něco přidat</Button>
              </div>
            )}
          </div>

          {value.value || waste.value ? (
            <dl className="flex gap-6 border-t pt-5">
              <Worth name="Jídlo doma" {...value} />
              {waste.value ? <Worth name="Vyhozeno za 30 dní" {...waste} /> : null}
            </dl>
          ) : null}
        </>
      ) : (
        <div className="flex flex-col gap-6 pt-6">
          <ul aria-hidden className="shelf">
            {["mleko", "vejce", "chleb"].map((icon) => (
              <li key={icon}>
                <span className="shelf-item">
                  <span className="shelf-wall"><Picture item={{ name: icon, icon }} className="size-23 opacity-25 grayscale" /></span>
                  <span className="tag min-h-16 opacity-60"><span className="h-3 w-4/5 rounded-sm bg-rail" /><span className="h-3 w-1/2 rounded-sm bg-rail" /></span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2">
            <h2 className="display text-4xl leading-none">Zatím prázdno</h2>
            <p className="text-muted">Naskenuj první věc. Pohlídám, kolik jí zbývá, kdy končí a co z ní uvaříš.</p>
          </div>
          <Button onClick={onScan}>Naskenovat první věc</Button>
        </div>
      )}
      {current ? <TakeSheet tile={current} onClose={() => setOpen(undefined)} /> : null}
      {check ? <CheckSheet onClose={() => setCheck(false)} /> : null}
      {news ? <NewsSheet onClose={() => setNews(false)} /> : null}
    </main>
  );
}

/** Dojede polici do konce řady, i když na ní nic nestojí. */
export function Rest({ count }: { count: number }) {
  return Array.from({ length: (3 - (count % 3)) % 3 }, (_, i) => <li key={i} aria-hidden />);
}

function Worth({ name, value, unpriced }: { name: string; value: number; unpriced: number }) {
  return (
    <div className="flex-1">
      <dt className="text-[0.9375rem] text-muted">{name}</dt>
      <dd className="mt-1.5"><Price value={value} className="text-5xl" />{unpriced ? <span className="mt-2 block text-sm text-muted">bez ceny {unpriced} ks</span> : null}</dd>
    </div>
  );
}

export function TileButton({ tile, onClick }: { tile: Tile; onClick: () => void }) {
  const app = useApp();
  const { item, packs } = tile;
  const fresh = freshness(tile.expires, app.now);
  const share = tile.left / packs.reduce((s, p) => s + p.stock.g, 0);
  const owner = packs[0].stock.owner;
  const q = app.settings.hideQuality ? undefined : quality(item);
  return (
    <button type="button" data-glide={tileId(tile)} onClick={onClick} className="shelf-item">
      <span className="shelf-wall">
        {packs.length > 1 ? <span className="absolute bottom-0 left-1/2 -translate-x-1/5 brightness-[0.82]"><Picture item={item} className="size-20 text-3xl" /></span> : null}
        <Picture item={item} className={packs.length > 1 ? "relative size-23 -translate-x-2 text-4xl" : "relative size-23 text-4xl"} />
        {q ? <span className="absolute right-1 top-2"><Sticker quality={q} className="text-base" /></span> : null}
      </span>
      <span className="tag" data-tone={fresh?.tone}>
        <span className="display line-clamp-2 min-h-[2em] text-lg leading-none">{packs.length > 1 ? `${packs.length}× ` : ""}{item.name}</span>
        <span className="mt-auto flex items-end justify-between gap-1">
          <span className="tag-note">{owner && app.shared ? `${owner === app.uid ? "moje" : app.nick(owner)}, ` : ""}{amountOf(item, tile.left)}</span>
          {tile.expires ? <span className={`display shrink-0 leading-[0.8] ${fresh ? "text-[1.625rem]" : "text-lg"}`}>{daysLeft(tile.expires, app.now)}</span> : null}
        </span>
        {share < 0.995 ? (
          <span className="block h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,currentColor_22%,transparent)]"><span className="block h-full bg-current" style={{ width: `${share * 100}%` }} /></span>
        ) : null}
      </span>
    </button>
  );
}

type Use = "eat" | "use" | "waste";
const DONE: Record<Use, [string, string]> = { eat: ["snědeno", "Zapsat snědené"], use: ["použito", "Ubrat z lednice"], waste: ["vyhozeno", "Vyhodit"] };

/** Sklenice: celý litr najednou skoro nikdo nevypije. */
const GLASS = 250;

export function TakeSheet({ tile, onClose }: { tile: Tile; onClose: () => void }) {
  const app = useApp();
  const { item } = tile;
  const [use, setUse] = useState<Use>("eat");
  const [only, setOnly] = useState<string>();
  const [g, setG] = useState<number | undefined>(Math.min(tile.left, item.unitG ?? (item.flags.has("d") ? GLASS : tile.left)));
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
    thud();
    afterTaking(app, item, `${item.name}: ${DONE[use][0]} ${amountOf(item, amount)}.`, undo, tile.left - amount, tile.packs.reduce((s, p) => s + p.stock.g, 0));
    onClose();
  };

  return (
    <Sheet
      title={item.name} bare onClose={onClose}
      footer={<Button className="flex-1" disabled={!amount} onClick={save}>{foreign ? `Patří to: ${foreign}. Přesto ubrat` : DONE[use][1]}</Button>}
    >
      <ItemHeader
        item={item} portion={amount || undefined} onDetail={() => setDetail(true)}
        note={`Zbývá ${amountOf(item, tile.left)}${tile.expires ? `, spotřebuj do: ${formatDay(tile.expires, app.now)}` : ""}${tile.packs[0].opened ? " (otevřené)" : ""}`}
      />
      <Segments label="Co se s tím stalo" options={[["eat", "Snědeno"], ["use", "Použito"], ["waste", "Vyhozeno"]]} value={use} onChange={setUse} />
      <AmountPicker item={item} whole={left} value={g} onChange={setG} strict />
      {use === "eat" && amount ? <EatPreview n={scale(item.n, amount)} /> : null}
      <div className="border-b">
        {use === "eat" || tile.packs.length > 1 ? (
          <Section title="Kdy a ze kterého balení" note={`${at ? formatDay(today(Date.parse(at)), app.now) : "Teď"}${tile.packs.length > 1 ? ", to, které dřív končí" : ""}`}>
            {use === "eat" ? <WhenField value={at} onChange={setAt} /> : null}
            {tile.packs.length > 1 ? (
              <Field label="Ze kterého balení">
                <select className="field" value={only ?? ""} onChange={(e) => setOnly(e.target.value || undefined)}>
                  <option value="">To, které dřív končí</option>
                  {tile.packs.map((p) => <option key={p.key} value={p.key}>{amountOf(item, p.left)}{p.expires ? `, do ${formatDay(p.expires, app.now)}` : ""}</option>)}
                </select>
              </Field>
            ) : null}
          </Section>
        ) : null}
      </div>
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
    <Sheet title="Upravit" onClose={onClose} footer={<Button className="flex-1" onClick={save}>Uložit změny</Button>}>
      <Segments
        label="Kde to je" options={PLACE_LIST} value={place}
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
          <ul className="text-[0.9375rem]">
            {moves.map(([id, m]) => (
              <li key={id} className="flex items-center justify-between gap-2">
                <span>{formatDay(today(Date.parse(m.at)), app.now)}, {app.nick(m.by)}: {m.type === "fix" ? "oprava" : "ubráno"} {amountOf(item, Math.abs(m.g))}</span>
                <button type="button" onClick={() => notify("Pohyb je vrácený.", commit([change("move", id, null)]))} className="min-h-11 font-semibold underline underline-offset-4">Vrátit</button>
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
    if (i + 1 < queue.length) return;
    thud();
    saveHouse(app, { checked: today() });
  };
  const fix = (left: number) => {
    if (pack) commit([change("move", newKey(), { stock: pack.key, type: "fix", g: left - pack.left, by: app.uid, at: new Date().toISOString() })]);
    next();
  };
  if (i >= queue.length) {
    return <Sheet title="Hotovo, sedí to" onClose={onClose}><p>Lednice v appce teď odpovídá té doma.</p><Button onClick={onClose}>Zpátky do lednice</Button></Sheet>;
  }
  return (
    <Sheet title={`Kontrola, ${i + 1} z ${queue.length}`} onClose={onClose}>
      <Barcode share={i / queue.length} label={`Hotovo ${i} z ${queue.length}`} className="h-8" />
      {pack ? (
        <>
          <div key={pack.key} className="flex flex-col items-center gap-1 text-center">
            <Picture item={pack.item} className="size-40 animate-[regal-drop-in_0.5s_var(--snap)] text-6xl" />
            <p className="display mt-3 text-4xl leading-none">{pack.item.name}</p>
            <p className="text-muted">Mělo by zbývat {amountOf(pack.item, pack.left)}.</p>
          </div>
          {partial ? (
            <>
              <AmountPicker item={pack.item} whole={pack.stock.g} value={g} onChange={setG} />
              <Button disabled={g === undefined} onClick={() => fix(g ?? 0)}>Tolik zbývá</Button>
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <Button onClick={next}>Sedí</Button>
              <div className="flex gap-3">
                <Button look="danger" className="flex-1" onClick={() => fix(0)}>Je pryč</Button>
                <Button look="soft" className="flex-1" onClick={() => setPartial(true)}>Zbývá jinak</Button>
              </div>
            </div>
          )}
        </>
      ) : <><p>Tohle mezitím někdo spotřeboval.</p><Button onClick={next}>Další</Button></>}
    </Sheet>
  );
}

function NewsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const list = Object.entries(app.state.news).sort(([, a], [, b]) => b.at.localeCompare(a.at)).slice(0, 50);
  return (
    <Sheet title="Novinky v domácnosti" onClose={onClose}>
      {list.length ? (
        <ul className="flex flex-col gap-4">
          {list.map(([id, n]) => (
            <li key={id} className="flex gap-3">
              <span aria-hidden className="mt-1 size-4 shrink-0 rounded-[0.3rem]" style={{ background: app.state.members.find((m) => m.id === n.by)?.color ?? "var(--rail)" }} />
              <div><p className="font-medium leading-snug">{n.text}</p><p className="text-sm text-muted">{app.nick(n.by)}, {formatDay(today(Date.parse(n.at)), app.now)}</p></div>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted">Nikdo zatím nic nepřidal ani neubral.</p>}
    </Sheet>
  );
}
