import type { SupabaseClient } from "@supabase/supabase-js";

/** Sdílený projekt s MicroWins a BetterNotes. Klíč je veřejný, data hlídá RLS. */
const SUPABASE_URL = "https://mgxbvayypbrrbdzurgcj.supabase.co";
const SUPABASE_KEY = "sb_publishable_ejAce0IsaPlrg8CyrzsePQ_LrDDn4ll";
const AUTH_STORAGE_KEY = "practicalgenz:auth";

export const PASSWORD_MIN = 6;

export interface User {
  id: string;
  email: string;
}

let user: User | null | undefined;
const listeners = new Set<() => void>();

function setUser(next: User | null): void {
  const current = getUser();
  if (current?.id === next?.id && current?.email === next?.email) return;
  user = next;
  for (const fn of listeners) fn();
}

/**
 * Supabase nechává přihlášení v úložišti i bez sítě a maže ho, až když ho
 * odmítne server. Čtení odsud proto funguje hned po startu a offline.
 */
function storedUser(): User | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    const stored = raw ? (JSON.parse(raw) as { user?: { id?: unknown; email?: unknown } }).user : null;
    if (typeof stored?.id !== "string") return null;
    return { id: stored.id, email: typeof stored.email === "string" ? stored.email : "" };
  } catch {
    return null;
  }
}

/** `null` = nikdo není přihlášený. */
export function getUser(): User | null {
  if (user === undefined) user = storedUser();
  return user;
}

export function subscribeUser(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let client: Promise<SupabaseClient> | null = null;

export function getClient(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) => {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storageKey: AUTH_STORAGE_KEY, detectSessionInUrl: false },
    });
    supabase.auth.onAuthStateChange((event, session) => {
      if (session) setUser({ id: session.user.id, email: session.user.email ?? "" });
      else if (event === "SIGNED_OUT") setUser(null);
    });
    return supabase;
  });
  return client;
}

/** Vrací text chyby, nebo `null`, když se to povedlo. */
export async function authenticate(
  mode: "signin" | "signup",
  email: string,
  password: string,
): Promise<string | null> {
  try {
    const { auth } = await getClient();
    const credentials = { email: email.trim().toLowerCase(), password };
    const { data, error } =
      mode === "signup" ? await auth.signUp(credentials) : await auth.signInWithPassword(credentials);
    if (error) return describeAuthError(error);
    return data.session ? null : "Účet čeká na potvrzení. Mrkni do e-mailu.";
  } catch (e) {
    return describeAuthError(e);
  }
}

/**
 * `local`: výchozí odhlášení zruší všechna přihlášení účtu, takže by vyhodilo
 * i MicroWins a BetterNotes.
 */
export async function signOut(): Promise<void> {
  const { auth } = await getClient();
  const { error } = await auth.signOut({ scope: "local" });
  // Bez sítě nechá Supabase přihlášení v úložišti.
  if (error) window.localStorage.removeItem(AUTH_STORAGE_KEY);
  setUser(null);
}

function describeAuthError(error: unknown): string {
  const { code, status, message = "" } = error as { code?: string; status?: number; message?: string };
  if (code === "invalid_credentials") return "E-mail nebo heslo nesedí.";
  if (code === "user_already_exists" || code === "email_exists") return "Účet s tímhle e-mailem už existuje. Přihlas se.";
  if (code === "weak_password") return "Heslo je moc slabé.";
  if (code === "email_address_invalid" || code === "validation_failed") return "Tahle adresa nevypadá platně.";
  if (status === 429) return "Moc pokusů za sebou. Zkus to za chvíli.";
  if (/fetch|network|load failed/i.test(message)) return "Nejde se spojit. Zkontroluj připojení.";
  return message || "Něco se nepovedlo. Zkus to znovu.";
}
