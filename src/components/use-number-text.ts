import { useState } from "react";

/** Přijme čárku i tečku. Prázdné pole je `undefined`, ne nula. */
export function useNumberText(value: number | undefined, onChange: (v: number | undefined) => void) {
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
