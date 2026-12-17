import type { Goal, State as BodyState } from "@/lib/model";
import type { SyncStatus } from "@/lib/store";

export const COLORS = ["#e11d48", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777"];

export const SYNC: Record<SyncStatus, string> = {
  ok: "Všechno je uložené i na serveru.",
  syncing: "Synchronizuju…",
  offline: "Jsi offline. Data jsou v telefonu a odešlou se, až budeš online.",
  setup: "Databáze pro tuhle appku ještě není připravená, data jsou zatím jen v telefonu.",
  error: "Synchronizace se nepovedla, zkusím to znovu. Data jsou v telefonu.",
};

export const GOALS: [Goal, string][] = [["udrzet", "Udržet váhu"], ["hubnout", "Hubnout"], ["nabrat", "Nabrat"], ["svaly", "Nabrat svaly"], ["zdrave", "Jen jíst zdravě"]];

export const STATES: [BodyState, string][] = [
  ["vegetarian", "Vegetariánství"], ["vegan", "Veganství"], ["sport", "Pravidelně sportuju"], ["tehotna", "Těhotenství"],
  ["kojici", "Kojení"], ["cukrovka", "Cukrovka"], ["laktoza", "Nesnáším laktózu"],
];
