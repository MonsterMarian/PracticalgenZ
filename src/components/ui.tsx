"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, X } from "lucide-react";
import type { Item } from "@/lib/foods";
import { formatAmount, formatGrams } from "@/lib/fridge";
import type { Tone } from "@/lib/nutrition";
import type { Quality } from "@/lib/quality";

export function Sheet({ title, onClose, children, footer }: {
  title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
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
      <div className="flex items-center gap-3 bg-background px-5 pb-3 pt-5">
        <h2 className="flex-1 text-xl font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Zavřít" className="-mr-2 grid size-11 place-items-center rounded-full text-muted">
          <X size={22} />
        </button>
      </div>
      <div className="flex flex-col gap-5 px-5 pb-[calc(1.5rem+var(--safe-bottom))]">
        {children}
        {footer ? (
          <div className="sticky bottom-0 -mx-5 -mb-6 flex gap-3 border-t bg-background px-5 pb-[calc(1rem+var(--safe-bottom))] pt-3">{footer}</div>
        ) : null}
      </div>
    </dialog>
  );
}

const BUTTONS = {
  primary: "bg-accent text-accent-foreground",
  soft: "bg-card",
  danger: "bg-card text-danger",
};

export function Button({ look = "primary", className = "", ...props }: React.ComponentProps<"button"> & { look?: keyof typeof BUTTONS }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold disabled:opacity-50 ${BUTTONS[look]} ${className}`}
    />
  );
}

export function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T | undefined; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, name]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`min-h-11 rounded-full border px-4 text-sm font-medium ${v === value ? "border-foreground bg-foreground text-background" : ""}`}
        >
          {name}
        </button>
      ))}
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
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium ${on ? "border-foreground bg-foreground text-background" : ""}`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint ? <span className="font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

/** Přijme čárku i tečku. Prázdné pole je `undefined`, ne nula. */
export function NumberField({ label, unit, value, onChange, hint }: {
  label: string; unit?: string; value: number | undefined; onChange: (v: number | undefined) => void; hint?: string;
}) {
  const [text, setText] = useState(value === undefined ? "" : String(value).replace(".", ","));
  const parse = (t: string) => (t.trim() === "" || !Number.isFinite(Number(t.replace(",", "."))) ? undefined : Number(t.replace(",", ".")));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (parse(text) !== value) setText(value === undefined ? "" : String(Math.round(value * 100) / 100).replace(".", ","));
  }
  return (
    <Field label={unit ? `${label} (${unit})` : label} hint={hint}>
      <input
        className="field"
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          const clean = e.target.value.replace(/[^\d,.]/g, "");
          setText(clean);
          onChange(parse(clean));
        }}
      />
    </Field>
  );
}

export function Section({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-2xl bg-card">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold">
        {title}
        <ChevronDown size={20} className="text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4">{children}</div>
    </details>
  );
}

export function Picture({ item, className = "size-14 text-3xl" }: { item: Pick<Item, "img" | "icon">; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-background ${className}`}>
      {loaded ? null : item.icon}
      {item.img ? (
        <img src={item.img} alt="" loading="lazy" onLoad={() => setLoaded(true)} className={`absolute inset-0 size-full object-contain ${loaded ? "" : "opacity-0"}`} />
      ) : null}
    </span>
  );
}

const TONES: Record<Tone | "energy", string> = {
  danger: "bg-danger", warn: "bg-warn", good: "bg-good", over: "bg-over", muted: "bg-muted", energy: "bg-energy",
};

/** `share` 1 = 100 %. Náhled posunu je průhledné prodloužení. */
export function Bar({ name, value, share, next, tone, onClick }: {
  name: string; value: string; share: number; next?: number; tone: Tone | "energy"; onClick?: () => void;
}) {
  const width = (x: number) => `${Math.min(100, Math.max(0, x) * 100)}%`;
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{name}</span>
        <span className="text-sm tabular-nums text-muted">{value}</span>
      </span>
      <span className="relative mt-2 block h-2.5 overflow-hidden rounded-full bg-border">
        {next !== undefined ? <span className={`absolute inset-y-0 left-0 opacity-40 ${TONES[tone]}`} style={{ width: width(next) }} /> : null}
        <span className={`absolute inset-y-0 left-0 rounded-full ${TONES[tone]}`} style={{ width: width(share) }} />
      </span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="block min-h-11 w-full text-left">{body}</button>
  ) : (
    <div>{body}</div>
  );
}

const GRADES = ["bg-danger", "bg-warn", "bg-warn", "bg-good", "bg-good"];

export function QualityDot({ quality }: { quality: Quality | undefined }) {
  return quality ? (
    <span role="img" aria-label={`Kvalita: ${quality.word}`} title={quality.word} className={`size-3 rounded-full ring-2 ring-card ${GRADES[quality.grade]}`} />
  ) : null;
}

export function QualityBadge({ quality }: { quality: Quality }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span className={`size-3 rounded-full ${GRADES[quality.grade]}`} aria-hidden />
      {quality.word} {quality.score}
      {quality.incomplete ? <span className="font-normal text-muted">(neúplné)</span> : null}
    </span>
  );
}

/** Kolik: rychlá tlačítka, posuvník i přesné gramy. `whole` je celé balení nebo zbytek. */
export function AmountPicker({ item, whole, value, onChange, strict }: {
  item: Item; whole?: number; value: number | undefined; onChange: (g: number | undefined) => void;
  /** Víc než celek nejde: ubírá se z lednice. */
  strict?: boolean;
}) {
  const quick: [string, number][] = [];
  const unit = item.product?.dish ? "porce" : "ks";
  if (whole) quick.push(["Celé", whole], ["½", whole / 2], ["¼", whole / 4]);
  if (item.unitG && (!whole || item.unitG < whole)) quick.push([`1 ${unit}`, item.unitG]);
  if (item.unitG && !whole) quick.push([`2 ${unit}`, item.unitG * 2]);
  if (!whole && !item.unitG) {
    const drink = item.flags.has("d");
    quick.push(...(drink ? [250, 330, 500] : [50, 100, 200]).map((g): [string, number] => [formatGrams(g, drink), g]));
  }
  const g = value ?? 0;
  const over = strict && whole !== undefined && g > whole + 0.5;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {quick.map(([label, amount]) => (
          <button
            key={label}
            type="button"
            aria-pressed={Math.abs(amount - g) < 0.5}
            onClick={() => onChange(amount)}
            className={`min-h-11 min-w-14 rounded-full border px-4 font-medium ${Math.abs(amount - g) < 0.5 ? "border-foreground bg-foreground text-background" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {whole ? (
        <input
          type="range" aria-label="Množství" min={0} max={whole} step={whole / 100} value={Math.min(g, whole)}
          onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full accent-accent"
        />
      ) : null}
      <NumberField
        label="Přesně" unit={item.flags.has("d") ? "ml" : "g"} value={value === undefined ? undefined : Math.round(value * 10) / 10} onChange={onChange}
        hint={over ? `Zbývá jen ${formatGrams(whole, item.flags.has("d"))}, zapíše se všechno.` : value && item.unitG ? `= ${formatAmount(value, item)}` : undefined}
      />
    </div>
  );
}

export function Stepper({ label, value, onChange, min = 1 }: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex items-center gap-1">
        <Button look="soft" aria-label="Méně" disabled={value <= min} onClick={() => onChange(value - 1)} className="size-12 px-0 text-xl">−</Button>
        <output className="w-10 text-center text-lg font-semibold tabular-nums">{value}</output>
        <Button look="soft" aria-label="Více" onClick={() => onChange(value + 1)} className="size-12 px-0 text-xl">+</Button>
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

export function Toast() {
  const current = useSyncExternalStore(
    (fn) => {
      noteListeners.add(fn);
      return () => void noteListeners.delete(fn);
    },
    () => note,
    () => null,
  );
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+var(--safe-bottom))] z-20 mx-auto max-w-xl px-4">
      {current ? (
        <div className="pointer-events-auto flex flex-wrap items-center gap-x-2 rounded-2xl bg-foreground px-4 py-2 text-background shadow-lg">
          <span className="min-w-32 flex-1 py-2 text-sm">{current.text}</span>
          {current.actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                setNote(null);
                a.run();
              }}
              className="min-h-11 px-2 text-sm font-bold underline underline-offset-4"
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
