import { useState, useSyncExternalStore } from "react";

export interface Note {
  text: string;
  actions: { label: string; run: () => void }[];
}

const UNDO_MS = 10_000;
let note: Note | null = null;
let hide: number | undefined;
const noteListeners = new Set<() => void>();

export function setNote(next: Note | null): void {
  window.clearTimeout(hide);
  note = next;
  if (next) hide = window.setTimeout(() => setNote(null), UNDO_MS);
  for (const fn of noteListeners) fn();
}

/** Zpráva dole s možností vzít akci zpět. */
export function notify(text: string, undo?: () => void, extra: Note["actions"] = []): void {
  setNote({ text, actions: [...(undo ? [{ label: "Zpět", run: undo }] : []), ...extra] });
}

/** `fresh` vynechá zprávu starší než list sám, ta by mu jen překryla tlačítka. */
export function useNote(fresh?: boolean): Note | null {
  const [before] = useState(fresh ? note : null);
  const latest = useSyncExternalStore(
    (fn) => {
      noteListeners.add(fn);
      return () => void noteListeners.delete(fn);
    },
    () => note,
    () => null,
  );
  return latest === before ? null : latest;
}