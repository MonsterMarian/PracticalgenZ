import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";

const SCHEMA = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const ANNA = "00000000-0000-4000-8000-00000000000a";
const PETR = "00000000-0000-4000-8000-00000000000b";
const EVA = "00000000-0000-4000-8000-00000000000c";

let db: PGlite;

beforeEach(async () => {
  db = new PGlite();
  // To, co v Supabase už je: role, auth.users, auth.uid() a výchozí práva na public.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${ANNA}'), ('${PETR}'), ('${EVA}');
  `);
  await db.exec(SCHEMA);
  await db.exec(SCHEMA); // musí jít pustit i podruhé
});

async function as<T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`reset role; select set_config('test.uid', '${user}', false); set role ${user ? "authenticated" : "anon"};`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}

const home = async (user: string) => (await as<{ id: string }>(user, "select genz_my_household() as id"))[0].id;

async function push(user: string, rows: object[], household?: string) {
  const full = rows.map((r) => ({ scope: "household", changed_at: "2026-12-16T10:00:00Z", ...r }));
  await as(user, "select genz_push_records($1::jsonb, $2)", [JSON.stringify(full), household ?? (await home(user))]);
}

const keys = async (user: string, kind: string) =>
  (await as<{ key: string }>(user, "select key from genz_records where kind = $1 and data is not null order by key", [kind])).map((r) => r.key);

async function invite(user: string) {
  return (await as<{ code: string }>(user, "select genz_invite('Anna', '#ff0000') as code"))[0].code;
}
const join = (user: string, code: string, take = false) =>
  as(user, "select genz_join($1, 'Petr', '#00ff00', $2)", [code, take]);

describe("soukromí", () => {
  it("jídelníček vidí jen vlastník, lednici celá domácnost, cizí nic", async () => {
    await push(ANNA, [
      { scope: "user", kind: "eat", key: "e1", data: { name: "pizza" } },
      { kind: "stock", key: "s1", data: { owner: null } },
    ]);
    await join(PETR, await invite(ANNA));
    expect(await keys(PETR, "stock")).toEqual(["s1"]);
    expect(await keys(PETR, "eat")).toEqual([]);
    expect(await keys(ANNA, "eat")).toEqual(["e1"]);
    expect(await keys(EVA, "stock")).toEqual([]);
    expect(await as(EVA, "select * from genz_household_members")).toEqual([]);
    expect(await as(PETR, "select * from genz_invites")).toEqual([]);
  });

  it("databáze odmítne zdravotní údaj v domácnosti a zápis do cizího rozsahu", async () => {
    await expect(push(ANNA, [{ kind: "health", key: "profile", data: {} }])).rejects.toThrow(/genz_private_kinds/);
    await expect(
      as(EVA, "insert into genz_records (scope, scope_id, kind, key, changed_at) values ('household', $1, 'stock', 'x', now())", [ANNA]),
    ).rejects.toThrow(/row-level security/);
  });

  it("pomocné funkce nejdou volat zvenku a bez přihlášení nejde nic", async () => {
    for (const call of [`genz_move_out('${ANNA}')`, `genz_drop_if_empty('${ANNA}')`, `genz_move_stock('${ANNA}','${EVA}','${EVA}',true)`]) {
      await expect(as(EVA, `select ${call}`)).rejects.toThrow(/permission denied/);
    }
    await expect(as("", "select genz_invite('x', '#ffffff')")).rejects.toThrow(/permission denied/);
    expect(await as("", "select * from genz_records")).toEqual([]);
  });
});

describe("synchronizace", () => {
  it("starší změna novější nepřepíše a smazání je náhrobek", async () => {
    await push(ANNA, [{ kind: "shop", key: "a", data: { n: 2 }, changed_at: "2026-12-16T12:00:00Z" }]);
    await push(ANNA, [{ kind: "shop", key: "a", data: { n: 1 }, changed_at: "2026-12-16T11:00:00Z" }]);
    expect(await as(ANNA, "select data from genz_records")).toEqual([{ data: { n: 2 } }]);
    await push(ANNA, [{ kind: "shop", key: "a", data: null, changed_at: "2026-12-16T13:00:00Z" }]);
    expect(await as(ANNA, "select data from genz_records")).toEqual([{ data: null }]);
  });

  it("odmítne změny psané pro domácnost, ve které už člověk není", async () => {
    const before = await home(PETR);
    await join(PETR, await invite(ANNA));
    await expect(push(PETR, [{ kind: "stock", key: "x", data: {} }], before)).rejects.toThrow(/genz_household_changed/);
  });
});

describe("domácnost", () => {
  it("připojení vezme zásoby s sebou jako Moje, jinak zaniknou", async () => {
    await push(PETR, [
      { kind: "stock", key: "p1", data: { owner: null, product: "859" } },
      { kind: "move", key: "m1", data: { stock: "p1", g: -50 } },
      { kind: "product", key: "859", data: { name: "Šunka" } },
      { kind: "shop", key: "n1", data: {} },
    ]);
    const code = await invite(ANNA);
    await join(PETR, code, true);
    expect(await keys(ANNA, "stock")).toEqual(["p1"]);
    expect(await keys(ANNA, "move")).toEqual(["m1"]);
    expect(await keys(ANNA, "product")).toEqual(["859"]);
    expect(await keys(ANNA, "shop")).toEqual([]);
    expect(await as(ANNA, "select data ->> 'owner' as owner from genz_records where kind = 'stock'")).toEqual([{ owner: PETR }]);

    await push(EVA, [{ kind: "stock", key: "e1", data: { owner: null } }]);
    await join(EVA, code, false);
    expect(await keys(ANNA, "stock")).toEqual(["p1"]);
  });

  it("odcházející si odnese jen Moje a ke staré lednici už nemůže", async () => {
    await push(ANNA, [{ kind: "stock", key: "spolecne", data: { owner: null } }]);
    await join(PETR, await invite(ANNA));
    await push(PETR, [{ kind: "stock", key: "petrovo", data: { owner: PETR } }]);
    // Odchází zakladatelka, jejíž id domácnost nese.
    await as(ANNA, "select genz_leave()");
    expect(await home(ANNA)).not.toBe(ANNA);
    expect(await keys(ANNA, "stock")).toEqual([]);
    expect(await keys(PETR, "stock")).toEqual(["petrovo", "spolecne"]);
    await as(PETR, "select genz_leave()");
    expect(await keys(PETR, "stock")).toEqual(["petrovo"]);
    expect((await db.query("select 1 from genz_households")).rows).toHaveLength(2);
  });

  it("po odchodu zůstane ostatním náhrobek odnesené zásoby", async () => {
    await join(PETR, await invite(ANNA));
    await push(PETR, [{ kind: "stock", key: "petrovo", data: { owner: PETR } }]);
    await as(ANNA, "select genz_remove($1)", [PETR]);
    expect(await as(ANNA, "select key, data from genz_records")).toEqual([{ key: "petrovo", data: null }]);
    await expect(as(EVA, "select genz_remove($1)", [ANNA])).rejects.toThrow(/genz_not_member/);
  });

  it("neplatný, prošlý a přeplněný kód neprojde", async () => {
    const code = await invite(ANNA);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    await expect(join(PETR, "XXXXXX")).rejects.toThrow(/genz_bad_code/);
    await db.exec("update genz_invites set expires_at = now() - interval '1 minute'");
    await expect(join(PETR, code)).rejects.toThrow(/genz_bad_code/);
    const fresh = await invite(ANNA);
    for (let i = 1; i < 8; i++) {
      const id = `00000000-0000-4000-8000-0000000001${i}0`;
      await db.query("insert into auth.users values ($1)", [id]);
      await join(id, fresh.toLowerCase());
    }
    await expect(join(PETR, fresh)).rejects.toThrow(/genz_full/);
  });

  it("smazání dat nechá společné zásoby ostatním", async () => {
    await push(ANNA, [
      { scope: "user", kind: "health", key: "profile", data: { weight: 60 } },
      { kind: "stock", key: "spolecne", data: { owner: null } },
      { kind: "stock", key: "annino", data: { owner: ANNA } },
    ]);
    await join(PETR, await invite(ANNA));
    await as(ANNA, "select genz_delete_me()");
    expect(await keys(PETR, "stock")).toEqual(["spolecne"]);
    expect((await db.query("select 1 from genz_records where scope = 'user' or author_id = $1", [ANNA])).rows).toEqual([]);
  });
});
