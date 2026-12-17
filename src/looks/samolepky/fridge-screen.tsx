"use client";

import { useState } from "react";
import { Bell, Search } from "lucide-react";
import { addToList, afterTaking, eatChange, newsChange, saveHouse, useApp } from "@/components/app-context";
import { WhenField } from "@/looks/samolepky/add-flow";
import { amountOf, EatPreview, ItemDetail, ItemTitle, SearchBox } from "@/looks/samolepky/item-parts";
import { Pile } from "@/looks/samolepky/pile";
import type { Wish } from "@/looks/samolepky/recipes-screen";
import { Cutout, extentOf, Lettering, Picture, Price, Score } from "@/looks/samolepky/sticker";
import { AmountPicker, Avatar, Bite, Button, Choice, Field, IconButton, NumberField, Section, Segments, Sheet } from "@/looks/samolepky/ui";
import { notify } from "@/lib/toast";
import { getUser } from "@/lib/account";
import { addDays, daysBetween, formatDay, today } from "@/lib/days";
import { lift, thud, useGlide } from "@/lib/feel";
import { normalize } from "@/lib/foods";
import { daysLeft, defaultExpiry, fridgeValue, take, tilesOf, urgency, wasted, type Pack, type Tile } from "@/lib/fridge";
import { change, newKey, PLACES, type Move, type Place } from "@/lib/model";
import { scale } from "@/lib/nutrition";
import { floor } from "@/lib/pile";
import { quality } from "@/lib/quality";
import { commit } from "@/lib/store";

const PLACE_LIST = Object.entries(PLACES) as [Place, string][];
const WAITS: Record<Place, string> = { lednice: "v lednici počká", mrazak: "v mrazáku", spiz: "ve spíži" };

const tileId = (t: Tile) => `${t.ref}|${t.packs[0].stock.owner ?? ""}|${t.packs[0].stock.place}`;
const shareOf = (t: Tile) => t.left / t.packs.reduce((s, p) => s + p.stock.g, 0);

interface Shelf {
  name: string;
  tiles: Tile[];
  /** Čím méně to spěchá, tím víc se toho vejde vedle sebe. */
  columns: 2 | 3 | 4;
}

/** Seřazené podle toho, co dřív končí. Velikost na obrazovce je totéž pořadí ještě jednou. */
export function FridgeScreen({ onScan, onProfile, onCook }: { onScan: () => void; onProfile: () => void; onCook: (wish: Wish) => void }) {
  const app = useApp();
  const [open, setOpen] = useState<string>();
  const [sheet, setSheet] = useState<"find" | "check" | "news">();
  const glide = useGlide<HTMLDivElement>();
  const close = () => setSheet(undefined);

  const tiles = tilesOf(app.packs);
  const rush = (t: Tile) => urgency(t.expires, app.now);
  const first = tiles[0] && rush(tiles[0]) < 3 ? tiles[0] : undefined;
  const rest = first ? tiles.slice(1) : tiles;
  const shelves: Shelf[] = [
    { name: first && rush(first) === 0 ? "taky dnes" : "dnes", tiles: rest.filter((t) => rush(t) === 0), columns: 2 },
    { name: "zítra", tiles: rest.filter((t) => rush(t) === 1), columns: 2 },
    { name: "do tří dnů", tiles: rest.filter((t) => rush(t) === 2), columns: 2 },
    { name: "do týdne", tiles: rest.filter((t) => rush(t) === 3), columns: 3 },
    ...PLACE_LIST.map(([id]): Shelf => ({ name: WAITS[id], tiles: rest.filter((t) => rush(t) === 4 && t.packs[0].stock.place === id), columns: 4 })),
  ];
  const current = tiles.find((t) => tileId(t) === open);
  const value = fridgeValue(app.packs);
  const waste = wasted(app.state.stock, app.state.move, app.now);
  const checkDue = app.packs.length > 0 && (!app.house.checked || daysBetween(app.house.checked, today(app.now)) >= 7)
    && app.packs.some((p) => daysBetween(today(Date.parse(p.stock.at)), today(app.now)) >= 7);
  const me = app.state.members.find((m) => m.id === app.uid);

  return (
    <main className="page flex flex-col">
      <header className="flex min-h-12 items-center gap-2">
        <h1 className="wide flex-1 title">{first ? (rush(first) ? "Sněz jako první" : "Sněz dnes") : "Doma"}</h1>
        {app.shared || Object.keys(app.state.news).length ? <IconButton label="Novinky v domácnosti" onClick={() => setSheet("news")}><Bell size={22} strokeWidth={2.75} /></IconButton> : null}
        {app.packs.length ? <IconButton label="Hledat doma" onClick={() => setSheet("find")}><Search size={22} strokeWidth={3} /></IconButton> : null}
        <button type="button" onClick={onProfile} aria-label="Profil a nastavení" className="press"><Avatar name={me?.nick || getUser()?.email || "?"} color={me?.color} /></button>
      </header>

      {app.packs.length ? (
        <>
          {first ? <Hero key={tileId(first)} tile={first} onClick={() => setOpen(tileId(first))} /> : <div className="pt-8"><Lettering text="Nic nespěchá" tall={0.34} /></div>}
          <div ref={glide} className="relative mt-10 flex flex-col gap-11">
            {shelves.map(({ name, tiles: list, columns }) => list.length ? (
              <section key={name}>
                <h2 className={`wide ${{ 2: "text-4xl", 3: "text-[1.75rem]", 4: "text-[1.375rem]" }[columns]}`}>{name}</h2>
                <ul className={`mt-5 grid ${list.length === 1 && columns === 2 ? "" : { 2: "grid-cols-2 gap-x-5", 3: "grid-cols-3 gap-x-4", 4: "grid-cols-4 gap-x-3" }[columns]}`}>
                  {list.map((t) => (
                    <li key={tileId(t)} data-glide={tileId(t)} className="row-span-2 grid grid-rows-subgrid">
                      <TileButton tile={t} columns={list.length === 1 && columns === 2 ? 1 : columns} onClick={() => setOpen(tileId(t))} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null)}
          </div>

          {checkDue ? (
            <div className="night -mx-5 mt-12 flex items-center gap-4 px-5 py-6">
              <p className="flex-1"><span className="wide block title">Sedí to ještě?</span><span className="mt-1.5 block leading-snug">Projít to zabere minutu.</span></p>
              <Button onClick={() => setSheet("check")}>Projít</Button>
            </div>
          ) : null}

          {value.value || waste.value ? (
            <dl className="mt-12 flex flex-wrap gap-x-8 gap-y-6">
              <Worth name="Jídlo doma" {...value} />
              {waste.value ? <Worth name="Vyhozeno za 30 dní" {...waste} /> : null}
            </dl>
          ) : null}
        </>
      ) : <Nothing onScan={onScan} />}

      {current ? <TakeSheet tile={current} onClose={() => setOpen(undefined)} onCook={onCook} /> : null}
      {sheet === "find" ? <FindSheet onClose={close} onCheck={() => setSheet("check")} onCook={onCook} /> : null}
      {sheet === "check" ? <CheckSheet onClose={close} /> : null}
      {sheet === "news" ? <NewsSheet onClose={close} /> : null}
    </main>
  );
}

/** Jediná věc, na které teď záleží. Kresba se roztáhne podle svého skutečného tvaru a opře se o své jméno. */
function Hero({ tile, onClick }: { tile: Tile; onClick: () => void }) {
  const app = useApp();
  const { item, expires = "" } = tile;
  const [, cy, w, h] = extentOf(item);
  const size = Math.min(84 / w, 66 / h);
  const gone = expires < today(app.now);
  return (
    <button type="button" onClick={(e) => lift(e.currentTarget, onClick)} className="press block w-full text-left [container-type:inline-size]">
      <span
        className="pop relative z-1 mx-auto block"
        style={{ width: `${size}cqw`, height: `${size}cqw`, marginTop: `${4 - (cy - h / 2) * size}cqw`, marginBottom: `${-(1 - cy - h / 2) * size - 6}cqw`, marginLeft: `${50 - size / 2}cqw` }}
      >
        <Picture item={item} left={shareOf(tile)} className="size-full" />
      </span>
      <Lettering text={item.name} tall={0.4} most={2} />
      <span className="mt-3.5 flex items-center justify-between gap-3 text-lg font-bold">
        {amountNote(app, tile)}
        {gone ? <span className="flag" data-tone="danger">prošlé</span> : <span>končí {daysLeft(expires, app.now)}</span>}
      </span>
    </button>
  );
}

function amountNote(app: ReturnType<typeof useApp>, { item, left, packs }: Tile): string {
  const { owner } = packs[0].stock;
  return `${packs.length > 1 ? `${packs.length}×, ` : ""}${amountOf(item, left)}${owner && app.shared ? `, ${owner === app.uid ? "moje" : app.nick(owner)}` : ""}`;
}

const NAME = { 1: "display text-[min(2.5rem,11vw)]", 2: "display text-[min(1.75rem,8vw)]", 3: "display text-[min(1.25rem,5.6vw)]", 4: "text-[min(0.9375rem,3.9vw)] font-bold leading-tight" };

/** Kresby v řadě stojí na společné lince, jména začínají ve stejné výšce. Osamocená věc má jméno vedle sebe. */
function TileButton({ tile, columns, onClick }: { tile: Tile; columns: 1 | 2 | 3 | 4; onClick: () => void }) {
  const app = useApp();
  const gone = tile.expires !== undefined && tile.expires < today(app.now);
  const note = `${columns === 3 && tile.expires ? `${daysLeft(tile.expires, app.now)}, ` : ""}${amountNote(app, tile)}`;
  return (
    <button type="button" onClick={(e) => lift(e.currentTarget, onClick)} className={`press relative text-left ${columns === 1 ? "row-span-2 grid grid-cols-2 items-center gap-5" : "row-span-2 grid grid-rows-subgrid"}`}>
      <span className="relative self-end">
        <Cutout item={tile.item} left={shareOf(tile)} />
        {gone ? <span className="flag absolute left-0 top-0 text-[0.9375rem] font-bold" data-tone="danger">prošlé</span> : null}
      </span>
      <span className={`block ${columns === 1 ? "" : columns === 4 ? "pb-5 pt-2" : "pb-7 pt-3"}`}>
        <span className={`block ${NAME[columns]}`}>{tile.item.name}</span>
        <span className={`block leading-tight text-muted ${columns === 4 ? "mt-0.5 text-[0.875rem]" : "mt-1"}`}>{note}</span>
      </span>
    </button>
  );
}

function Worth({ name, value, unpriced }: { name: string; value: number; unpriced: number }) {
  return (
    <div>
      <dt className="font-semibold">{name}</dt>
      <dd className="mt-1"><Price value={value} className="text-[3.25rem] font-black" />{unpriced ? <span className="mt-1.5 block text-muted">bez ceny {unpriced} ks</span> : null}</dd>
    </div>
  );
}

const GHOSTS = ["mleko", "vejce", "chleb", "banan", "eidam", "rajce", "jogurt"];

/** Doma nic není, zbyly jen obrysy. */
function Nothing({ onScan }: { onScan: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="pt-6"><Lettering text="Doma nic není" tall={0.34} /></div>
      <p className="mt-5 text-lg leading-snug">Naskenuj první věc. Pohlídám, kolik jí zbývá, kdy končí a co z ní uvaříš.</p>
      <div className="relative -mx-5 min-h-56 flex-1">
        <Pile things={GHOSTS.map((icon) => ({ id: icon, item: { name: icon, icon }, area: 0.065, label: icon, blank: true }))} vessel={floor} className="absolute inset-0" />
      </div>
      <Button className="mt-5" onClick={onScan}>Naskenovat první věc</Button>
    </div>
  );
}

// --- hledání ----------------------------------------------------------------------------------

const SORTS = [["expires", "Co končí"], ["name", "Název"], ["added", "Nejnovější"], ["quality", "Kvalita"]] as const;

function FindSheet({ onClose, onCheck, onCook }: { onClose: () => void; onCheck: () => void; onCook: (wish: Wish) => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<Place | "all">("all");
  const [owner, setOwner] = useState<"all" | "mine" | "shared">("all");
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("expires");
  const [open, setOpen] = useState<string>();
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
  return (
    <Sheet title="Co je doma" onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} placeholder="Třeba máslo" />
      <Segments label="Místo" options={[["all", "Vše"], ...PLACE_LIST]} value={place} onChange={setPlace} />
      {app.shared ? <Segments label="Čí" options={[["all", "Všech"], ["shared", "Společné"], ["mine", "Moje"]]} value={owner} onChange={setOwner} /> : null}
      <div><p className="mb-2 font-semibold">Seřadit</p><Choice label="Seřadit" options={SORTS.filter(([v]) => v !== "quality" || !app.settings.hideQuality)} value={sort} onChange={setSort} /></div>
      <ul className="-my-1 divide-y">
        {shown.map((t) => {
          const q = sort === "quality" ? quality(t.item) : undefined;
          return (
            <li key={tileId(t)}>
              <button type="button" onClick={(e) => lift(e.currentTarget, () => setOpen(tileId(t)))} className="press flex w-full items-center gap-4 py-2.5 text-left">
                <Picture item={t.item} left={shareOf(t)} className="size-16" />
                <span className="min-w-0 flex-1 leading-tight"><span className="block text-lg font-bold">{t.item.name}</span><span className="text-muted">{amountNote(app, t)}</span></span>
                {q ? <Score quality={q} className="text-lg" /> : t.expires ? <span className="display text-xl">{daysLeft(t.expires, app.now)}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length ? null : <p className="py-4 text-center">{query ? `Nic jako „${query}“ doma není.` : "Tady nic není."}</p>}
      <Button look="soft" onClick={onCheck}>Projít všechno a zkontrolovat</Button>
      {current ? (
        <TakeSheet
          tile={current} onClose={() => setOpen(undefined)}
          onCook={(wish) => {
            onClose();
            onCook(wish);
          }}
        />
      ) : null}
    </Sheet>
  );
}

// --- ubrat, upravit, zkontrolovat ----------------------------------------------------------------

type Use = "eat" | "use" | "waste";
const DONE: Record<Use, [string, string]> = { eat: ["snědeno", "Zapsat snědené"], use: ["použito", "Ubrat ze zásob"], waste: ["vyhozeno", "Vyhodit"] };

/** Sklenice: celý litr najednou skoro nikdo nevypije. */
const GLASS = 250;

export function TakeSheet({ tile, onClose, onCook }: { tile: Tile; onClose: () => void; onCook?: (wish: Wish) => void }) {
  const app = useApp();
  const { item } = tile;
  const [use, setUse] = useState<Use>("eat");
  const [only, setOnly] = useState<string>();
  const [g, setG] = useState<number | undefined>(Math.min(tile.left, item.unitG ?? (item.flags.has("d") ? GLASS : tile.left)));
  const [at, setAt] = useState<string>();
  const [sheet, setSheet] = useState<"edit" | "detail">();
  const packs = only ? tile.packs.filter((p) => p.key === only) : tile.packs;
  const left = packs.reduce((s, p) => s + p.left, 0);
  const owner = tile.packs[0].stock.owner;
  const foreign = owner && owner !== app.uid ? app.nick(owner) : undefined;
  const amount = Math.min(g ?? 0, left);
  const { food } = item;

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
      title={item.name} onClose={onClose} sticker={<Bite item={item} whole={left} value={g} onChange={setG} />}
      footer={<Button className="flex-1" disabled={!amount} onClick={save}>{foreign ? `Patří to: ${foreign}. Přesto ubrat` : DONE[use][1]}</Button>}
    >
      <ItemTitle
        item={item} portion={amount || undefined} onDetail={() => setSheet("detail")}
        note={`Zbývá ${amountOf(item, tile.left)}${tile.expires ? `, spotřebuj do: ${formatDay(tile.expires, app.now)}` : ""}${tile.packs[0].opened ? " (otevřené)" : ""}`}
      />
      <Segments label="Co se s tím stalo" options={[["eat", "Snědeno"], ["use", "Použito"], ["waste", "Vyhozeno"]]} value={use} onChange={setUse} />
      <AmountPicker item={item} whole={left} value={g} onChange={setG} strict />
      {use === "eat" && amount ? <EatPreview n={scale(item.n, amount)} /> : null}
      {use === "eat" || tile.packs.length > 1 ? (
        <div className="border-b-2">
          <Section title={tile.packs.length > 1 ? "Kdy a ze kterého balení" : "Kdy"} note={`${at ? formatDay(today(Date.parse(at)), app.now) : "Teď"}${tile.packs.length > 1 ? ", to, které dřív končí" : ""}`}>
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
        </div>
      ) : null}
      <div className="flex gap-2 *:flex-1 *:px-2 *:text-base">
        {onCook && food ? (
          <Button
            look="soft"
            onClick={() => {
              onClose();
              onCook({ food });
            }}
          >
            Uvařit z toho
          </Button>
        ) : null}
        {item.product?.dish ? null : <Button look="soft" onClick={() => notify(`${item.name} je na seznamu.`, commit([addToList(app, item.ref)]))}>Koupit další</Button>}
        <Button look="soft" onClick={() => setSheet("edit")}>Upravit</Button>
      </div>
      {sheet === "edit" ? <EditStock pack={packs[0]} onClose={() => setSheet(undefined)} /> : null}
      {sheet === "detail" ? <ItemDetail itemRef={item.ref} onClose={() => setSheet(undefined)} /> : null}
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
          <ul className="divide-y">
            {moves.map(([id, m]) => (
              <li key={id} className="flex items-center justify-between gap-2">
                <span>{formatDay(today(Date.parse(m.at)), app.now)}, {app.nick(m.by)}: {m.type === "fix" ? "oprava" : "ubráno"} {amountOf(item, Math.abs(m.g))}</span>
                <button type="button" onClick={() => notify("Pohyb je vrácený.", commit([change("move", id, null)]))} className="min-h-12 font-bold underline decoration-2 underline-offset-4">Vrátit</button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </Sheet>
  );
}

/** Jedna věc po druhé. Když zbývá jinak, stačí z ní na obrázku ukousnout. Bez rozhodnutí člověka se nic nemaže. */
function CheckSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [queue] = useState(() => app.mine.map((p) => p.key));
  const [i, setI] = useState(0);
  const [gone, setGone] = useState<number>();
  const pack = app.mine.find((p) => p.key === queue[i]);
  const next = () => {
    setGone(undefined);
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
    return <Sheet title="Hotovo, sedí to" onClose={onClose}><p className="text-lg">Zásoby v appce teď odpovídají těm doma.</p><Button onClick={onClose}>Zpátky domů</Button></Sheet>;
  }
  const left = pack && gone !== undefined ? pack.stock.g - gone : undefined;
  return (
    <Sheet title={`${i + 1}. z ${queue.length}`} onClose={onClose}>
      {pack ? (
        <>
          <div key={pack.key} className="pop -mb-2 -mt-6 flex justify-center">
            <Bite item={pack.item} whole={pack.stock.g} value={gone ?? Math.max(0, pack.stock.g - pack.left)} onChange={setGone} />
          </div>
          <div><Lettering text={pack.item.name} tall={0.22} most={2} /><p className="mt-3 text-lg">{left === undefined ? `Mělo by zbývat ${amountOf(pack.item, pack.left)}. Když je to jinak, posuň to na obrázku.` : `Zbývá ${amountOf(pack.item, left)}.`}</p></div>
          <div className="flex gap-2">
            <Button look="danger" className="flex-1" onClick={() => fix(0)}>Je pryč</Button>
            <Button className="flex-[1.5]" onClick={left === undefined ? next : () => fix(left)}>{left === undefined ? "Sedí" : "Tolik zbývá"}</Button>
          </div>
        </>
      ) : <><p>Tohle mezitím někdo spotřeboval.</p><Button onClick={next}>Další</Button></>}
    </Sheet>
  );
}

function NewsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const list = Object.entries(app.state.news).sort(([, a], [, b]) => b.at.localeCompare(a.at)).slice(0, 50);
  return (
    <Sheet title="Novinky" onClose={onClose}>
      {list.length ? (
        <ul className="flex flex-col gap-5">
          {list.map(([id, n]) => (
            <li key={id} className="flex gap-3.5">
              <Avatar name={app.nick(n.by)} color={app.state.members.find((m) => m.id === n.by)?.color} className="mt-px size-10 text-xl" />
              <div><p className="font-semibold leading-snug">{n.text}</p><p className="text-muted">{app.nick(n.by)}, {formatDay(today(Date.parse(n.at)), app.now)}</p></div>
            </li>
          ))}
        </ul>
      ) : <p>Nikdo zatím nic nepřidal ani neubral.</p>}
    </Sheet>
  );
}
