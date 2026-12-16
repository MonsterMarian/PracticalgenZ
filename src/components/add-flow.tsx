"use client";

import { useState } from "react";
import { eatChange, newsChange, priceChange, useApp, type AppData } from "@/components/app-context";
import { amountOf, bigSticker, EatPreview, ItemDetail, ItemPicker, ItemTitle, ShopSelect } from "@/components/item-parts";
import { Picture, Price } from "@/components/sticker";
import { AmountPicker, AmountRow, Bite, Button, Choice, Field, notify, NumberField, Section, Segments, Sheet, Stepper, Switch } from "@/components/ui";
import { formatDay, today } from "@/lib/days";
import { thud } from "@/lib/feel";
import { pricesOf, type Item } from "@/lib/foods";
import { defaultExpiry } from "@/lib/fridge";
import { change, newKey, PLACES, type Change, type Place, type Ref, type Shop } from "@/lib/model";
import { scale } from "@/lib/nutrition";
import { czk, portionOf, quote, suspicious } from "@/lib/prices";
import { commit } from "@/lib/store";

const PLACE_OPTIONS = Object.entries(PLACES) as [Place, string][];

/** `<input type="datetime-local">` chce místní čas bez pásma. */
function localInput(time: number): string {
  const d = new Date(time - new Date(time).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

export function WhenField({ value, onChange }: { value: string | undefined; onChange: (iso: string | undefined) => void }) {
  return (
    <Field label="Kdy">
      <input
        type="datetime-local" className="field" max={localInput(Date.now())} value={localInput(value ? Date.parse(value) : Date.now())}
        onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : undefined)}
      />
    </Field>
  );
}

export function stockChange(app: AppData, item: Item, g: number, place: Place, mine: boolean, paid?: number, expires?: string): Change {
  return change("stock", newKey(), {
    ...(item.product ? { product: item.ref.slice(2) } : { food: item.ref.slice(2) }),
    g, place, owner: mine ? app.uid : null, by: app.uid, at: new Date().toISOString(),
    expires: expires || undefined, paid,
  });
}

/** Cena balení předvyplněná z toho, co domácnost ví. */
function knownPrice(app: AppData, item: Item, g: number, shop: Shop | undefined): number | undefined {
  const q = quote(pricesOf(item.ref, app.state.price, app.state.product), shop, app.now);
  return q ? Math.round(q.perG * g * 10) / 10 : undefined;
}

/** Položky nákupního seznamu, které tímhle padly. Stačí stejná obecná potravina. */
function boughtChanges(app: AppData, items: Item[]): Change[] {
  return Object.entries(app.state.shop)
    .filter(([, s]) => items.some((i) => s.ref === i.ref || (i.food && s.ref === `f:${i.food.id}`)))
    .map(([key]) => change("shop", key, null));
}

type Action = "fridge" | "eat" | "part";

const SAVE: Record<Action, string> = { fridge: "Uložit domů", eat: "Zapsat snědené", part: "Uložit a zapsat" };

/** Karta po skenu nebo výběru: do lednice, sním teď, nebo část a zbytek do lednice. */
export function AddFlow({ itemRef, grams, start, onClose, onEatExisting }: {
  itemRef: Ref; grams?: number; start?: Action; onClose: () => void; onEatExisting?: () => void;
}) {
  const app = useApp();
  const item = app.item(itemRef);
  const lastAction = app.settings.lastAction?.[itemRef];
  const [action, setAction] = useState<Action>(start ?? lastAction ?? "fridge");
  const [count, setCount] = useState(1);
  const [pack, setPack] = useState(grams ?? item?.packG);
  const [eaten, setEaten] = useState<number | undefined>(item?.unitG ?? pack);
  const [at, setAt] = useState<string>();
  const [place, setPlace] = useState<Place>(item?.place ?? "lednice");
  const [mine, setMine] = useState(app.shared && app.house.own === "mine");
  const [expires, setExpires] = useState(item ? (defaultExpiry(item, place) ?? "") : "");
  const [shop, setShop] = useState(app.settings.shop);
  const [price, setPrice] = useState(() => (item && pack ? knownPrice(app, item, pack, app.settings.shop) : undefined));
  const [picker, setPicker] = useState(false);
  const [detail, setDetail] = useState(false);
  const [newPiece, setNewPiece] = useState(!app.mine.some((p) => p.item.ref === itemRef) || !onEatExisting);
  if (!item) return null;

  const loose = item.packG === undefined;
  const stores = action !== "eat";
  const eats = action !== "fridge";
  const bite = eats ? (action === "part" && pack ? Math.min(eaten ?? 0, pack) : eaten) : undefined;
  const usual = stores && price && pack ? suspicious({ czk: price, g: pack }, pricesOf(item.ref, app.state.price, app.state.product), app.now) : undefined;
  const ready = (!stores || Boolean(pack)) && (!eats || Boolean(bite));

  if (!newPiece) {
    return (
      <Sheet title={item.name} sticker={bigSticker(item)} onClose={onClose}>
        <ItemTitle item={item} note="Tohle už doma máš." />
        <p className="text-lg">Je to nový kus, nebo jíš z toho, co tam je?</p>
        <div className="flex flex-col gap-3">
          <Button onClick={() => setNewPiece(true)}>Nový kus</Button>
          <Button look="soft" onClick={onEatExisting}>Jím z toho, co tam je</Button>
        </div>
      </Sheet>
    );
  }

  const save = () => {
    const changes: Change[] = [];
    if (stores && pack) {
      const stock = Array.from({ length: count }, () => stockChange(app, item, pack, place, mine, price, expires));
      changes.push(...stock);
      if (price && shop) changes.push(priceChange(app, item.ref, shop, price, pack));
      if (action === "part" && bite) {
        changes.push(change("move", newKey(), { stock: stock[0].key, type: "take", g: -bite, by: app.uid, at: new Date().toISOString() }));
      }
      changes.push(...boughtChanges(app, [item]));
    }
    if (eats && bite) changes.push(eatChange(item, bite, at ?? new Date().toISOString()));
    changes.push(change("settings", "settings", {
      ...app.settings, shop: shop ?? app.settings.shop, lastAction: { ...app.settings.lastAction, [itemRef]: action },
    }));
    const undo = commit(changes);
    thud();
    notify(`${item.name}: ${action === "fridge" ? `uloženo, ${PLACES[place].toLowerCase()}` : action === "eat" ? "zapsáno jako snědené" : "část snědená, zbytek uložený"}.`, undo);
    onClose();
  };

  const summary = [
    PLACES[place], expires ? `do ${formatDay(expires, app.now)}` : undefined, price ? `${czk(price)}${shop ? `, ${shop}` : ""}` : "bez ceny",
  ].filter(Boolean).join(", ");

  // Z celku se dá ukousnout přímo na obrázku.
  const whole = action === "part" ? pack : action === "eat" ? item.packG : undefined;
  return (
    <Sheet
      title={item.name} onClose={onClose} sticker={whole ? <Bite item={item} whole={whole} value={eaten} onChange={setEaten} /> : bigSticker(item)}
      footer={<Button className="flex-1" disabled={!ready} onClick={save}>{usual ? `Ano, stálo to ${czk(price ?? 0)}. Uložit` : SAVE[action]}</Button>}
    >
      <ItemTitle item={item} portion={bite ?? item.packG} price={price} onDetail={() => setDetail(true)} />
      <Segments label="Co s tím" options={[["fridge", "Domů"], ["eat", "Sním teď"], ["part", "Část sním"]]} value={action} onChange={setAction} />

      {stores && loose ? (
        <div className="flex flex-col gap-2">
          {eats ? <p className="text-center text-lg font-bold">Kolik toho je celkem</p> : null}
          <AmountPicker item={item} value={pack} onChange={setPack} />
        </div>
      ) : null}
      {stores && !loose ? <Stepper label="Počet balení" value={count} onChange={setCount} /> : null}
      {eats ? (
        <div className="flex flex-col gap-2">
          {stores ? <p className="text-center text-lg font-bold">Kolik z toho sním</p> : null}
          <AmountPicker item={item} whole={whole} value={eaten} onChange={setEaten} strict={action === "part"} />
        </div>
      ) : null}
      {bite ? <EatPreview n={scale(item.n, bite)} /> : null}
      {usual ? <p role="alert" className="font-semibold text-warn">Opravdu {czk(price ?? 0)}? Obvykle {czk(usual)}.</p> : null}

      <div className="border-b-2">
        {stores ? (
          <Section title="Místo, spotřeba a cena" note={summary}>
            <Segments
              label="Kam" options={PLACE_OPTIONS} value={place}
              onChange={(p) => {
                setPlace(p);
                setExpires(defaultExpiry(item, p) ?? "");
              }}
            />
            {app.shared ? <Choice label="Čí to je" options={[["shared", "Společné"], ["mine", "Moje"]]} value={mine ? "mine" : "shared"} onChange={(v) => setMine(v === "mine")} /> : null}
            <Field label="Spotřebovat do" hint="Je to jen odhad, přepiš ho podle obalu.">
              <input type="date" className="field" value={expires} onChange={(e) => setExpires(e.target.value)} />
            </Field>
            <div className="flex gap-3">
              <NumberField label={loose ? "Cena celkem" : "Cena za balení"} unit="Kč" value={price} onChange={setPrice} />
              <ShopSelect value={shop} onChange={setShop} />
            </div>
          </Section>
        ) : null}
        {eats ? <Section title="Kdy" note={at ? formatDay(today(Date.parse(at)), app.now) : "Teď"}><WhenField value={at} onChange={setAt} /></Section> : null}
        {item.product && !item.product.dish ? (
          <Section title="Za co to počítám" note={item.food?.name ?? "Nevím, co to je"}>
            <p>Podle toho doplňuju živiny a poznám, do kterých receptů se to hodí.</p>
            <Button look="soft" onClick={() => setPicker(true)}>Vybrat něco jiného</Button>
          </Section>
        ) : null}
      </div>

      {picker ? (
        <ItemPicker
          title="Čemu je to podobné?" productsToo={false} onClose={() => setPicker(false)}
          onPick={(ref) => {
            if (item.product) commit([change("product", itemRef.slice(2), { ...item.product, food: ref.slice(2) })]);
            setPicker(false);
          }}
        />
      ) : null}
      {detail ? <ItemDetail itemRef={itemRef} onClose={() => setDetail(false)} /> : null}
    </Sheet>
  );
}

// --- shrnutí nákupu ---------------------------------------------------------------------------

export interface Bought {
  ref: Ref;
  count: number;
  g?: number;
  mine?: boolean;
}

interface Line extends Bought {
  /** Zboží od pultu může být v tašce dvakrát s jinou vahou. */
  id: string;
  /** Bez množství se řádek rozbalí sám. */
  open: boolean;
  place: Place;
  mine: boolean;
  price?: number;
}

/** Stejné pro vybalení tašky i pro „Hotovo s nákupem“. */
export function Checkout({ bought, onClose, onSaved }: { bought: Bought[]; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [shop, setShop] = useState(app.settings.shop);
  const [total, setTotal] = useState<number>();
  const lineOf = (b: Bought, inShop: Shop | undefined): Line => {
    const item = app.item(b.ref);
    const { g, count } = b.g || !item ? { g: b.g, count: 1 } : portionOf(item, b.count, pricesOf(b.ref, app.state.price, app.state.product));
    return {
      ...b, id: newKey(), open: !g && !b.ref.startsWith("t:"), g, count,
      place: item?.place ?? "spiz", mine: b.mine ?? (app.shared && app.house.own === "mine"),
      price: item && g ? knownPrice(app, item, g, inShop) : undefined,
    };
  };
  const [lines, setLines] = useState<Line[]>(() => bought.map((b) => lineOf(b, app.settings.shop)));
  const update = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const isText = (l: Line) => l.ref.startsWith("t:");
  const sum = lines.reduce((s, l) => s + (l.price ?? 0) * l.count, 0);
  const unpriced = lines.filter((l) => !isText(l) && l.price === undefined).length;
  const incomplete = lines.some((l) => !isText(l) && !l.g);
  const off = total !== undefined && Math.abs(total - sum) >= 1 ? total - sum : undefined;

  const save = () => {
    const items = lines.flatMap((l) => app.item(l.ref) ?? []);
    const changes = lines.flatMap((l): Change[] => {
      const item = app.item(l.ref);
      if (!item || isText(l) || !l.g) return [];
      const g = l.g;
      return [
        ...Array.from({ length: l.count }, () => stockChange(app, item, g, l.place, l.mine, l.price, defaultExpiry(item, l.place))),
        ...(l.price && shop ? [priceChange(app, l.ref, shop, l.price, g)] : []),
      ];
    });
    const undo = commit([
      ...changes, ...boughtChanges(app, items), ...newsChange(app, `Nákup je doma: ${items.slice(0, 3).map((i) => i.name).join(", ")}${items.length > 3 ? " a další" : ""}.`),
      change("settings", "settings", { ...app.settings, shop }),
    ]);
    thud();
    notify("Nákup je uložený.", undo);
    onSaved();
  };

  return (
    <Sheet
      title="Nákup domů" onClose={onClose}
      footer={<Button className="flex-1" disabled={incomplete || !lines.length} onClick={save}>{incomplete ? "Doplň chybějící množství" : "Uložit všechno domů"}</Button>}
    >
      <ul className="-my-1 divide-y">
        {lines.map((l, i) => {
          const item = app.item(l.ref);
          if (!item) return null;
          const usual = l.price && l.g ? suspicious({ czk: l.price, g: l.g }, pricesOf(l.ref, app.state.price, app.state.product), app.now) : undefined;
          return (
            <li key={l.id}>
              <details open={l.open} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-2">
                  <Picture item={item} className="-ml-1 size-17" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold leading-tight">{item.name}</span>
                    <span className={`block leading-snug ${usual || (!isText(l) && !l.g) ? "font-semibold text-warn" : "text-muted"}`}>
                      {isText(l) ? "Jen ze seznamu, domů se neuloží" : !l.g ? "Doplň množství" : usual ? `Obvykle ${czk(usual)}, sedí to?` : `${l.count > 1 ? `${l.count}× ` : ""}${amountOf(item, l.g)}, ${PLACES[l.place].toLowerCase()}`}
                    </span>
                  </span>
                  {isText(l) ? null : l.price ? <Price value={l.price * l.count} className="text-3xl" /> : <span className="font-bold underline decoration-2 underline-offset-4">Cena?</span>}
                </summary>
                <div className="flex flex-col gap-4 pb-5">
                  {isText(l) ? null : (
                    <>
                      <div className="flex gap-3">
                        <NumberField label="Množství" unit={item.flags.has("d") ? "ml" : "g"} value={l.g} onChange={(g) => update(i, { g })} />
                        <NumberField label={l.count > 1 ? "Cena za kus" : "Cena"} unit="Kč" value={l.price} onChange={(price) => update(i, { price })} />
                      </div>
                      <Segments label="Kam" options={PLACE_OPTIONS} value={l.place} onChange={(place) => update(i, { place })} />
                      {app.shared ? <Choice label="Čí to je" options={[["shared", "Společné"], ["mine", "Moje"]]} value={l.mine ? "mine" : "shared"} onChange={(v) => update(i, { mine: v === "mine" })} /> : null}
                    </>
                  )}
                  <Button look="danger" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Vynechat</Button>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <div className="flex items-end justify-between gap-3 border-t-3 border-ink pt-4">
        <span className="text-lg font-bold">Celkem{unpriced ? <span className="block text-base font-normal text-muted">bez ceny: {unpriced}</span> : null}</span>
        <Price value={sum} className="text-6xl font-black" />
      </div>
      <div className="flex gap-3">
        <ShopSelect
          value={shop}
          onChange={(s) => {
            setShop(s);
            setLines(lines.map((l) => ({ ...l, price: lineOf(l, s).price ?? l.price })));
          }}
        />
        <NumberField label="Na účtence je" unit="Kč" value={total} onChange={setTotal} />
      </div>
      {off ? <p className="font-semibold text-warn">Proti účtence {off > 0 ? "chybí" : "přebývá"} {czk(Math.abs(off))}.</p> : null}
    </Sheet>
  );
}

// --- Moje jídla ---------------------------------------------------------------------------------

/** Jídlo složené ručně, třeba oběd v menze. Jde uložit a příště zapsat jedním ťuknutím. */
export function MealForm({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [name, setName] = useState("");
  const [parts, setParts] = useState<{ ref: Ref; g: number | undefined }[]>([]);
  const [picker, setPicker] = useState(false);
  const [keep, setKeep] = useState(true);
  const complete = parts.flatMap((p) => (p.g ? [{ ref: p.ref, g: p.g }] : []));
  const save = () => {
    const at = new Date().toISOString();
    const undo = commit([
      ...complete.flatMap((p) => {
        const item = app.item(p.ref);
        return item ? [eatChange(item, p.g, at)] : [];
      }),
      ...(keep && name.trim() ? [change("meal", newKey(), { name: name.trim(), parts: complete })] : []),
    ]);
    thud();
    notify(`${name.trim() || "Jídlo"}: zapsáno.`, undo);
    onClose();
  };
  return (
    <Sheet
      title="Složit jídlo" onClose={onClose}
      footer={<Button className="flex-1" disabled={!complete.length || complete.length < parts.length || (keep && !name.trim())} onClick={save}>Zapsat snědené</Button>}
    >
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Třeba oběd v menze" /></Field>
      {parts.length ? (
        <ul>
          {parts.map((p) => {
            const item = app.item(p.ref);
            return item ? (
              <AmountRow
                key={p.ref} item={item} value={p.g} hint={item.unitG ? `1 ks = ${item.unitG} g` : undefined}
                onChange={(g) => setParts(parts.map((x) => (x === p ? { ...x, g } : x)))} onRemove={() => setParts(parts.filter((x) => x !== p))}
              />
            ) : null;
          })}
        </ul>
      ) : null}
      <Button look="soft" onClick={() => setPicker(true)}>{parts.length ? "Přidat další" : "Přidat, co v tom bylo"}</Button>
      <Switch label="Uložit do Mých jídel" hint="Příště ho zapíšeš jedním ťuknutím." checked={keep} onChange={setKeep} />
      {picker ? (
        <ItemPicker
          title="Co v tom bylo?" onClose={() => setPicker(false)}
          onPick={(ref) => {
            if (!parts.some((p) => p.ref === ref)) setParts([...parts, { ref, g: app.item(ref)?.unitG ?? 100 }]);
            setPicker(false);
          }}
        />
      ) : null}
    </Sheet>
  );
}
