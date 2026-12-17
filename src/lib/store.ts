import { useSyncExternalStore } from "react";
import { getClient, getUser, signOut, subscribeUser } from "@/lib/account";
import { SCOPES, type Change, type Kind, type Kinds } from "@/lib/model";

/**
 * Pravda pro obrazovku je v telefonu, server data jen drží.
 * O každém záznamu rozhoduje novější `at`.
 */
export interface Row {
  kind: Kind;
  key: string;
  data: Kinds[Kind] | null;
  at: number;
  dirty?: true;
}

export interface Member {
  id: string;
  nick: string;
  color: string;
}

export type SyncStatus = "ok" | "syncing" | "offline" | "setup" | "error";
export type Tables = { [K in Kind]: Record<string, Kinds[K]> };

export interface State extends Tables {
  uid: string;
  members: Member[];
  status: SyncStatus;
  /** Poslední zápis se do telefonu nevešel. */
  full: boolean;
}

interface Saved {
  household: string;
  members: Member[];
  cursor: string;
  rows: Row[];
}

const KINDS = Object.keys(SCOPES) as Kind[];
const EPOCH = new Date(0).toISOString();
const PAGE = 1000;
const BATCH = 300;
/** Transakce se na serveru potvrzují i trochu později, než mají čas zápisu. */
const OVERLAP = 60_000;

const storageKey = (uid: string) => `practicalgenz:data:${uid}`;
const rowId = (kind: string, key: string) => `${kind}/${key}`;

let rows = new Map<string, Row>();
let household = "";
let cursor = EPOCH;
let state: State | null = null;
const listeners = new Set<() => void>();

const emptyTables = () => Object.fromEntries(KINDS.map((k) => [k, {}])) as unknown as Tables;

function publish(patch: Partial<State>): void {
  if (!state) return;
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

/** Přestaví jen tabulky, kterých se změna týká, ať se zbytek obrazovky nepřekresluje. */
function rebuild(kinds: Iterable<Kind>): Partial<Tables> {
  const next = Object.fromEntries([...kinds].map((k) => [k, {}])) as Record<Kind, Record<string, unknown>>;
  for (const row of rows.values()) {
    if (next[row.kind] && row.data !== null) next[row.kind][row.key] = row.data;
  }
  return next as Partial<Tables>;
}

// shortcut: celá kopie je jeden zápis do localStorage (asi 5 MB, roky jídelníčku), přejít na IndexedDB, až začne hlásit `full`
function persist(): boolean {
  if (!state) return true;
  const saved: Saved = { household, members: state.members, cursor, rows: [...rows.values()] };
  try {
    window.localStorage.setItem(storageKey(state.uid), JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

function open(uid: string): void {
  let saved: Saved = { household: uid, members: [], cursor: EPOCH, rows: [] };
  const raw = window.localStorage.getItem(storageKey(uid));
  if (raw) saved = JSON.parse(raw) as Saved;
  household = saved.household;
  cursor = saved.cursor;
  rows = new Map(saved.rows.map((r) => [rowId(r.kind, r.key), r]));
  state = { ...emptyTables(), uid, members: saved.members, status: "syncing", full: false };
  publish(rebuild(KINDS));
}

function close(): void {
  rows = new Map();
  state = null;
  for (const fn of listeners) fn();
}

/** Zapíše změny najednou a vrátí funkci, která je vezme zpět. */
export function commit(changes: Change[]): () => void {
  const before = changes.map(({ kind, key }) => ({ kind, key, data: rows.get(rowId(kind, key))?.data ?? null }) as Change);
  const now = Date.now();
  for (const { kind, key, data } of changes) {
    const id = rowId(kind, key);
    rows.set(id, { kind, key, data, at: Math.max(now, (rows.get(id)?.at ?? 0) + 1), dirty: true });
  }
  const tables = rebuild(new Set(changes.map((c) => c.kind)));
  publish({ ...tables, full: !persist() });
  schedule(2000);
  return () => void commit(before);
}

// --- synchronizace ---------------------------------------------------------------

interface RemoteRow {
  scope_id: string;
  kind: string;
  key: string;
  data: Kinds[Kind] | null;
  changed_at: string;
  updated_at: string;
}

/** Sloučí řádky ze serveru a vrátí druhy, které se změnily. Vlastní novější změna zůstává. */
export function merge(local: Map<string, Row>, remote: Pick<RemoteRow, "kind" | "key" | "data" | "changed_at">[]): Set<Kind> {
  const changed = new Set<Kind>();
  for (const r of remote) {
    if (!(r.kind in SCOPES)) continue;
    const kind = r.kind as Kind;
    const id = rowId(kind, r.key);
    const mine = local.get(id);
    const at = Date.parse(r.changed_at);
    if (mine && (mine.dirty ? mine.at >= at : mine.at === at)) continue;
    if (r.data === null) {
      if (!local.delete(id)) continue;
    } else local.set(id, { kind, key: r.key, data: r.data, at });
    changed.add(kind);
  }
  return changed;
}

async function syncOnce(uid: string): Promise<void> {
  const db = await getClient();
  const check = <T>({ data, error }: { data: T; error: unknown }): T => {
    if (error) throw error;
    return data;
  };

  const home = check<string | null>(await db.rpc("genz_my_household"));
  if (!home) throw new Error("genz_signed_out");
  const members = check(await db.from("genz_household_members").select("id:user_id, nick, color").order("joined_at")) as Member[];
  if (state?.uid !== uid) return;

  const changed = new Set<Kind>();
  if (home !== household) {
    for (const [id, row] of rows) {
      if (SCOPES[row.kind] !== "household") continue;
      rows.delete(id);
      changed.add(row.kind);
    }
    household = home;
    cursor = EPOCH;
  }

  let from = new Date(Math.max(0, Date.parse(cursor) - OVERLAP)).toISOString();
  for (;;) {
    const page = check(
      await db.from("genz_records").select("scope_id, kind, key, data, changed_at, updated_at")
        .gt("updated_at", from).order("updated_at").limit(PAGE),
    ) as RemoteRow[];
    if (state?.uid !== uid) return;
    for (const kind of merge(rows, page.filter((r) => r.scope_id === uid || r.scope_id === home))) changed.add(kind);
    if (page.length) from = page[page.length - 1].updated_at;
    if (Date.parse(from) > Date.parse(cursor)) cursor = from;
    if (page.length < PAGE) break;
  }

  const sameMembers = JSON.stringify(members) === JSON.stringify(state.members);
  if (changed.size || !sameMembers) publish({ ...rebuild(changed), ...(sameMembers ? {} : { members }) });

  const dirty = [...rows.values()].filter((r) => r.dirty);
  for (let i = 0; i < dirty.length; i += BATCH) {
    const batch = dirty.slice(i, i + BATCH);
    check(
      await db.rpc("genz_push_records", {
        household: home,
        rows: batch.map((r) => ({
          scope: SCOPES[r.kind], kind: r.kind, key: r.key, data: r.data, changed_at: new Date(r.at).toISOString(),
        })),
      }),
    );
    if (state?.uid !== uid) return;
    for (const sent of batch) {
      const id = rowId(sent.kind, sent.key);
      if (rows.get(id) !== sent) continue; // mezitím se změnil znovu
      if (sent.data === null) rows.delete(id);
      else rows.set(id, { kind: sent.kind, key: sent.key, data: sent.data, at: sent.at });
    }
  }
  publish({ status: "ok", full: !persist() });
}

function describeFailure(e: unknown): SyncStatus {
  const { code = "", message = "" } = (e ?? {}) as { code?: string; message?: string };
  if (/fetch|network|load failed/i.test(message)) return "offline";
  // Tabulky nebo funkce genz_ v databázi ještě nejsou.
  if (["PGRST202", "PGRST205", "42P01", "42883"].includes(code)) return "setup";
  return "error";
}

let running: Promise<void> | null = null;
let timer: number | undefined;
let interval = 120_000;

/** Souběžná volání čekají na stejný běh. */
export function syncNow(): Promise<void> {
  const uid = state?.uid;
  if (!uid) return Promise.resolve();
  running ??= syncOnce(uid)
    .catch((e: unknown) => {
      if (state?.uid === uid) publish({ status: describeFailure(e), full: !persist() });
      throw e;
    })
    .finally(() => {
      running = null;
      schedule(interval);
    });
  return running;
}

function schedule(delay: number): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    // Chyba je vidět ve stavu synchronizace a další pokus už je naplánovaný.
    if (document.visibilityState === "visible") syncNow().catch(() => undefined);
  }, delay);
}

/** Dokud je otevřený nákupní seznam, dotazuje se častěji, ať dva lidé v obchodě nekoupí totéž. */
export function watchClosely(): () => void {
  interval = 10_000;
  schedule(0);
  return () => {
    interval = 120_000;
  };
}

export function startStore(): () => void {
  const follow = () => {
    const uid = getUser()?.id;
    if (uid === state?.uid) return;
    if (!uid) return close();
    open(uid);
    schedule(0);
  };
  const wake = () => schedule(0);
  const off = subscribeUser(follow);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  follow();
  wake();
  return () => {
    off();
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
    window.clearTimeout(timer);
  };
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const getState = (): State | null => state;
export const useStore = (): State | null => useSyncExternalStore(subscribe, getState, () => null);

// --- domácnost a účet ---------------------------------------------------------------

const PROBLEMS: Record<string, string> = {
  genz_bad_code: "Kód neplatí, požádej o nový.",
  genz_full: "Domácnost má maximum 8 lidí.",
  genz_not_member: "Tenhle člověk už v domácnosti není.",
};

/**
 * Nejdřív odešle, co čeká v telefonu, pak zavolá funkci a stáhne nový stav.
 * Bez toho by se změny psané pro starou domácnost ztratily.
 */
async function callHousehold<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    await syncNow();
    const { data, error } = await (await getClient()).rpc(fn, args);
    if (error) throw error;
    await syncNow();
    return data as T;
  } catch (e) {
    const { message = "" } = e as { message?: string };
    const status = describeFailure(e);
    throw new Error(
      PROBLEMS[message] ??
        (status === "offline" ? "Připoj se k internetu."
          : status === "setup" ? "Databáze pro tuhle appku ještě není připravená."
            : "Nepovedlo se to, zkus to znovu."),
    );
  }
}

export const createInvite = (nick: string, color: string) => callHousehold<string>("genz_invite", { nick, color });
export const joinHousehold = (invite: string, nick: string, color: string, takeStock: boolean) =>
  callHousehold<string>("genz_join", { invite, nick, color, take_stock: takeStock });
export const leaveHousehold = () => callHousehold<null>("genz_leave");
export const removeMember = (person: string) => callHousehold<null>("genz_remove", { person });

/** Smaže data appky na serveru i v telefonu. Účet zůstává, patří i MicroWins a BetterNotes. */
export async function deleteEverything(): Promise<void> {
  const uid = state?.uid;
  if (!uid) return;
  await callHousehold<null>("genz_delete_me");
  window.localStorage.removeItem(storageKey(uid));
  close();
  open(uid);
  schedule(0);
}

/** Neodeslané změny v telefonu zůstanou, ať se odhlášením neztratí. */
export async function signOutHere(): Promise<void> {
  const uid = state?.uid;
  await syncNow().catch(() => undefined);
  const unsent = [...rows.values()].some((r) => r.dirty);
  await signOut();
  if (uid && !unsent) window.localStorage.removeItem(storageKey(uid));
}

export function exportAll(): string {
  const { uid, members, status: _status, full: _full, ...tables } = state ?? ({} as State);
  return JSON.stringify({ exported: new Date().toISOString(), email: getUser()?.email, uid, members, ...tables }, null, 2);
}
