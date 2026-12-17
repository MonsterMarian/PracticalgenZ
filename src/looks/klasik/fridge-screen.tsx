"use client";

import { useState } from "react";
import { ArrowUpDown, ChefHat, ClipboardCheck, LayoutGrid, Package, Refrigerator, ScanLine, Snowflake, Undo2, type LucideIcon } from "lucide-react";
import { addToList, afterTaking, eatChange, newsChange, saveHouse, useApp } from "@/components/app-context";
import { WhenField } from "@/looks/klasik/add-flow";
import { Score, Tile } from "@/looks/klasik/food";
import { amountOf, EatPreview, ItemDetail, ItemHeader, SearchBox } from "@/looks/klasik/item-parts";
import type { Wish } from "@/looks/klasik/recipes-screen";
import { AmountPicker, Avatar, Button, Choice, Empty, Fab, Field, Group, IconButton, NumberField, PageHead, Pills, Section, Segments, Sheet } from "@/looks/klasik/ui";
import { addDays, daysBetween, formatDay, today } from "@/lib/days";
import { thud, useGlide } from "@/lib/feel";
import { normalize } from "@/lib/foods";
import { daysLeft, defaultExpiry, freshness, fridgeValue, take, tilesOf, wasted, type Pack, type Tile as Stored } from "@/lib/fridge";
import { change, newKey, PLACES, type Move, type Place } from "@/lib/model";
import { scale } from "@/lib/nutrition";
import { czk } from "@/lib/prices";
import { quality } from "@/lib/quality";
import { commit } from "@/lib/store";
import { notify } from "@/lib/toast";

const SORTS = [["expires", "Co dřív končí"], ["name", "Podle názvu"], ["added", "Nejnovější"], ["quality", "Podle kvality"]] as const;
const PLACE_LIST = Object.entries(PLACES) as [Place, string][];
const PLACE_ICONS: Record<Place, LucideIcon> = { lednice: Refrigerator, mrazak: Snowflake, spiz: Package };

const tileId = (t: Stored) => `${t.ref}|${t.packs[0].stock.owner ?? ""}|${t.packs[0].stock.place}`;
const things = (n: number) => `${n} ${n === 1 ? "věc" : n > 1 && n < 5 ? "věci" : "věcí"}`;

export function FridgeScreen({ onScan, onCook }: { onScan: () => void; onCook: (wish: Wish) => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<Place | "all">("all");
  const [owner, setOwner] = useState<"all" | "mine" | "shared">("all");
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("expires");
  const [sorting, setSorting] = useState(false);
  const [open, setOpen] = useState<string>();
  const [check, setCheck] = useState(false);
  const glide = useGlide<HTMLDivElement>();

  const tiles = tilesOf(app.packs);
  const score = (t: Stored) => quality(t.item)?.score ?? -1;
  const shown = tiles
    .filter((t) => place === "all" || t.packs[0].stock.place === place)
    .filter((t) => owner === "all" || (owner === "mine" ? t.packs[0].stock.owner === app.uid : !t.packs[0].stock.owner))
    .filter((t) => normalize(`${t.item.name} ${t.item.brand ?? ""} ${t.item.food?.name ?? ""}`).includes(normalize(query)))
    .sort((a, b) =>
      sort === "name" ? a.item.name.localeCompare(b.item.name, "cs")
        : sort === "added" ? b.packs[0].stock.at.localeCompare(a.packs[0].stock.at)
          : sort === "quality" ? score(b) - score(a)
            : (a.expires ?? "9999").localeCompare(b.expires ?? "9999"));
  const soon = (t: Stored) => Boolean(freshness(t.expires, app.now));
  const groups: [string, Stored[]][] = sort !== "expires" || query ? [["", shown]] : [
    ["Spotřebuj brzy", shown.filter(soon)],
    ...PLACE_LIST.map(([id, name]): [string, Stored[]] => [name, shown.filter((t) => !soon(t) && t.packs[0].stock.place === id)]),
  ];
  const current = tiles.find((t) => tileId(t) === open);
  const ending = tiles.filter(soon).length;
  const value = fridgeValue(app.packs);
  const waste = wasted(app.state.stock, app.state.move, app.now);
  const checkDue = app.packs.length > 0 && (!app.house.checked || daysBetween(app.house.checked, today(app.now)) >= 7)
    && app.packs.some((p) => daysBetween(today(Date.parse(p.stock.at)), today(app.now)) >= 7);
  const changed = sort !== "expires" || owner !== "all";

  return (
    <main className="page flex flex-col gap-4">
      <PageHead title="Lednice" hint={tiles.length ? `${things(tiles.length)} doma${ending ? `, ${ending} spotřebuj do tří dnů` : ", nic nespěchá"}` : undefined}>
        {tiles.length ? <IconButton label="Zkontrolovat, jestli to sedí" className="text-muted" onClick={() => setCheck(true)}><ClipboardCheck size={21} /></IconButton> : null}
      </PageHead>

      {tiles.length ? (
        <>
          <div className="flex gap-2">
            <SearchBox value={query} onChange={setQuery} placeholder="Hledat doma" />
            <IconButton label="Řadit" className={`size-12 border ${changed ? "border-accent text-accent" : "border-edge"}`} onClick={() => setSorting(true)}><ArrowUpDown size={19} /></IconButton>
          </div>
          <Pills label="Místo" options={[["all", "Vše", LayoutGrid], ...PLACE_LIST.map(([id, name]) => [id, name, PLACE_ICONS[id]] as const)]} value={place} onChange={setPlace} />
          {checkDue && !query ? (
            <div className="flex items-center gap-3 rounded-2xl bg-accent-soft p-4">
              <p className="flex-1 leading-snug"><span className="font-semibold">Sedí to ještě?</span><span className="block text-[0.9375rem]">Projít lednici zabere minutu.</span></p>
              <Button small onClick={() => setCheck(true)}>Projít</Button>
            </div>
          ) : null}

          <div ref={glide} className="relative flex flex-col gap-5 pt-1">
            {groups.map(([name, list]) => list.length ? (
              <Group key={name} title={name} note={name ? list.length : undefined}>
                {list.map((t) => <Row key={tileId(t)} tile={t} onClick={() => setOpen(tileId(t))} />)}
              </Group>
            ) : null)}
            {shown.length ? null : <p className="py-10 text-center text-muted">{query ? `Nic jako „${query}“ doma není.` : "Tady nic není."}</p>}
          </div>

          {(value.value || waste.value) && !query ? (
            <dl className="grid grid-cols-2 gap-3 [&>:only-child]:col-span-2">
              <Worth name="Jídlo doma" {...value} />
              {waste.value ? <Worth name="Vyhozeno za 30 dní" {...waste} /> : null}
            </dl>
          ) : null}
        </>
      ) : (
        <Empty icon={Refrigerator} title="Zatím prázdno" action={<Button onClick={onScan}><ScanLine size={20} /> Naskenovat první věc</Button>}>
          Pohlídám, kolik čeho zbývá, kdy to končí a co z toho uvaříš.
        </Empty>
      )}
      {tiles.length ? <Fab icon={ScanLine} onClick={onScan}>Skenovat</Fab> : null}

      {sorting ? (
        <Sheet title="Řadit a vybrat" onClose={() => setSorting(false)}>
          <Choice label="Řadit" options={SORTS} value={sort} onChange={setSort} />
          {app.shared ? <div><p className="mb-2 font-medium">Čí věci</p><Choice label="Čí věci" options={[["all", "Všechno"], ["shared", "Společné"], ["mine", "Moje"]]} value={owner} onChange={setOwner} /></div> : null}
        </Sheet>
      ) : null}
      {current ? <TakeSheet key={open} tile={current} onClose={() => setOpen(undefined)} onCook={onCook} /> : null}
      {check ? <CheckSheet onClose={() => setCheck(false)} /> : null}
    </main>
  );
}

function Worth({ name, value, unpriced }: { name: string; value: number; unpriced: number }) {
  return (
    <div className="card p-4">
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{czk(Math.round(value))}{unpriced ? <span className="block text-sm font-normal tracking-normal text-muted">bez ceny {unpriced} ks</span> : null}</dd>
    </div>
  );
}

function Row({ tile, onClick }: { tile: Stored; onClick: () => void }) {
  const app = useApp();
  const { item, packs, left, expires } = tile;
  const fresh = freshness(expires, app.now);
  const { owner } = packs[0].stock;
  const q = app.settings.hideQuality ? undefined : quality(item);
  return (
    <button type="button" data-glide={tileId(tile)} onClick={onClick} className="row flex w-full items-center gap-3 px-3 py-2.5 text-left">
      <Tile item={item} share={left / packs.reduce((s, p) => s + p.stock.g, 0)} tone={fresh?.tone} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug">{item.name}</span>
        <span className="flex flex-wrap items-center gap-x-2.5 text-sm text-muted">
          {packs.length > 1 ? `${packs.length}×, ` : ""}{amountOf(item, left)}{owner && app.shared ? `, ${owner === app.uid ? "moje" : app.nick(owner)}` : ""}
          {q ? <Score quality={q} /> : null}
        </span>
      </span>
      {expires ? <Expiry expires={expires} /> : null}
    </button>
  );
}

const EXPIRY = { danger: "rounded-full bg-danger-soft px-2.5 py-1 font-medium text-danger", warn: "rounded-full bg-warn-soft px-2.5 py-1 font-medium text-warn" };

function Expiry({ expires }: { expires: string }) {
  const { now } = useApp();
  const fresh = freshness(expires, now);
  return <span className={`shrink-0 whitespace-nowrap text-sm ${fresh ? EXPIRY[fresh.tone] : "px-1 text-muted"}`}>{daysLeft(expires, now)}</span>;
}

type Use = "eat" | "use" | "waste";
const DONE: Record<Use, [string, string]> = { eat: ["snědeno", "Zapsat snědené"], use: ["použito", "Ubrat z lednice"], waste: ["vyhozeno", "Vyhodit"] };

/** Sklenice: celý litr najednou skoro nikdo nevypije. */
const GLASS = 250;

export function TakeSheet({ tile, onClose, onCook }: { tile: Stored; onClose: () => void; onCook?: (wish: Wish) => void }) {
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
      title={item.name} onClose={onClose}
      footer={<Button className="flex-1" look={use === "waste" ? "danger" : "primary"} disabled={!amount} onClick={save}>{foreign ? `Patří to: ${foreign}. Přesto ubrat` : DONE[use][1]}</Button>}
    >
      <ItemHeader
        item={item} portion={amount || undefined} onDetail={() => setDetail(true)}
        note={<>Zbývá {amountOf(item, tile.left)}{tile.packs[0].opened ? ", otevřené" : ""}{tile.expires ? <span className="block text-[0.9375rem] text-muted">Spotřebuj do: {formatDay(tile.expires, app.now)}</span> : null}</>}
      />
      <Segments label="Co se s tím stalo" options={[["eat", "Snědeno"], ["use", "Použito"], ["waste", "Vyhozeno"]]} value={use} onChange={setUse} />
      <AmountPicker item={item} whole={left} value={g} onChange={setG} strict />
      {use === "eat" && amount ? <EatPreview n={scale(item.n, amount)} /> : null}
      {use === "eat" || tile.packs.length > 1 ? (
        <Group>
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
        </Group>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        {onCook && item.food ? <Button look="soft" className="col-span-2" onClick={() => onCook({ food: item.food })}><ChefHat size={19} /> Co z toho uvařit</Button> : null}
        <Button look="soft" onClick={() => setEdit(true)}>Upravit</Button>
        {item.product?.dish ? null : <Button look="soft" onClick={() => notify(`${item.name} je na seznamu.`, commit([addToList(app, item.ref)]))}>Na seznam</Button>}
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
    <Sheet title="Upravit" hint={item.name} onClose={onClose} footer={<Button className="flex-1" onClick={save}>Uložit změny</Button>}>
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
      <div className="flex gap-3">
        <NumberField label="Zbývá" unit={item.flags.has("d") ? "ml" : "g"} value={left} onChange={setLeft} />
        <Field label="Spotřebovat do"><input type="date" className="field" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
      </div>
      {moves.length ? (
        <Group>
          <Section title="Historie">
            <ul>
              {moves.map(([id, m]) => (
                <li key={id} className="flex items-center justify-between gap-2 text-[0.9375rem]">
                  <span>{formatDay(today(Date.parse(m.at)), app.now)}, {app.nick(m.by)}: {m.type === "fix" ? "oprava" : "ubráno"} {amountOf(item, Math.abs(m.g))}</span>
                  <IconButton label="Vrátit tenhle pohyb" className="-mr-2 text-muted" onClick={() => notify("Pohyb je vrácený.", commit([change("move", id, null)]))}><Undo2 size={18} /></IconButton>
                </li>
              ))}
            </ul>
          </Section>
        </Group>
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
    return <Sheet title="Hotovo, sedí to" hint="Lednice v appce teď odpovídá té doma." onClose={onClose}><Button onClick={onClose}>Zpátky do lednice</Button></Sheet>;
  }
  return (
    <Sheet title="Sedí to ještě?" hint={`${i + 1} z ${queue.length}`} onClose={onClose}>
      <span role="progressbar" aria-valuenow={i} aria-valuemax={queue.length} aria-label="Postup kontroly" className="block h-1.5 overflow-hidden rounded-full bg-rail"><span className="block h-full rounded-full bg-accent transition-[width] duration-300 ease-snap" style={{ width: `${(i / queue.length) * 100}%` }} /></span>
      {pack ? (
        <>
          <div key={pack.key} className="flex animate-[klasik-appear_0.25s] flex-col items-center gap-1 text-center">
            <Tile item={pack.item} share={pack.left / pack.stock.g} tone={freshness(pack.expires, app.now)?.tone} className="size-36 rounded-3xl" />
            <p className="mt-3 text-xl font-semibold">{pack.item.name}</p>
            <p className="text-muted">Mělo by zbývat {amountOf(pack.item, pack.left)}.</p>
          </div>
          {partial ? (
            <>
              <AmountPicker item={pack.item} whole={pack.stock.g} value={g} onChange={setG} />
              <Button disabled={g === undefined} onClick={() => fix(g ?? 0)}>Tolik zbývá</Button>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Button onClick={next}>Sedí</Button>
              <div className="flex gap-2">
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

export function NewsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const list = Object.entries(app.state.news).sort(([, a], [, b]) => b.at.localeCompare(a.at)).slice(0, 50);
  return (
    <Sheet title="Novinky v domácnosti" onClose={onClose}>
      {list.length ? (
        <ul className="flex flex-col gap-4">
          {list.map(([id, n]) => (
            <li key={id} className="flex gap-3">
              <Avatar name={app.nick(n.by)} color={app.state.members.find((m) => m.id === n.by)?.color} className="size-9 text-base" />
              <div><p className="leading-snug">{n.text}</p><p className="text-sm text-muted">{app.nick(n.by)}, {formatDay(today(Date.parse(n.at)), app.now)}</p></div>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted">Nikdo zatím nic nepřidal ani neubral.</p>}
    </Sheet>
  );
}
