# AgentMEMORY — practic GenZ

Aktualizováno: 2026-12-10 11:03

## Cíl repa
Android appka pro „broke“ studenty a lidi na začátku kariéry. Tři funkce:
1. Skener čárových kódů → virtuální lednice (kolik čeho zbývá) → recepty z toho, co je doma.
2. Nákupní seznam z obrázků (dlaždice s fotkami výrobků místo textu).
3. Výživa: progress bary se „sweet spotem“ pro energii, makra, vitamíny, minerály; personalizované.
Společná smyčka: sken → lednice → sním celé/část (např. 0,5) → posun barů → zbytek pro recepty → co dojde, na seznam.

## Stav a jak spustit
Fáze 0 (plánování). Žádný kód. Složka zatím **není git repo** (čeká se na rozhodnutí uživatele, zda založit + kam pushovat).
Hlavní dokument: `docs/specs/2026-12-10-navrh-aplikace.md` — kompletní návrh, čeká na schválení uživatelem.

## Hotovo
- Dvě kola otázek zodpovězena, specifikace sepsána a zkontrolována očima programátora (agent sám, bez subagenta).

## Rozpracováno
- Schválení specifikace uživatelem.

## Další kroky
1. Schválení specifikace (+ otevřená otázka: sdílet ceny mezi všemi uživateli, nebo jen v domácnosti).
2. Založit git repo, pokud uživatel chce.
3. Fáze 1: rešerše konkurence a datových zdrojů (seznam a co ověřit je v kap. 10 a značky [ověřit ve fázi 1] ve specifikaci).

## Rozhodnutí a poznámky
- Osobní projekt, programují AI agenti (Claude + jiná AI). Jen **Android**, jen **CZ**. Provoz zdarma (AI službu řeší uživatel později).
- Domácnost: sdílená lednice a seznam, položka má příznak Společné/Moje (výchozí podle nastavení domácnosti); bary a zdraví soukromé.
- Bary = **model zásob v těle** (exponenciální úbytek s τ na živinu, 100 % = ustálený stav při doporučené dávce); energie zvlášť (denní + týdenní rozpočet). Uživatel model schválil.
- Všechny zdravotní údaje **nepovinné**; krevní testy volitelně kalibrují osobní koeficient k_n. Hodinky až v budoucnu.
- Ceny: z fotek účtenek + ruční zadání; „Často kupuju“ pro rychlé přidání. Recepty z databáze i AI, cena je filtr.
- Seznam ukazuje fotky konkrétních výrobků.
- **DB + přihlášení (rozhodl uživatel 2026-12-10):** stejný Supabase projekt jako MicroWins (MW) a BetterNotes (BN): `mgxbvayypbrrbdzurgcj`, Frankfurt. MW = `C:\Users\mvystavel\Grav-Projekty\Android\MicroWins`, BN = `...\Android\BetterNotes`. Přihlášení e-mail + heslo bez potvrzení (Confirm email vypnuté), **žádný Google login** (vyžaduje deep link). Vzor: `MicroWins/src/lib/account.ts`, `MicroWins/DATABAZE.md`, sync `MicroWins/src/lib/sync*.ts`.
- Pasti sdíleného projektu: tabulky s předponou `genz_` (už existují `records`, `profiles` (MW), `notes_outbox` (BN), `tabulky`/`udalosti`/`prikazy` (SlaveMobil)); free limity (500 MB DB, 1 GB storage) sdílí všechny appky; tajný klíč nikdy do repa.
- Technologie (návrh agenta, podle MW/BN): Next.js statický export + Capacitor + OTA přes GitHub; sken kódů nativní Capacitor plugin s ML Kit (musí být v APK od začátku). Data: Open Food Facts, USDA/česká nutriční DB.
- Seznam konkurence: `docs/podobne-aplikace.md` (první seznam, ne rozbor). Nejbližší: Frigolo (lednice+AI recepty), Cronometer (mikroživiny), MacroFactor (adaptivní výdej), Kalorické tabulky (CZ), Bring! (obrázkový seznam).
- Pasti: na obalech nejsou vitamíny → párovat na obecnou potravinu (odhad, značit). GDPR čl. 9 pro zdraví; žádné lékařské rady (MDR).
- Fáze 1 „kopírování konkurence“ = přebírat nápady a UX, ne kód/grafiku/texty.

## Log
- 2026-12-10 10:43 — zadání nápadu + odpovědi na 10 otázek → založena paměť s rozhodnutími.
- 2026-12-10 10:56 — odpovědi na domácnost/ceny/model zásob → sepsána specifikace docs/specs/2026-12-10-navrh-aplikace.md.
- 2026-12-10 11:03 — „přihlášení přes DB z MW a BN“ + „seznam podobných appek“ → spec kap. 8 přepsána na sdílený Supabase + stack MW/BN; vznikl docs/podobne-aplikace.md.
