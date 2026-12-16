/** Den začíná ve 4:00: pizza ve dvě ráno patří ještě ke včerejšku. */
const DAY_START_HOUR = 4;
export const DAY = 86_400_000;

const pad = (x: number) => String(x).padStart(2, "0");

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Den jídelníčku, do kterého okamžik patří, jako `RRRR-MM-DD`. */
export function dayOf(at: string | number | Date): string {
  const d = new Date(at);
  return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() - DAY_START_HOUR));
}

/** Přičítá kalendářní dny, takže funguje i přes změnu času. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dateKey(new Date(y, m - 1, d + n));
}

export function startOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, DAY_START_HOUR).getTime();
}

/** Celé dny od `a` do `b`. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / DAY);
}

export function mondayOf(day: string): string {
  return addDays(day, -((new Date(`${day}T12:00:00`).getDay() + 6) % 7));
}

/** Kalendářní datum (trvanlivost a ceny začínají o půlnoci, ne ve čtyři). */
export const today = (now = Date.now()): string => dateKey(new Date(now));

/** Kalendářní datum slovy: trvanlivost, ceny, novinky. */
export const formatDay = (day: string, now = Date.now()): string => inWords(day, today(now), now);

/** Den jídelníčku slovy: v jednu ráno je „dnes“ pořád ještě ten, který začal včera ve čtyři. */
export const formatDiaryDay = (day: string, now = Date.now()): string => inWords(day, dayOf(now), now);

function inWords(day: string, base: string, now: number): string {
  const diff = daysBetween(base, day);
  if (diff === 0) return "dnes";
  if (diff === 1) return "zítra";
  if (diff === -1) return "včera";
  const [y, m, d] = day.split("-").map(Number);
  return `${d}. ${m}.${y === new Date(now).getFullYear() ? "" : ` ${y}`}`;
}
