# 09 — Data, přístupová práva a synchronizace

## Sdílený Supabase projekt **[U]**
- Projekt `mgxbvayypbrrbdzurgcj` (Frankfurt), stejný jako MicroWins (MW) a BetterNotes (BN).
- **Přihlášení:** e-mail a heslo, **Confirm email vypnuté** (už nastavené kvůli MW). Bez Google loginu, protože ten potřebuje nativní deep link. Daň: obnova zapomenutého hesla jen ručně v dashboardu.
- **Klíče:** veřejný `sb_publishable_…` smí do repa. Tajný `sb_secret_…` a heslo k databázi **nikdy**, protože repo i OTA balíky jsou veřejné.
- **Tabulky jsou jen s předponou `genz_`.** Existující tabulky jiných appek se nemění ani nepoužívají: `records`, `profiles` (MW), `notes_outbox` (BN), `tabulky`, `udalosti`, `prikazy` (SlaveMobil).
- **Bezplatné limity sdílí všechny appky** (500 MB databáze, 1 GB úložiště souborů, uspání po týdnu nečinnosti):
  - fotky se před nahráním zmenší na 800 px (WebP);
  - účtenky se po přečtení mažou;
  - startovní sady (obecné potraviny, recepty, tabulka přídatných látek, knihovna důvodů kvality) jsou **přibalené v appce**, ne v databázi **[A]**. Hodnocení kvality se počítá v telefonu a neukládá se.
- **Schéma** bude v `supabase/schema.sql` tohoto repa a spustí se v SQL Editoru stejně jako u MW.

## Tři druhy dat
| Druh | Kdo vidí | Kde žije | Synchronizace |
|---|---|---|---|
| **Osobní** (profil, zdraví, záznamy jídla, váha, krevní testy, doplňky, Moje jídla, nastavení) | jen vlastník | telefon + `genz_records` (rozsah *user*) | offline napřed, vzor MW |
| **Domácnost** (zásoby, pohyby, seznam, vlastní recepty, základní zásoby, vybavení, nastavení domácnosti, ceny domácnosti) | členové domácnosti | telefon + `genz_records` (rozsah *household*) | offline napřed, vzor MW |
| **Sdílené katalogy** (výrobky, historie výrobků, ceny sdílené mezi všemi [?], paměť zkratek z účtenek) | všichni přihlášení (čtení) | běžné tabulky | čtení s mezipamětí v telefonu, zápis přes funkce s kontrolou |

## Tabulky **[A]**
### `genz_records` — osobní a domácí data (převzatý vzor `records` z MW)
```sql
create table public.genz_records (
  scope      text        not null,  -- 'user' | 'household'
  scope_id   uuid        not null,  -- user_id nebo household_id
  kind       text        not null,  -- 'profile' | 'health' | 'eat' | 'stock' | 'move' | 'shop' | 'recipe' | …
  key        text        not null,  -- id záznamu (uuid z telefonu)
  data       jsonb,                 -- null = smazaný (náhrobek)
  changed_at timestamptz not null,  -- čas změny v telefonu, rozhoduje konflikty
  updated_at timestamptz not null default now(),  -- čas příchodu, kurzor stahování (trigger)
  device_id  text,
  author_id  uuid        not null default auth.uid(),
  primary key (scope, scope_id, kind, key)
);
```
**Proč jedna tabulka s JSONem:** stejné důvody jako v MW (`MicroWins/DATABAZE.md`, kap. 3). Model se bude často měnit, offline záznamy chodí v libovolném pořadí a jeden synchronizační kód stačí na všechno. Rozdíl proti MW je jen sloupec `scope`, protože domácnost sdílí data víc lidí.

**RLS (kdo vidí který řádek):**
- `scope = 'user'` → `scope_id = auth.uid()`;
- `scope = 'household'` → uživatel je členem domácnosti `scope_id` (podle `genz_household_members`).
- **Zdravotní údaje** (`kind = 'health'`, včetně krevních testů a váhy) smějí existovat **jen** se `scope = 'user'`. Hlídá to podmínka přímo v databázi.

### Domácnost
- **`genz_households`:** id, název, nastavení výchozího Moje/Společné, created_at.
- **`genz_household_members`:** household_id, user_id, přezdívka, barva, joined_at. Unikátní user_id = každý je jen v jedné domácnosti.
- **`genz_invites`:** kód, household_id, platí do. Připojení přes funkci `genz_join(kód)`, která ověří platnost a limit 8 členů.
- **Odchod a odebrání** přes funkci `genz_leave()` / `genz_remove(user)`, která zároveň přesune „Moje“ zásoby ([01](01-ucty-a-domacnost.md)).

### Sdílené katalogy
- **`genz_products`:** EAN, název, značka, balení, kusy, výživa (jsonb se zdrojem u každé hodnoty), id obecné potraviny, oddělení, fotka, `version`.
- **`genz_product_history`:** kdo, kdy, stará a nová verze. **Zápis jen přes funkci `genz_edit_product`**, která kontroluje fyzikální meze a denní limit oprav.
- **`genz_prices`:** výrobek/obecná potravina, obchod, cena, balení, datum, druh, platnost akce, zdroj, household_id, author_id. Čtení podle odpovědi na otázku 2 ([99](99-otevrene-otazky.md)). Při sdílení mezi všemi se ven posílá **pohled bez author_id a household_id**.
- **`genz_receipt_aliases`** (po MVP): obchod, text řádku → výrobek.

### Úložiště souborů
- **`genz-product-photos`:** veřejné čtení, zápis přihlášených.
- **`genz-receipts`:** soukromé, smaže se po přečtení.

## Offline napřed (vzor MW)
- **Pravda pro obrazovku je v telefonu.** Všechny výpočty (zbývá v lednici, model zásob, ceny receptů, řazení) běží v telefonu. Databáze jen drží data.
- **Deník změn:** co se změnilo a kdy → fronta → `genz_push_records` (podmínka „starší nepřepíše novější“, jako `push_records` v MW).
- **Stahování:** podle `updated_at` od posledního kurzoru, pro rozsah *user* i pro domácnost.
- **Kdy se synchronizuje:** po startu, po návratu do appky, 2 s po změně, po obnovení signálu a každé 2 minuty, dokud je appka vidět. Stejně jako MW.
- **Kód:** převzít `MicroWins/src/lib/sync.ts`, `sync-engine.ts`, `sync-runtime.ts`, `account.ts` a upravit pro `scope`. Nepsat nově **[A]**.

## Konflikty
| Data | Pravidlo |
|---|---|
| **Pohyby v lednici** (`move`) | nikdy se nemění, jen přibývají → žádný konflikt; zbývá = součet ([03](03-lednice.md)) |
| Zásoba (místo, Moje/Společné, datum spotřeby) | po záznamech vyhrává novější změna |
| Položka seznamu | novější změna; dvě stejné položky se sloučí při zobrazení ([05](05-nakupni-seznam.md)) |
| Záznamy jídla | jen jeden autor (vlastník) → novější změna |
| Výrobky v katalogu | `version`: oprava nad starou verzí se odmítne a appka nabídne sloučení |
| Ceny | jen přibývají → žádný konflikt |

## Nativní části (musí být v APK od první verze)
Živá aktualizace (OTA) doručí jen JavaScript. Nové APK nejde nainstalovat přes staré kvůli podpisovému klíči, viz `MicroWins/ANDROID.md`. Proto musí být v první APK všechny nativní pluginy, které appka kdy bude potřebovat:
- čtení čárových kódů (ML Kit);
- kamera a fotky (účtenky a fotka jídla až po MVP, ale plugin hned);
- lokální notifikace (končí spotřeba);
- push notifikace (Firebase Cloud Messaging). V MVP se nepoužívá, ale plugin musí být v APK hned. Novinky v domácnosti se v MVP ukazují jen v appce, viz [99](99-otevrene-otazky.md), otázka 4;
- vibrace;
- sdílení a soubory (export dat);
- Health Connect (hodinky, budoucnost) **[F1: jestli ho jde přidat bez nového APK; když ne, přidat hned]**.

## Mazání a export (GDPR)
- **Smazání účtu:** smaže řádky `scope = 'user'` a „Moje“ zásoby. Ceny a výrobky se anonymizují (author_id → null).
- **Export:** všechna osobní data a data domácnosti do souboru JSON z Profilu.
- **Souhlas se zpracováním zdravotních údajů** se uloží s datem. Odvolání smaže kind `health`.

## Testy (povinné u logiky)
Automatické testy musí mít:
- model zásob a doplňování nezapsaných dnů;
- výpočet energie a spodní hranice;
- učení z váhy;
- cenu za gram a ceny receptů;
- kontrolu překlepů v cenách;
- zbývá = součet pohybů;
- párování receptu na lednici a řazení;
- čtení váhových kódů 20–29;
- slučování seznamu;
- hodnocení kvality: převod Nutri-Score, NOVA, odečty éček, stropy (pivo, nealko pivo, šunka, voda) a výběr důvodů;
- přesun „Moje“ zásob při odchodu z domácnosti.
