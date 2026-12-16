-- Practic GenZ: schéma ve sdíleném projektu s MicroWins a BetterNotes.
-- Supabase → SQL Editor → vložit celé → Run. Jde pustit i opakovaně.
-- Zakládá jen věci s předponou genz_, cizích tabulek se nedotýká.

-- --- tabulky ------------------------------------------------------------------

create table if not exists public.genz_households (
  id         uuid        primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- Primární klíč na user_id: každý je právě v jedné domácnosti.
create table if not exists public.genz_household_members (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  household_id uuid        not null references public.genz_households (id) on delete cascade,
  nick         text        not null check (char_length(nick) between 1 and 30),
  color        text        not null check (color ~ '^#[0-9a-f]{6}$'),
  joined_at    timestamptz not null default now()
);
create index if not exists genz_members_household on public.genz_household_members (household_id);

-- Jeden kód na domácnost: nový ten starý přepíše.
create table if not exists public.genz_invites (
  household_id uuid        primary key references public.genz_households (id) on delete cascade,
  code         text        not null unique,
  expires_at   timestamptz not null
);

create table if not exists public.genz_records (
  scope      text        not null check (scope in ('user', 'household')),
  scope_id   uuid        not null,
  kind       text        not null,
  key        text        not null,
  data       jsonb,                              -- null = smazaný (náhrobek)
  changed_at timestamptz not null,               -- čas v telefonu, rozhoduje konflikty
  updated_at timestamptz not null default now(), -- čas na serveru, kurzor stahování
  author_id  uuid        default auth.uid() references auth.users (id) on delete set null,
  primary key (scope, scope_id, kind, key),
  -- Zdraví ani jídelníček se do domácnosti nedostanou ani chybou v appce.
  constraint genz_private_kinds check (
    (scope = 'user') = (kind in ('health', 'eat', 'weight', 'supplement', 'meal', 'settings', 'day'))
  )
);
create index if not exists genz_records_pull on public.genz_records (scope, scope_id, updated_at);

create or replace function public.genz_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists genz_touch on public.genz_records;
create trigger genz_touch before insert or update on public.genz_records
  for each row execute function public.genz_touch();

-- --- práva ----------------------------------------------------------------------

-- Moje domácnost. Kdo ještě nikoho nepozval, nemá řádek a domácností je mu vlastní id.
-- Kdo z domácnosti odešel, řádek má vždy (genz_move_out), takže se ke starému id nevrátí.
create or replace function public.genz_my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select household_id from public.genz_household_members where user_id = auth.uid()),
    auth.uid())
$$;

alter table public.genz_households enable row level security;
alter table public.genz_household_members enable row level security;
alter table public.genz_invites enable row level security;
alter table public.genz_records enable row level security;

-- Domácnosti a pozvánky nemají žádnou policy: sahají na ně jen funkce níž.
drop policy if exists "spolubydlici" on public.genz_household_members;
create policy "spolubydlici" on public.genz_household_members
  for select to authenticated using (household_id = public.genz_my_household());

drop policy if exists "vlastni a domaci" on public.genz_records;
create policy "vlastni a domaci" on public.genz_records
  for all to authenticated
  using (
    (scope = 'user' and scope_id = (select auth.uid()))
    or (scope = 'household' and scope_id = (select public.genz_my_household())))
  with check (
    (scope = 'user' and scope_id = (select auth.uid()))
    or (scope = 'household' and scope_id = (select public.genz_my_household())));

-- --- synchronizace ----------------------------------------------------------------

-- `household` je domácnost, pro kterou telefon změny psal. Když mezitím platí jiná,
-- odmítne se celá dávka, ať se zásoby neobjeví v cizí lednici.
create or replace function public.genz_push_records(rows jsonb, household uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if household is distinct from public.genz_my_household() then
    raise exception 'genz_household_changed';
  end if;
  insert into public.genz_records (scope, scope_id, kind, key, data, changed_at)
  select r.scope,
         case r.scope when 'user' then auth.uid() else household end,
         r.kind, r.key, nullif(r.data, 'null'::jsonb),
         -- Hodiny napřed by jinak navždy přebíjely změny ostatních.
         least(r.changed_at, now() + interval '5 minutes')
  from jsonb_to_recordset(rows) as r (scope text, kind text, key text, data jsonb, changed_at timestamptz)
  on conflict (scope, scope_id, kind, key) do update
    set data = excluded.data, changed_at = excluded.changed_at, author_id = auth.uid()
    where public.genz_records.changed_at < excluded.changed_at;
end $$;

-- --- domácnost ----------------------------------------------------------------------

-- Přestěhuje zásoby člověka i s jejich pohyby a výrobky. Ve staré domácnosti po nich
-- zůstanou náhrobky, jinak by je ostatním telefonům nikdo nesmazal.
create or replace function public.genz_move_stock(source uuid, target uuid, person uuid, everything boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  moved text[];
begin
  select array_agg(key) into moved from public.genz_records
  where scope = 'household' and scope_id = source and kind = 'stock' and data is not null
    and (everything or data ->> 'owner' = person::text);
  if moved is null then return; end if;

  insert into public.genz_records (scope, scope_id, kind, key, data, changed_at, author_id)
  select 'household', target, r.kind, r.key,
         case r.kind when 'stock' then r.data || jsonb_build_object('owner', person) else r.data end,
         now(), r.author_id
  from public.genz_records r
  where r.scope = 'household' and r.scope_id = source and r.data is not null
    and ((r.kind = 'stock' and r.key = any (moved))
      or (r.kind = 'move' and r.data ->> 'stock' = any (moved))
      or (r.kind = 'product' and r.key in (
            select s.data ->> 'product' from public.genz_records s
            where s.scope = 'household' and s.scope_id = source and s.kind = 'stock' and s.key = any (moved))))
  on conflict do nothing;

  update public.genz_records set data = null, changed_at = now()
  where scope = 'household' and scope_id = source and data is not null
    and ((kind = 'stock' and key = any (moved)) or (kind = 'move' and data ->> 'stock' = any (moved)));
end $$;

-- Po odchodu posledního člena domácnost zanikne i se záznamy.
create or replace function public.genz_drop_if_empty(household uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.genz_household_members where household_id = household) then return; end if;
  delete from public.genz_records where scope = 'household' and scope_id = household;
  delete from public.genz_households where id = household;
end $$;

-- Odstěhuje člověka do nové domácnosti o jednom členu. „Moje“ zásoby jdou s ním.
create or replace function public.genz_move_out(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  source uuid;
  target uuid;
begin
  select household_id into source from public.genz_household_members where user_id = person for update;
  if source is null then return; end if;
  insert into public.genz_households default values returning id into target;
  update public.genz_household_members set household_id = target, joined_at = now() where user_id = person;
  perform public.genz_move_stock(source, target, person, false);
  perform public.genz_drop_if_empty(source);
end $$;

-- Vrátí kód pozvánky; domácnost založí, pokud ještě není. Id zůstává stejné, takže data neputují.
create or replace function public.genz_invite(nick text, color text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 znaků bez 0/O a 1/I
  home     uuid := public.genz_my_household();
  bytes    bytea := uuid_send(gen_random_uuid());
  fresh    text := '';
begin
  if auth.uid() is null then raise exception 'genz_signed_out'; end if;
  insert into public.genz_households (id) values (home) on conflict do nothing;
  insert into public.genz_household_members (user_id, household_id, nick, color)
  values (auth.uid(), home, nick, color)
  on conflict (user_id) do update set nick = excluded.nick, color = excluded.color;
  for i in 0..5 loop
    fresh := fresh || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  insert into public.genz_invites (household_id, code, expires_at)
  values (home, fresh, now() + interval '48 hours')
  on conflict (household_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return fresh;
end $$;

create or replace function public.genz_join(invite text, nick text, color text, take_stock boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  source uuid := public.genz_my_household();
  target uuid;
  alone  boolean;
begin
  if auth.uid() is null then raise exception 'genz_signed_out'; end if;
  select h.id into target
  from public.genz_invites i join public.genz_households h on h.id = i.household_id
  where i.code = upper(trim(invite)) and i.expires_at > now()
  for update of h; -- zámek, ať se přes strop nepřipojí dva naráz
  if target is null then raise exception 'genz_bad_code'; end if;
  if target = source then return target; end if;
  if (select count(*) from public.genz_household_members where household_id = target) >= 8 then
    raise exception 'genz_full';
  end if;

  alone := not exists (
    select 1 from public.genz_household_members where household_id = source and user_id <> auth.uid());
  insert into public.genz_household_members (user_id, household_id, nick, color)
  values (auth.uid(), target, nick, color)
  on conflict (user_id) do update
    set household_id = excluded.household_id, nick = excluded.nick, color = excluded.color, joined_at = now();
  if take_stock or not alone then
    perform public.genz_move_stock(source, target, auth.uid(), alone);
  end if;
  perform public.genz_drop_if_empty(source);
  return target;
end $$;

create or replace function public.genz_leave() returns void
language sql security definer set search_path = '' as $$ select public.genz_move_out(auth.uid()) $$;

create or replace function public.genz_remove(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.genz_household_members
    where user_id = person and household_id = public.genz_my_household()) then
    raise exception 'genz_not_member';
  end if;
  perform public.genz_move_out(person);
end $$;

-- Smaže data z téhle appky. Účet zůstává, používá ho i MicroWins a BetterNotes.
create or replace function public.genz_delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare
  home uuid := public.genz_my_household();
begin
  if auth.uid() is null then raise exception 'genz_signed_out'; end if;
  perform public.genz_move_out(auth.uid());
  delete from public.genz_records where scope = 'user' and scope_id = auth.uid();
  delete from public.genz_records where scope = 'household' and scope_id = public.genz_my_household();
  delete from public.genz_households where id = public.genz_my_household();
  update public.genz_records set author_id = null where author_id = auth.uid();
end $$;

-- Pomocné funkce nekontrolují, kdo volá, takže je zvenku volat nejde.
revoke execute on function
  public.genz_move_stock(uuid, uuid, uuid, boolean),
  public.genz_drop_if_empty(uuid),
  public.genz_move_out(uuid),
  public.genz_touch()
from public, anon, authenticated;

revoke execute on function
  public.genz_my_household(), public.genz_push_records(jsonb, uuid), public.genz_invite(text, text),
  public.genz_join(text, text, text, boolean), public.genz_leave(), public.genz_remove(uuid), public.genz_delete_me()
from public, anon;
grant execute on function
  public.genz_my_household(), public.genz_push_records(jsonb, uuid), public.genz_invite(text, text),
  public.genz_join(text, text, text, boolean), public.genz_leave(), public.genz_remove(uuid), public.genz_delete_me()
to authenticated;
