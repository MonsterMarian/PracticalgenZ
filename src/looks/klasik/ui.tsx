"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, Minus, Plus, X, type LucideIcon } from "lucide-react";
import { useNumberText } from "@/components/use-number-text";
import { Picture, Tile } from "@/looks/klasik/food";
import { slideAway, springFrom, tick } from "@/lib/feel";
import type { Item } from "@/lib/foods";
import { formatAmount, formatGrams } from "@/lib/fridge";
import type { Tone } from "@/lib/nutrition";
import { setNote, useNote } from "@/lib/toast";

const CLOSE_AFTER_PX = 110;
/** Švihnutí dolů: px za milisekundu a nejmenší dráha, ať list nezavře pouhé cuknutí. */
const FLING = 0.55;
const FLING_PX = 36;

/** `full` je celá obrazovka (nastavení, recept), jinak list ze spodního okraje. */
export function Sheet({ title, hint, full, onClose, children, footer }: {
  title: string; hint?: React.ReactNode; full?: boolean; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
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
    if (y - from > CLOSE_AFTER_PX || (speed > FLING && y - from > FLING_PX)) return onClose();
    const { transform } = sheet.style;
    sheet.style.transform = "";
    springFrom(sheet, { transform }, 320);
  };
  const grip = full ? {} : {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest("button")) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { from: e.clientY, y: e.clientY, at: e.timeStamp, speed: 0 };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || !ref.current) return;
      drag.current = { from: d.from, y: e.clientY, at: e.timeStamp, speed: (e.clientY - d.y) / Math.max(1, e.timeStamp - d.at) };
      ref.current.style.transform = `translateY(${Math.max(0, e.clientY - d.from)}px)`;
    },
    onPointerUp: release,
    onPointerCancel: release,
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`sheet ${full ? "full" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className={`flex flex-col ${full ? "min-h-full" : ""}`}>
        <div
          className={`sticky top-0 z-10 flex items-center gap-2 bg-popover pl-4 pr-2 ${full ? "border-b pb-1.5 pt-[calc(0.375rem+var(--safe-top))]" : "touch-none pb-2 pt-5 before:absolute before:left-1/2 before:top-2 before:h-1 before:w-9 before:-translate-x-1/2 before:rounded-full before:bg-edge/60"}`}
          {...grip}
        >
          <div className="min-w-0 flex-1 py-1.5">
            <h2 className="text-xl font-semibold leading-tight tracking-tight">{title}</h2>
            {hint ? <p className="mt-0.5 text-sm text-muted">{hint}</p> : null}
          </div>
          <IconButton label="Zavřít" onClick={onClose} className="self-start text-muted"><X size={22} /></IconButton>
        </div>
        <div className={`flex flex-1 flex-col gap-5 px-4 pb-[calc(1.5rem+var(--safe-bottom))] ${full ? "pt-5" : "pt-1"}`}>
          {children}
          {footer ? <div className="sticky bottom-0 z-10 -mx-4 -mb-[calc(1.5rem+var(--safe-bottom))] mt-auto flex gap-2 border-t bg-popover px-4 pb-[calc(0.75rem+var(--safe-bottom))] pt-3">{footer}</div> : <div className="sticky bottom-0 z-10 -mx-4 -mb-[calc(1.5rem+var(--safe-bottom))] mt-auto h-(--safe-bottom) shrink-0 bg-popover" />}
        </div>
      </div>
      <Toast fresh />
    </dialog>
  );
}

const BUTTONS = {
  primary: "bg-accent text-accent-foreground",
  soft: "bg-control",
  outline: "border border-edge",
  danger: "bg-danger-soft text-danger",
};

/** `busy` drží šířku, zamkne tlačítko a místo popisku točí kolečko. */
export function Button({ look = "primary", small, busy, className = "", children, disabled, ...props }: React.ComponentProps<"button"> & {
  look?: keyof typeof BUTTONS; small?: boolean; busy?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      className={`press relative flex items-center justify-center gap-2 rounded-xl text-center font-semibold leading-tight ${small ? "min-h-11 px-4 text-[0.9375rem]" : "min-h-12 px-5"} ${busy ? "" : "disabled:opacity-40"} ${BUTTONS[look]} ${className}`}
    >
      <span className={busy ? "invisible" : "contents"}>{children}</span>
      {busy ? <span role="status" aria-label="Pracuju" className="absolute size-5 animate-spin rounded-full border-2 border-current border-r-transparent" /> : null}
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
      className={`press relative flex min-h-12 select-none items-center justify-center overflow-hidden rounded-xl bg-danger-soft px-5 font-semibold text-danger disabled:opacity-40 ${className}`}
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

export function IconButton({ label, className = "", ...props }: React.ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...props} className={`press grid size-11 shrink-0 place-items-center rounded-xl active:bg-control ${className}`} />;
}

export const FAB = "press flex h-13 items-center gap-2 rounded-2xl font-semibold shadow-[0_6px_20px_rgb(0_0_0/0.35)]";

/** Hlavní akce obrazovky, vždycky na stejném místě pod palcem. */
export function Fab({ icon: Icon, children, onClick }: { icon: LucideIcon; children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`fab ${FAB} bg-accent pl-4 pr-5 text-accent-foreground`}>
      <Icon size={21} strokeWidth={2.25} /> {children}
    </button>
  );
}

/** Nadpis obrazovky a pod ním jedna věta o tom, jak to vypadá. */
export function PageHead({ title, hint, children }: { title: string; hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex min-h-13 items-center gap-1">
      <div className="min-w-0 flex-1">
        <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight first-letter:uppercase">{title}</h1>
        {hint ? <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted">{hint}</p> : null}
      </div>
      {children}
    </header>
  );
}

/** Skupina řádků v jedné kartě. */
export function Group({ title, note, children }: { title?: React.ReactNode; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      {title ? <h2 className="mb-2 flex items-baseline justify-between gap-3 px-1 font-semibold">{title}{note ? <span className="text-sm font-normal text-muted">{note}</span> : null}</h2> : null}
      <div className="card divide-y overflow-hidden">{children}</div>
    </section>
  );
}

/** Prázdná obrazovka říká, co udělat. */
export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-edge px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon size={26} /></span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-72 text-balance text-[0.9375rem] leading-snug text-muted">{children}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** Přepínač mezi pár stejně důležitými pohledy. */
export function Segments<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void;
}) {
  const at = options.findIndex(([v]) => v === value);
  return (
    <div role="group" aria-label={label} className="relative grid rounded-xl bg-control p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden className="absolute inset-y-1 left-1 rounded-lg bg-background shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-transform duration-250 ease-snap dark:bg-foreground/16"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {options.map(([v, name]) => (
        <button
          key={v} type="button" aria-pressed={v === value}
          onClick={() => {
            tick();
            onChange(v);
          }}
          className={`relative min-h-10 px-1 text-[min(0.9375rem,4.2vw)] font-medium leading-tight transition-colors ${v === value ? "" : "text-muted"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const PILL = "press flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] font-medium leading-tight";
export const pill = (on: boolean) => `${PILL} ${on ? "border-accent bg-accent text-accent-foreground" : "border-transparent bg-control"}`;

/** Řada štítků, která se posouvá do strany. */
export function Pills<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string, LucideIcon?])[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
      {options.map(([v, name, Icon]) => (
        <button
          key={v} type="button" aria-pressed={v === value} className={`${pill(v === value)} shrink-0 ${Icon ? "pl-3" : ""}`}
          onClick={() => {
            tick();
            onChange(v);
          }}
        >
          {Icon ? <Icon size={17} aria-hidden /> : null}{name}
        </button>
      ))}
    </div>
  );
}

export function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T | undefined; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={pill(v === value)}>{name}</button>)}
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
        return <button key={v} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])} className={pill(on)}>{name}</button>;
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.9375rem] font-medium">
      {label}
      {children}
      {hint ? <span className="text-sm font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-14 items-center gap-4 px-4 py-2.5">
      <span className="flex-1"><span className="block font-medium leading-snug">{label}</span>{hint ? <span className="block text-sm text-muted">{hint}</span> : null}</span>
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
    <li className="@container flex items-center gap-1 px-3 py-2">
      <label className="flex min-w-0 flex-1 items-center gap-3">
        <Tile item={item} className="size-11 @max-2xs:hidden" />
        <span className="min-w-0 flex-1 font-medium leading-tight">{name}{hint ? <span className="mt-0.5 block text-sm font-normal text-muted">{hint}</span> : null}</span>
        <input className="field w-20 text-right tabular-nums" {...useNumberText(value, onChange)} />
        <span className="w-5 text-sm text-muted">{item.flags.has("d") ? "ml" : "g"}</span>
      </label>
      {onRemove ? <IconButton label={`Odebrat ${name}`} onClick={onRemove} className="-mr-2 text-muted"><X size={19} /></IconButton> : null}
    </li>
  );
}

/** Rozbalovací řádek uvnitř `Group`. */
export function Section({ title, note, children, open = false }: { title: React.ReactNode; note?: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group">
      <summary className="row flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 font-medium leading-snug">
        <span className="flex-1">{title}{note ? <span className="block text-sm font-normal text-muted group-open:hidden">{note}</span> : null}</span>
        <ChevronDown size={20} className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4 pt-1">{children}</div>
    </details>
  );
}

export function Avatar({ name, color, className = "size-11 text-lg" }: { name: string; color?: string; className?: string }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-control font-semibold ${className}`} style={color ? { background: color, color: "#fff" } : undefined}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Jméno vlevo, hodnota vpravo. */
export function Pairs({ rows }: { rows: [name: React.ReactNode, value: React.ReactNode][] }) {
  return (
    <dl>
      {rows.map(([name, value], i) => <div key={i} className="flex justify-between gap-4 py-1.5"><dt className="min-w-0 text-muted">{name}</dt><dd className="shrink-0 text-right font-medium tabular-nums">{value}</dd></div>)}
    </dl>
  );
}

export const TONES: Record<Tone | "energy" | "water", string> = {
  danger: "bg-danger-fill", warn: "bg-warn-fill", good: "bg-accent", over: "bg-over", muted: "bg-accent/45", energy: "bg-foreground", water: "bg-water",
};

/** `share` 1 = 100 %. Náhled posunu je průhledné prodloužení. */
export function Bar({ name, value, share, next, tone, onClick }: {
  name: string; value: React.ReactNode; share: number; next?: number; tone: keyof typeof TONES; onClick?: () => void;
}) {
  const width = (x: number) => `${Math.min(100, Math.max(0, x) * 100)}%`;
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3 leading-snug">
        <span className="font-medium">{name}</span>
        <span className="text-sm tabular-nums text-muted">{value}</span>
      </span>
      <span className="relative mt-1.5 block h-2 overflow-hidden rounded-full bg-rail">
        {next !== undefined ? <span className={`absolute inset-y-0 left-0 rounded-full opacity-45 transition-[width] duration-400 ease-snap ${TONES[tone]}`} style={{ width: width(next) }} /> : null}
        <span className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-400 ease-snap ${TONES[tone]}`} style={{ width: width(share) }} />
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
    <div className="flex flex-col gap-2">
      <label className="flex items-baseline justify-center gap-1.5 text-5xl font-bold tracking-tight">
        <span className="sr-only">Množství v {liquid ? "mililitrech" : "gramech"}</span>
        <input
          {...input} placeholder="0" style={{ width: `${Math.max(1, input.value.length) * 0.58 + 0.15}em` }}
          className="min-w-[1em] max-w-[5em] rounded-none border-b-2 border-edge bg-transparent text-center tabular-nums outline-none placeholder:text-muted focus:border-accent"
        />
        <span className="text-2xl font-medium text-muted">{liquid ? "ml" : "g"}</span>
      </label>
      <p className={`min-h-5 text-center text-sm ${over ? "font-medium text-warn" : "text-muted"}`}>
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
        {quick.filter(([, amount], i) => !quick.slice(i + 1).some(([, other]) => Math.abs(amount - other) < 0.5)).map(([label, amount]) => (
          <button
            key={label} type="button" aria-pressed={Math.abs(amount - g) < 0.5} className={`${pill(Math.abs(amount - g) < 0.5)} min-w-14 justify-center`}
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
      <span className="font-medium">{label}</span>
      <span className="flex items-center rounded-xl bg-control">
        <IconButton label="Méně" disabled={value <= min} onClick={step(-1)} className="disabled:opacity-35"><Minus size={19} /></IconButton>
        <output className="w-9 text-center text-lg font-semibold tabular-nums">{value}</output>
        <IconButton label="Více" onClick={step(1)}><Plus size={19} /></IconButton>
      </span>
    </div>
  );
}

/** Malá kresba a text vedle sebe, pro hlavičky listů. */
export function Lead({ item, children }: { item: Pick<Item, "name" | "img" | "icon">; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <span className="grid size-21 shrink-0 place-items-center rounded-2xl bg-control"><Picture item={item} className="size-17" /></span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * Patří do stránky i do každého listu: pod otevřeným listem by na něj nešlo klepnout.
 * `fresh` vynechá zprávu starší než list sám, ta by mu jen překryla tlačítka.
 */
export function Toast({ fresh }: { fresh?: boolean }) {
  const current = useNote(fresh);
  return (
    <div role="status" className={`pointer-events-none fixed inset-x-0 z-30 mx-auto max-w-xl px-4 ${fresh ? "bottom-[calc(5rem+var(--safe-bottom))]" : "bottom-[calc(var(--nav)+1rem+var(--dock,0rem)+var(--lift,0rem)+var(--safe-bottom))]"}`}>
      {current ? (
        <div
          key={current.text}
          className="pointer-events-auto flex animate-[klasik-dock_0.25s_var(--snap)] flex-wrap items-center gap-x-1 rounded-xl bg-foreground py-1 pl-4 pr-1.5 text-background shadow-[0_8px_24px_rgb(0_0_0/0.35)]"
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
              className="min-h-11 rounded-lg px-3 text-[0.9375rem] font-semibold underline decoration-1 underline-offset-4"
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
