"use client";

import { useState } from "react";
import { eatChange, newsChange, priceChange, useApp, type AppData } from "@/components/app-context";
import { amountOf, EatPreview, ItemDetail, ItemHeader, ItemPicker, ShopSelect } from "@/components/item-parts";
import { AmountPicker, Button, Choice, Field, notify, NumberField, Picture, Sheet, Stepper } from "@/components/ui";
import { pricesOf, type Item } from "@/lib/foods";
import { defaultExpiry } from "@/lib/fridge";
import { change, newKey, PLACES, type Change, type Place, type Ref, type Shop } from "@/lib/model";
import { scale } from "@/lib/nutrition";
import { czk, quote, suspicious } from "@/lib/prices";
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
      <Sheet title="Tohle už doma máš" onClose={onClose}>
        <ItemHeader item={item} />
        <p>Je to nový kus, nebo jíš z toho, co tam je?</p>
        <Button onClick={() => setNewPiece(true)}>Nový kus</Button>
        <Button look="soft" onClick={onEatExisting}>Jím z toho, co tam je</Button>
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
    notify(`${item.name}: ${action === "fridge" ? `uloženo, ${PLACES[place].toLowerCase()}` : action === "eat" ? "zapsáno jako snědené" : "část snědená, zbytek uložený"}.`, undo);
    onClose();
  };

  return (
    <Sheet
      title="Co s tím?" onClose={onClose}
      footer={<Button className="flex-1" disabled={!ready} onClick={save}>{usual ? "Ano, cena sedí. Uložit" : "Potvrdit"}</Button>}
    >
      <ItemHeader item={item} portion={bite ?? item.packG} onDetail={() => setDetail(true)} />
      {item.product && !item.product.dish ? (
        <p className="text-sm text-muted">
          Počítám to jako: <strong className="text-foreground">{item.food?.name ?? "nevím co"}</strong>{" "}
          <button type="button" onClick={() => setPicker(true)} className="min-h-11 px-1 underline">změnit</button>
        </p>
      ) : null}
      <Choice label="Co s tím" options={[["fridge", "Uložit domů"], ["eat", "Sním teď"], ["part", "Část sním"]]} value={action} onChange={setAction} />

      {stores ? (
        <>
          {loose ? (
            <AmountPicker item={item} value={pack} onChange={setPack} />
          ) : (
            <Stepper label="Počet balení" value={count} onChange={setCount} />
          )}
          <Choice
            label="Kam" options={PLACE_OPTIONS} value={place}
            onChange={(p) => {
              setPlace(p);
              setExpires(defaultExpiry(item, p) ?? "");
            }}
          />
          {app.shared ? <Choice label="Čí to je" options={[["shared", "Společné"], ["mine", "Moje"]]} value={mine ? "mine" : "shared"} onChange={(v) => setMine(v === "mine")} /> : null}
          <div className="flex gap-3">
            <NumberField label={loose ? "Cena celkem" : "Cena za balení"} unit="Kč" value={price} onChange={setPrice} />
            <ShopSelect value={shop} onChange={setShop} />
          </div>
          {usual ? <p role="alert" className="text-sm font-medium text-warn">Opravdu {czk(price ?? 0)}? Obvykle {czk(usual)}.</p> : null}
          <Field label="Spotřebovat do" hint="Je to jen odhad, přepiš ho podle obalu.">
            <input type="date" className="field" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </Field>
        </>
      ) : null}

      {eats ? (
        <>
          <p className="-mb-2 font-semibold">Kolik sním</p>
          <AmountPicker item={item} whole={action === "part" ? pack : item.packG} value={eaten} onChange={setEaten} strict={action === "part"} />
          <WhenField value={at} onChange={setAt} />
          {bite ? <EatPreview n={scale(item.n, bite)} /> : null}
        </>
      ) : null}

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
    const g = b.g ?? item?.packG ?? (item?.unitG ? item.unitG * b.count : undefined);
    return {
      ...b, g, count: item?.packG ? b.count : 1,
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
    notify("Nákup je uložený.", undo);
    onSaved();
  };

  return (
    <Sheet title="Shrnutí nákupu" onClose={onClose} footer={<Button className="flex-1" disabled={incomplete || !lines.length} onClick={save}>Uložit domů</Button>}>
      <div className="flex gap-3">
        <ShopSelect
          value={shop}
          onChange={(s) => {
            setShop(s);
            setLines(lines.map((l) => ({ ...l, price: lineOf(l, s).price ?? l.price })));
          }}
        />
        <NumberField label="Celkem z účtenky" unit="Kč" value={total} onChange={setTotal} />
      </div>
      <p className="text-sm">
        Součet {czk(sum)}{unpriced ? ` + ${unpriced} bez ceny` : ""}
        {total !== undefined && Math.abs(total - sum) >= 1 ? <span className="font-medium text-warn"> · proti účtence {total > sum ? "chybí" : "přebývá"} {czk(Math.abs(total - sum))}</span> : null}
      </p>
      <ul className="flex flex-col gap-3">
        {lines.map((l, i) => {
          const item = app.item(l.ref);
          if (!item) return null;
          const usual = l.price && l.g ? suspicious({ czk: l.price, g: l.g }, pricesOf(l.ref, app.state.price, app.state.product), app.now) : undefined;
          return (
            <li key={l.ref} className="flex flex-col gap-3 rounded-2xl bg-card p-3">
              <div className="flex items-center gap-3">
                <Picture item={item} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-sm text-muted">{isText(l) ? "Jen ze seznamu, do lednice nejde." : l.g ? `${l.count} × ${amountOf(item, l.g)}` : "Doplň množství"}</p>
                </div>
                <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="min-h-11 px-2 text-sm underline">Vynechat</button>
              </div>
              {isText(l) ? null : (
                <>
                  <div className="flex gap-3">
                    <NumberField label="Množství" unit={item.flags.has("d") ? "ml" : "g"} value={l.g} onChange={(g) => update(i, { g })} />
                    <NumberField label="Cena" unit="Kč" value={l.price} onChange={(price) => update(i, { price })} />
                  </div>
                  {usual ? <p className="text-sm font-medium text-warn">Obvykle {czk(usual)}, nesedí to?</p> : null}
                  <div className="flex gap-3">
                    <Field label="Kam">
                      <select className="field bg-background" value={l.place} onChange={(e) => update(i, { place: e.target.value as Place })}>
                        {PLACE_OPTIONS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
                      </select>
                    </Field>
                    {app.shared ? (
                      <Field label="Čí">
                        <select className="field bg-background" value={l.mine ? "mine" : "shared"} onChange={(e) => update(i, { mine: e.target.value === "mine" })}>
                          <option value="shared">Společné</option>
                          <option value="mine">Moje</option>
                        </select>
                      </Field>
                    ) : null}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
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
    notify(`${name.trim() || "Jídlo"}: zapsáno.`, undo);
    onClose();
  };
  return (
    <Sheet
      title="Složit jídlo" onClose={onClose}
      footer={<Button className="flex-1" disabled={!complete.length || complete.length < parts.length || (keep && !name.trim())} onClick={save}>Zapsat jako snědené</Button>}
    >
      <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Třeba oběd v menze" /></Field>
      {parts.map((p, i) => {
        const item = app.item(p.ref);
        return item ? (
          <div key={p.ref} className="flex items-end gap-3">
            <Picture item={item} className="size-12 bg-card text-2xl" />
            <NumberField label={item.name} unit={item.flags.has("d") ? "ml" : "g"} value={p.g} onChange={(g) => setParts(parts.map((x, j) => (j === i ? { ...x, g } : x)))} />
            <button type="button" onClick={() => setParts(parts.filter((_, j) => j !== i))} className="min-h-12 text-sm underline">Pryč</button>
          </div>
        ) : null;
      })}
      <Button look="soft" onClick={() => setPicker(true)}>Přidat složku</Button>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-5 accent-accent" />
        Uložit do Mých jídel
      </label>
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
