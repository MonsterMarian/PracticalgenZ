# AgentMEMORY — practic GenZ

Aktualizováno: 2026-12-10 11:45

## Cíl repa
Android appka pro „broke“ studenty a lidi na začátku kariéry. Tři funkce:
1. Skener čárových kódů → virtuální lednice (kolik čeho zbývá) → recepty z toho, co je doma.
2. Nákupní seznam z obrázků (dlaždice s fotkami výrobků místo textu).
3. Výživa: progress bary se „sweet spotem“ pro energii, makra, vitamíny, minerály; personalizované.
Společná smyčka: sken → lednice → sním celé/část (např. 0,5) → posun barů → zbytek pro recepty → co dojde, na seznam.

## Stav a jak spustit
Fáze 0 (plánování). Žádný kód.
Repo: https://github.com/MonsterMarian/PracticalgenZ (větev `main`; autor commitů nastaven lokálně MonsterMarian, jako v MW).
**Hlavní dokument: `docs/navrh/` (verze 2, rozdělená po funkcích, README = přehled + MVP + fáze).** Stará verze `docs/specs/...` smazána (je v historii).
Seznam konkurence: `docs/podobne-aplikace.md`.

## Hotovo
- Dva kola otázek, specifikace v1, pak v2 do hloubky (postupy krok za krokem, okrajové případy, data, konflikty), protože uživatel řekl, že v1 „není domyšlená“ (např. měnící se ceny).

## Rozpracováno
- Uživatel má odpovědět na 5 otázek v `docs/navrh/99-otevrene-otazky.md` a schválit návrh.

## Další kroky
1. Zapracovat odpovědi na otázky 1–5 (historie lednice v domácnosti, sdílení cen mezi všemi, kdo opravuje výrobky, push notifikace, týdenní bary Hlídat).
2. Fáze 1: rešerše konkurence a ověření všech značek **[F1]** v `docs/navrh/`.

## Rozhodnutí a poznámky
- Osobní projekt, programují AI agenti (Claude + jiná AI). Jen **Android**, jen **CZ**. Provoz zdarma (AI službu řeší uživatel později).
- Uživatel chce plán **detailní** — postupy krok za krokem, okrajové případy, jak se data mění v čase. Povrchní seznam funkcí nestačí.
- **DB + přihlášení [U]:** sdílený Supabase projekt s MicroWins (MW) a BetterNotes (BN): `mgxbvayypbrrbdzurgcj`. MW = `C:\Users\mvystavel\Grav-Projekty\Android\MicroWins`, BN = `...\Android\BetterNotes`. E-mail + heslo, Confirm email vypnuté, žádný Google login. Vzory: `MicroWins/DATABAZE.md`, `src/lib/account.ts`, `src/lib/sync*.ts`, `supabase/schema.sql`.
- Pasti sdíleného projektu: jen tabulky `genz_` (existují `records`, `profiles` (MW), `notes_outbox` (BN), `tabulky`/`udalosti`/`prikazy` (SlaveMobil)); free limity sdílí všechny appky; tajný klíč nikdy do repa.
- Klíčová rozhodnutí v2 (návrh agenta): zásoba „zbývá“ = součet pohybů (aby offline ubrání dvou lidí nepřepsala jedno druhé); ceny jen přibývají (historie, stáří, akce zvlášť, kontrola překlepu ±50 %); `genz_records` se `scope` user/household (vzor MW records); bary startují na 100 % „zatím odhad“; nezapsané dny se doplní osobním průměrem; strop zásoby u vitamínů rozpustných ve vodě; bezpečnost proti poruchám příjmu potravy (spodní hranice energie, Skrýt kalorie).
- **Kvalita potravin [U]** (`docs/navrh/10-kvalita-potravin.md`): nejen kalorie — pivo vs. chleba. Skóre 0–100 = 0,6 Nutri-Score (počítaný sami) + 0,2 NOVA + 0,2 éčka, se stropy (alkohol 15, zpracované maso 40, trans tuky 30, energ. nápoj 30). Každý důvod má účinek, sílu důkazů a zdroj; texty předem napsané (ne AI za běhu). Skóre stejné pro všechny, osobní je jen „Pro tebe“. Tón přímý, ale podložený (právní riziko jako Yuka vs. uzenáři).
- Technologie (návrh agenta, podle MW/BN): Next.js statický export + Capacitor + OTA. Všechny nativní pluginy (ML Kit, kamera, lokální i push notifikace, Health Connect?) musí být v první APK — OTA je nedoručí.
- Fáze 1 „kopírování konkurence“ = přebírat nápady a UX, ne kód/grafiku/texty.

## Log
- 2026-12-10 10:43 — zadání nápadu + odpovědi na 10 otázek → založena paměť s rozhodnutími.
- 2026-12-10 10:56 — odpovědi na domácnost/ceny/model zásob → specifikace v1.
- 2026-12-10 11:03 — „přihlášení přes DB z MW a BN“ + „seznam podobných appek“ → spec na sdílený Supabase; docs/podobne-aplikace.md.
- 2026-12-10 11:45 — „kvalita produktu (pivo vs chleba) + odůvodnění a účinky“ → nový 10-kvalita-potravin.md, napojeno do 02/03/04/05/07/08/09, otázka 5 (týdenní bary Hlídat).
- 2026-12-10 11:41 — repo PracticalgenZ připojeno; „plán není domyšlený, např. měnící se ceny“ → návrh v2 v docs/navrh/ (10 souborů), v1 smazána.
