import type { Goal, State as BodyState } from "@/lib/model";
import type { SyncStatus } from "@/lib/store";

export const COLORS = ["#e11d48", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777"];

/** Co mívá doma skoro každý, a kolik gramů se toho běžně kupuje. */
export const START: [string, number][] = [
  ["mleko", 1000], ["vejce", 550], ["chleb", 500], ["maslo", 250], ["eidam", 200], ["jogurt", 150], ["sunka", 100], ["kureci-prsa", 500],
  ["testoviny", 500], ["ryze", 500], ["brambory", 1000], ["cibule", 500], ["cesnek", 60], ["rajce", 400], ["okurka", 300], ["paprika", 300],
  ["mrkev", 500], ["banan", 600], ["jablko", 750], ["tunak", 150], ["cocka", 500], ["rajcata-konzerva", 400], ["vlocky", 500], ["mrazena-zelenina", 400],
];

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
