"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Minus, Plus, X } from "lucide-react";
import { Picture } from "@/components/shelf";
import { slideAway, springFrom, tick } from "@/lib/feel";
import type { Item } from "@/lib/foods";
import { formatAmount, formatGrams } from "@/lib/fridge";
import type { Tone } from "@/lib/nutrition";

const CLOSE_AFTER_PX = 110;
/** px za milisekundu */
const FLING = 0.55;

/** `bare` schová nadpis, když ho nese až obsah (třeba karta výrobku). */
export function Sheet({ title, bare, onClose, children, footer }: {
  title: string; bare?: boolean; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ from: number; y: number; at: number; speed: number } | null>(null);
  useLayoutEffect(() => {
    const sheet = ref.current;
    sheet?.showModal();
    return () => {
      if (sheet) slideAway(sheet);
    };
  }, []);

  const release = () => {
    const sheet = ref.current;
    const { from, y, speed } = drag.current ?? { from: 0, y: 0, speed: 0 };
    drag.current = null;
    if (!sheet || y === from) return;
    if (speed > FLING || y - from > CLOSE_AFTER_PX) return onClose();
    const { transform } = sheet.style;
    sheet.style.transform = "";
    springFrom(sheet, { transform });
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="sheet"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div
        className={`sticky top-0 z-10 flex touch-none items-center gap-3 px-5 pb-2 pt-5 ${bare ? "-mb-15" : "bg-card"} before:absolute before:left-1/2 before:top-2 before:h-1 before:w-10 before:-translate-x-1/2 before:rounded-full before:bg-border`}
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { from: e.clientY, y: e.clientY, at: e.timeStamp, speed: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !ref.current) return;
          drag.current = { from: d.from, y: e.clientY, at: e.timeStamp, speed: (e.clientY - d.y) / Math.max(1, e.timeStamp - d.at) };
          const moved = e.clientY - d.from;
          ref.current.style.transform = `translateY(${moved > 0 ? moved : moved / 10}px)`;
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <h2 className={bare ? "sr-only" : "display min-w-0 flex-1 text-3xl leading-none"}>{title}</h2>
        <button type="button" onClick={onClose} aria-label="Zavřít" className="press -mr-1.5 ml-auto grid size-11 place-items-center rounded-xl bg-control">
          <X size={20} strokeWidth={2.5} />
        </button>
      </div>
      <div className="flex flex-col gap-6 px-5 pb-[calc(1.5rem+var(--safe-bottom))] pt-2">
        {children}
        {footer ? (
          <div className="sticky bottom-0 z-10 -mx-5 -mb-[calc(1.5rem+var(--safe-bottom))] flex gap-3 bg-card px-5 pb-[calc(1rem+var(--safe-bottom))] pt-3">{footer}</div>
        ) : null}
      </div>
      <Toast fresh />
    </dialog>
  );
}

const BUTTONS = {
  primary: "bg-accent text-accent-foreground shadow-[inset_0_-3px_0_rgb(20_32_28/0.2)]",
  soft: "bg-control",
  danger: "bg-control text-danger",
};

/** `busy` drží šířku, zamkne tlačítko a místo popisku točí kolečko. */
export function Button({ look = "primary", busy, className = "", children, disabled, ...props }: React.ComponentProps<"button"> & {
  look?: keyof typeof BUTTONS; busy?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      className={`press relative flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 text-center font-bold leading-tight ${busy ? "" : "disabled:opacity-40"} ${BUTTONS[look]} ${className}`}
    >
      <span className={busy ? "invisible" : "contents"}>{children}</span>
      {busy ? <span role="status" aria-label="Pracuju" className="absolute size-5 animate-spin rounded-full border-3 border-current border-r-transparent" /> : null}
    </button>
  );
}

const HOLD_MS = 900;

/** Pro věci, které nejdou vrátit: potvrdí je až podržení. Klávesnici a čtečce stačí stisk. */
export function HoldButton({ children, onConfirm, busy, className = "" }: { children: string; onConfirm: () => void; busy?: boolean; className?: string }) {
  const timer = useRef<number>(undefined);
  const [holding, setHolding] = useState(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };
  return (
    <button
      type="button" disabled={busy}
      className={`press relative flex min-h-14 select-none items-center justify-center overflow-hidden rounded-2xl bg-control px-5 font-bold text-danger disabled:opacity-40 ${className}`}
      onPointerDown={() => {
        tick();
        setHolding(true);
        timer.current = window.setTimeout(() => {
          stop();
          onConfirm();
        }, HOLD_MS);
      }}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail === 0) onConfirm();
      }}
    >
      <span className="absolute inset-0 origin-left bg-danger-fill" style={{ scale: holding ? "1 1" : "0 1", transition: `scale ${holding ? HOLD_MS : 200}ms linear` }} />
      <span className={`relative transition-colors ${holding ? "text-white" : ""}`}>{busy ? "Moment…" : `Podrž: ${children}`}</span>
    </button>
  );
}

export function IconButton({ label, className = "bg-control", ...props }: React.ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...props} className={`press grid size-11 shrink-0 place-items-center rounded-xl ${className}`} />;
}

/** Přepínač mezi pár stejně důležitými pohledy. Jezdec ukazuje, odkud se přešlo. */
export function Segments<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void;
}) {
  const at = options.findIndex(([v]) => v === value);
  return (
    <div role="group" aria-label={label} className="relative grid rounded-2xl bg-control p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden className="absolute inset-y-1 left-1 rounded-xl bg-foreground transition-transform duration-400 ease-spring"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {options.map(([v, name]) => (
        <button
          key={v} type="button" aria-pressed={v === value}
          onClick={() => {
            tick();
            onChange(v);
          }}
          className={`relative min-h-11 px-1 text-[0.9375rem] font-bold leading-tight transition-colors ${v === value ? "text-background" : ""}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const CHIP = "press min-h-11 rounded-xl px-4 py-2 text-left text-[0.9375rem] font-semibold leading-tight transition-colors";
const chip = (on: boolean) => `${CHIP} ${on ? "bg-foreground text-background" : "bg-control"}`;

export function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T | undefined; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={chip(v === value)}>{name}</button>)}
    </div>
  );
}

export function Toggles<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: readonly T[]; onChange: (v: T[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, name]) => {
        const on = value.includes(v);
        return (
          <button key={v} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])} className={chip(on)}>
            {name}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.9375rem] font-semibold">
      {label}
      {children}
      {hint ? <span className="text-sm font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center gap-4">
      <span className="flex-1"><span className="block font-semibold">{label}</span>{hint ? <span className="block text-sm text-muted">{hint}</span> : null}</span>
      <input
        type="checkbox" role="switch" checked={checked} className="switch"
        onChange={(e) => {
          tick();
          onChange(e.target.checked);
        }}
      />
    </label>
  );
}

/** Přijme čárku i tečku. Prázdné pole je `undefined`, ne nula. */
function useNumberText(value: number | undefined, onChange: (v: number | undefined) => void) {
  const show = (v: number | undefined) => (v === undefined ? "" : String(Math.round(v * 100) / 100).replace(".", ","));
  const parse = (t: string) => (t.trim() === "" || !Number.isFinite(Number(t.replace(",", "."))) ? undefined : Number(t.replace(",", ".")));
  const [text, setText] = useState(show(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (parse(text) !== value) setText(show(value));
  }
  return {
    inputMode: "decimal" as const, value: text,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const clean = e.target.value.replace(/[^\d,.]/g, "");
      setText(clean);
      onChange(parse(clean));
    },
  };
}

export function NumberField({ label, unit, value, onChange, hint }: {
  label: string; unit?: string; value: number | undefined; onChange: (v: number | undefined) => void; hint?: string;
}) {
  return <Field label={unit ? `${label} (${unit})` : label} hint={hint}><input className="field" {...useNumberText(value, onChange)} /></Field>;
}

/** Surovina s množstvím na jednom řádku. */
export function AmountRow({ item, name = item.name, hint, value, onChange, onRemove }: {
  item: Item; name?: string; hint?: string; value: number | undefined; onChange: (g: number | undefined) => void; onRemove?: () => void;
}) {
  return (
    <li className="flex items-center gap-2 border-b py-2 last:border-0">
      <label className="flex min-w-0 flex-1 items-center gap-3">
        <Picture item={item} className="size-12 text-xl" />
        <span className="min-w-0 flex-1 font-semibold leading-tight">{name}{hint ? <span className="mt-0.5 block text-sm font-normal text-muted">{hint}</span> : null}</span>
        <input className="field w-21 text-right tabular-nums" {...useNumberText(value, onChange)} />
        <span className="w-5 text-muted">{item.flags.has("d") ? "ml" : "g"}</span>
      </label>
      {onRemove ? <IconButton label={`Odebrat ${name}`} onClick={onRemove} className="-mr-2 text-muted"><X size={19} strokeWidth={2.5} /></IconButton> : null}
    </li>
  );
}

export function Section({ title, note, children, open = false }: { title: React.ReactNode; note?: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-t">
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 py-3 font-bold">
        <span className="flex-1">{title}{note ? <span className="block text-sm font-normal text-muted group-open:hidden">{note}</span> : null}</span>
        <ChevronDown size={22} className="shrink-0 text-muted transition-transform duration-300 ease-spring group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-5 pb-5">{children}</div>
    </details>
  );
}

export const TONES: Record<Tone | "energy", string> = {
  danger: "bg-danger-fill", warn: "bg-warn-fill", good: "bg-good-fill", over: "bg-over", muted: "bg-good-fill hatched", energy: "bg-foreground",
};

/** `share` 1 = 100 %. Náhled posunu je průhledné prodloužení. */
export function Bar({ name, value, share, next, tone, onClick }: {
  name: string; value: React.ReactNode; share: number; next?: number; tone: Tone | "energy"; onClick?: () => void;
}) {
  const width = (x: number) => `${Math.min(100, Math.max(0, x) * 100)}%`;
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{name}</span>
        <span className="text-[0.9375rem] tabular-nums text-muted">{value}</span>
      </span>
      <span className="relative mt-1.5 block h-3 overflow-hidden rounded-[0.25rem] bg-rail">
        {next !== undefined ? <span className={`absolute inset-y-0 left-0 opacity-45 transition-[width] duration-500 ease-spring ${TONES[tone]}`} style={{ width: width(next) }} /> : null}
        <span className={`absolute inset-y-0 left-0 transition-[width] duration-500 ease-spring ${TONES[tone]}`} style={{ width: width(share) }} />
      </span>
    </>
  );
  return onClick ? <button type="button" onClick={onClick} className="press block min-h-11 w-full text-left">{body}</button> : <div>{body}</div>;
}

/** Kolik: velké číslo k přepsání, rychlá tlačítka a posuvník. `whole` je celé balení nebo zbytek. */
export function AmountPicker({ item, whole, value, onChange, strict }: {
  item: Item; whole?: number; value: number | undefined; onChange: (g: number | undefined) => void;
  /** Víc než celek nejde: ubírá se z lednice. */
  strict?: boolean;
}) {
  const quick: [string, number][] = [];
  const liquid = item.flags.has("d");
  const unit = item.product?.dish ? "porce" : "ks";
  if (whole) quick.push(["Celé", whole], ["½", whole / 2], ["¼", whole / 4]);
  if (item.unitG && (!whole || item.unitG < whole)) quick.push([`1 ${unit}`, item.unitG]);
  if (item.unitG && !whole) quick.push([`2 ${unit}`, item.unitG * 2]);
  if (!whole && !item.unitG) quick.push(...(liquid ? [250, 330, 500] : [50, 100, 200]).map((g): [string, number] => [formatGrams(g, liquid), g]));
  const g = value ?? 0;
  const over = strict && whole !== undefined && g > whole + 0.5;
  const input = useNumberText(value === undefined ? undefined : Math.round(value * 10) / 10, onChange);
  return (
    <div className="flex flex-col gap-3">
      <label className="display flex items-baseline justify-center gap-1.5 leading-none">
        <span className="sr-only">Množství v {liquid ? "mililitrech" : "gramech"}</span>
        <input
          {...input} placeholder="0" style={{ width: `${Math.max(1, input.value.length) * 0.46 + 0.2}em` }}
          className="min-w-[0.7em] max-w-[4em] border-b-3 border-edge bg-transparent text-center text-[4.5rem] leading-[0.95] outline-none placeholder:text-muted focus:border-foreground"
        />
        <span className="text-3xl text-muted">{liquid ? "ml" : "g"}</span>
      </label>
      <p className={`-mt-1 min-h-5 text-center text-[0.9375rem] ${over ? "font-semibold text-warn" : "text-muted"}`}>
        {over ? `Zbývá jen ${formatGrams(whole, liquid)}, zapíše se všechno.` : value && item.unitG ? formatAmount(value, item) : ""}
      </p>
      {whole ? (
        <input
          type="range" aria-label="Množství" min={0} max={whole} step={whole / 100} value={Math.min(g, whole)} className="slider"
          style={{ "--at": `${Math.min(100, (g / whole) * 100)}%` } as React.CSSProperties}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        {quick.map(([label, amount]) => (
          <button
            key={label} type="button" aria-pressed={Math.abs(amount - g) < 0.5} className={`${chip(Math.abs(amount - g) < 0.5)} min-w-14 text-center`}
            onClick={() => {
              tick();
              onChange(amount);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stepper({ label, value, onChange, min = 1 }: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  const step = (by: number) => () => {
    tick();
    onChange(value + by);
  };
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
      <span className="font-semibold">{label}</span>
      <span className="flex items-center gap-1">
        <IconButton label="Méně" disabled={value <= min} onClick={step(-1)} className="size-12 bg-control disabled:opacity-35"><Minus size={22} strokeWidth={2.75} /></IconButton>
        <output className="display w-14 text-center text-4xl leading-none tabular-nums">{value}</output>
        <IconButton label="Více" onClick={step(1)} className="size-12 bg-control"><Plus size={22} strokeWidth={2.75} /></IconButton>
      </span>
    </div>
  );
}

// --- zpráva dole s možností vzít akci zpět ------------------------------------------------

interface Note {
  text: string;
  actions: { label: string; run: () => void }[];
}

const UNDO_MS = 10_000;
let note: Note | null = null;
let hide: number | undefined;
const noteListeners = new Set<() => void>();

function setNote(next: Note | null): void {
  window.clearTimeout(hide);
  note = next;
  if (next) hide = window.setTimeout(() => setNote(null), UNDO_MS);
  for (const fn of noteListeners) fn();
}

export function notify(text: string, undo?: () => void, extra: Note["actions"] = []): void {
  setNote({ text, actions: [...(undo ? [{ label: "Zpět", run: undo }] : []), ...extra] });
}

/**
 * Patří do stránky i do každého listu: pod otevřeným listem by na něj nešlo klepnout.
 * `fresh` vynechá zprávu starší než list sám, ta by mu jen překryla tlačítka.
 */
export function Toast({ fresh }: { fresh?: boolean }) {
  const [before] = useState(fresh ? note : null);
  const latest = useSyncExternalStore(
    (fn) => {
      noteListeners.add(fn);
      return () => void noteListeners.delete(fn);
    },
    () => note,
    () => null,
  );
  const current = latest === before ? null : latest;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav)+1.75rem+var(--dock,0rem)+var(--safe-bottom))] z-20 mx-auto max-w-xl px-4">
      {current ? (
        <div
          key={current.text}
          className="pointer-events-auto flex animate-[rise_0.4s_var(--spring)] flex-wrap items-center gap-x-1 rounded-2xl bg-foreground py-1.5 pl-4 pr-2 text-background shadow-[0_8px_24px_rgb(10_30_24/0.28)]"
        >
          <span className="min-w-32 flex-1 py-2 text-[0.9375rem] font-medium leading-snug">{current.text}</span>
          {current.actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                setNote(null);
                a.run();
              }}
              className="min-h-11 rounded-xl px-3 text-[0.9375rem] font-bold text-(--undo)"
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
