# AgentMEMORY — practic GenZ

Aktualizováno: 2026-12-25 18:26

## Cíl repa
Android appka pro „broke“ studenty a lidi na začátku kariéry. Tři funkce:
1. Skener čárových kódů → virtuální lednice (kolik čeho zbývá) → recepty z toho, co je doma.
2. Nákupní seznam z obrázků (dlaždice s fotkami výrobků místo textu).
3. Výživa: progress bary se „sweet spotem“ pro energii, makra, vitamíny, minerály; personalizované.
Společná smyčka: sken → lednice → sním celé/část (např. 0,5) → posun barů → zbytek pro recepty → co dojde, na seznam.

## Stav a jak spustit
MVP je naprogramované podle `docs/navrh/` (Next.js statický export + Capacitor). Příkazy a mapa kódu jsou v `README.md`.
Repo: https://github.com/MonsterMarian/PracticalgenZ (větev `main`). **Repozitář je veřejný od 2026-12-25 [U]** (dřív soukromý), aby telefon stahoval živé aktualizace bez přihlášení jako ostatní appky. Před zveřejněním prošla historie kontrolou na tajemství; nic tajného ani `zdroje/soubory/` do repa nesmí.
**Hlavní dokument: `docs/navrh/`** (README = přehled + MVP + fáze). Seznam konkurence: `docs/podobne-aplikace.md`.

**Schéma `genz_` je nasazené ve sdílené databázi od 2026-12-16.** Přihlášená synchronizace z appky proti ostré databázi ještě vyzkoušená není, jen proti místní kopii. Vzhled má tři verze v jedné appce, přepínají se v nastavení: Klasika (výchozí, jako ostatní appky uživatele), Samolepky, Regál (8,3/10). Popis a postup smazání verze: `docs/navrh/12-vzhled.md`. Uživatel ještě nevybral.

## Hotovo
- Účet, skener (kód, vybalit nákup, bez kódu), lednice, jídelníček se zásobami v těle, recepty (30 vlastních + vlastní domácnosti), nákup, ceny, kvalita, domácnost, profil, export a smazání dat.
- Nový uživatel: úvod vede rovnou do skeneru „Mám doma“, přehled začíná otázkou „Máš dost?“ (12 živin), recepty jsou až na konci, jídlo jde zapsat jednou větou (hlas nebo text) a ubere se z lednice. Fotky výrobků zůstávají v telefonu. Ve všech třech vzhledech.
- Živé aktualizace z GitHubu (`live-update.ts`, vydání `npm run ota:bundle` + push na `main`). Od zveřejnění repa fungují i v telefonu bez kabelu. APK v telefonu (2026.12.17.2025) obsahuje všechny nativní změny z `android/`, nové APK zatím netřeba.
- **Recepty mají zdroje** (tabulka v `docs/navrh/08-recepty.md`: Apetit, Rohlík Chef, BBC Good Food, Skrblík). Nový recept jen se zdrojem, vlastními slovy; test hlídá, že postup zmíní každou surovinu. Vlastní recept nejde uložit bez postupu.
- Ověřeno: 110 testů (schéma včetně RLS na PGlite), průchod celou appkou v prohlížeči proti místní kopii databáze se dvěma účty, APK se sestaví.
- Ověřeno na telefonu (Redmi 12, Android 15, HyperOS): všechny tři vzhledy, klávesnice, tlačítko Zpět, plynulost, dotaz na kameru.
- Neověřeno: čtení kódů skutečnou kamerou, hlas skutečným mikrofonem, focení výrobku v telefonu, haptika, ostrá Supabase.

## Další kroky
1. Uživatel: nainstalovat novou APK, vyzkoušet skener a hlas, vybrat vzhled.
2. Potvrdit nebo změnit prozatímní odpovědi na otázky 1–5 (níže).
3. Vynecháno z návrhu: push a lokální notifikace (plugin lokálních už v APK je, upozornění na spotřebu tak může přijít živou aktualizací), QR pozvánka, účtenky a fotky jídel přes AI, Health Connect, Realtime (místo něj dotaz po 10 s na otevřeném seznamu).
## Rozhodnutí a poznámky
- **Hlas je rozpoznávač telefonu + pravidla, ne jazykový model.** Uživatel řekl „AI“, ale platí i „provoz zdarma“ a „AI službu řeší uživatel později“. Skutečný model by potřeboval jeho klíč a funkci na serveru; vstup i výstup `understand()` v `spoken.ts` by zůstal stejný.
- **Datum spotřeby appka neodhaduje [U 2026-12-25]:** ukazuje jen datum zadané z obalu, zkrácení po otevření a uvařené jídlo. Staré odhady v datech zůstaly, `packsOf` je skrývá (shoda s `defaultExpiry` ke dni přidání). `defaultExpiry` dál slouží uvařeným jídlům a přesunu do mrazáku.
- Po skenu výrobku (Mám doma, Nákup) se skener ptá „Kolik je kusů?“ (stepper pod stavovým řádkem, `count`/`setCount` v `use-scan.ts`), doma přidá/ubere kopie záznamu `stock`. Ověřeno v prohlížeči ve všech třech vzhledech.
- Dev server: konfigurace `practicalgenz` je v `Android/.claude/launch.json` (port 3005), test s falešnou session v `practicalgenz:auth`.
- Open Food Facts: `product_quantity` přijde jen tehdy, když se spolu s `nutriments` žádá i `quantity`. Server s fotkami bývá pomalý (6–60 s). Když `product_quantity` chybí, gramy se čtou z textu `quantity` („6 x 0,5 l“, `quantityG`). Uložený výrobek bez gramů se při dalším skenu znovu dohledá.
- Osobní projekt, programují AI agenti (Claude + jiná AI). Jen **Android**, jen **CZ**. Provoz zdarma (AI službu řeší uživatel později).
- Uživatel chce plán **detailní** — postupy krok za krokem, okrajové případy, jak se data mění v čase. Povrchní seznam funkcí nestačí.
- **DB + přihlášení [U]:** sdílený Supabase projekt s MicroWins (MW) a BetterNotes (BN): `mgxbvayypbrrbdzurgcj`. MW = `C:\Users\mvystavel\Grav-Projekty\Android\MicroWins`, BN = `...\Android\BetterNotes`. E-mail + heslo, Confirm email vypnuté, žádný Google login. Vzory: `MicroWins/DATABAZE.md`, `src/lib/account.ts`, `src/lib/sync*.ts`, `supabase/schema.sql`.
- Pasti sdíleného projektu: jen tabulky `genz_` (existují `records`, `profiles` (MW), `notes_outbox` (BN), `tabulky`/`udalosti`/`prikazy` (SlaveMobil)); free limity sdílí všechny appky; tajný klíč nikdy do repa.
- Klíčová rozhodnutí v2 (návrh agenta): zásoba „zbývá“ = součet pohybů (aby offline ubrání dvou lidí nepřepsala jedno druhé); ceny jen přibývají (historie, stáří, akce zvlášť, kontrola překlepu ±50 %); `genz_records` se `scope` user/household (vzor MW records); bary startují na 100 % „zatím odhad“; nezapsané dny se doplní osobním průměrem; strop zásoby u vitamínů rozpustných ve vodě; bezpečnost proti poruchám příjmu potravy (spodní hranice energie, Skrýt kalorie).
- **Kvalita potravin [U]** (`docs/navrh/10-kvalita-potravin.md`): nejen kalorie — pivo vs. chleba. Skóre 0–100 = 0,6 Nutri-Score (počítaný sami) + 0,2 NOVA + 0,2 éčka, se stropy (alkohol 15, zpracované maso 40, trans tuky 30, energ. nápoj 30). Každý důvod má účinek, sílu důkazů a zdroj; texty předem napsané (ne AI za běhu). Skóre stejné pro všechny, osobní je jen „Pro tebe“. Tón přímý, ale podložený (právní riziko jako Yuka vs. uzenáři).
- **Zdroje k výpočtům:** `zdroje/` — `seznam.tsv` (co), `stahni.mjs` (stahovač, `node zdroje/stahni.mjs`, idempotentní, ověřuje PDF/ZIP/JSON), `stav.tsv` (výsledek), `README.md` (který výpočet ← který zdroj + tabulka ruční stažení). Soubory v `zdroje/soubory/` jsou v .gitignore (335 MB, cizí licence). 84/86 staženo (chybí Mifflin 1990 a Jones 2008 — ScienceDirect/Cloudflare). Vytažená čísla: `docs/navrh/11-cisla-pro-vypocty.md`. Text PDF jde vytáhnout `pdftotext -layout` (je v Git Bash /mingw64/bin); tabulky se při převodu rozpadají, sloupce skládat ručně a kontrolovat (např. tab. 1 energie EFSA má posunuté řádky).
- Pasti stahování: Node `fetch` padá neodchytitelnou chybou undici → skript volá `curl`. Wiley (EFSA posudky) = 403 pro skripty; část EFSA je v Europe PMC (`?pdf=render`), ten ale po sérii dotazů ~na desítky minut blokuje (403) → doi: řádky až nakonec. WHO IRIS staré `bitstream/handle` odkazy nefungují; nový odkaz se vyčte ze stránky `who.int/publications/i/item/<ISBN>`. EUR-Lex blokuje → `publications.europa.eu/resource/celex/<CELEX>` s `Accept: application/pdf`, `Accept-Language: ces`. NIH ODS, ESC, BMJ, Lancet = 403. Co skripty nestáhnou: uživatelův plugin never-give-up (`C:\Users\mvystavel\Grav-Projekty\BeterAndStrongerClaudeBrowser`) → `node tools/fetch-file.ts <url> <out> --expect=%PDF` stáhne přes jeho skutečný Chrome ve skrytém okně (vyžaduje v Chromu povolené vzdálené ladění + jednou Allow). Wiley pdfdirect, BMJ, Lancet, PMC (`pmc.ncbi.nlm.nih.gov/articles/PMCxxx/` → odkaz na pdf), EUR-Lex PDF tak prošly. ScienceDirect ukazuje ověření Cloudflare → neobcházet. Prohlížeč v appce Claude PDF uložit neumí.
- ESC 2024 pásma tlaku: <120/70 / 120–139/70–89 zvýšený / ≥140/90 hypertenze — opraveno v 07 (dřív 130/80 z paměti).
- Technologie (návrh agenta, podle MW/BN): Next.js statický export + Capacitor + OTA. Všechny nativní pluginy (ML Kit, kamera, lokální i push notifikace, Health Connect?) musí být v první APK — OTA je nedoručí.
- Fáze 1 „kopírování konkurence“ = přebírat nápady a UX, ne kód/grafiku/texty.

- Přidání potraviny: řádek do `scripts/foods.mjs` + kresba do `scripts/food-art.mjs`. Dnešní `foods.mjs` ale přeháže pořadí živin a u 6 potravin změní vitamín A v posledním místě, proto se do `foods.json` vložily jen nové řádky. `food-regal` se už negeneruje: kresba je kopie z `public/food` bez bílého okraje a s `viewBox="0 0 100 100"`. USDA CSV je v `practic GenZ/zdroje/soubory/`.

## Log
- 2026-12-25 18:26 — „ať jdou další verze přes GitHub automaticky jako u ostatních“ → uživatel zvolil zveřejnit repo (API PATCH private=false), text „aktualizuje se sama“ zpět v nastavení, balík 2026.12.25.17.25.
- 2026-12-25 18:20 — „ukazuje datum spotřeby, i když jsem ho nevyfotil; ptá se na gramy; neptá se na počet“ → odhad data pryč (i staré skryté), gramy i z textu balení, otázka na počet kusů po skenu. Balík 2026.12.25.17.19 vydaný, telefon nepřipojený, v telefonu neověřeno.
- 2026-12-23 23:28 — „Připojeno, instaluj“ → recepty 2026.12.23.21.37 jsou v telefonu a ověřené. APK v telefonu (2026.12.17.2025) je podepsané debug klíčem z jiného počítače (27e732e5…), odsud (601fcceb…) přes ni nejde instalovat, odinstalace = ztráta místních dat. Cesta bez instalace: rozbalený balík z `ota/` přes `adb push` + `run-as cz.practicalgenz.app tar xf` do `files/bundles/<verze>`, přes DevTools nastavit `practicgenz:ota:pending` a znovu načíst stránku.
- 2026-12-23 22:41 — „oprav recepty“ → 25 z 30 receptů přepsaných podle zdrojů, doplněné chilli, římský kmín, majoránka a kari, povinný postup u vlastního receptu, balík vydaný.
- 2026-12-17 20:45 — „lokni ji na výšku jako ostatní, všechno na GitHub, nechat soukromý“ → `screenOrientation="portrait"` v manifestu, z nastavení pryč „aktualizuje se sama“.
- 2026-12-17 20:25 — „ať se to vždycky stahuje z GitHubu, i u ostatních Android appek“ → živé aktualizace tady, opravy v MicroWins, S/_ave, BetterNotes, mpL a VibeCode. Auto_gamer nemá repozitář na GitHubu, není odkud stahovat. `main` posunutý na `vzhledy`.
- 2026-12-17 16:10 — „víc intuitivní pro nové, hodně skenovat, fotky, recepty nejsou hlavní, jestli má dost, hlas jako v Better Notes“ → viz Hotovo; opraveno i mizení velikosti balení z Open Food Facts a zastavená synchronizace po přepnutí vzhledu.
- 2026-12-10 10:43 — zadání nápadu + odpovědi na 10 otázek → založena paměť s rozhodnutími.
- 2026-12-10 10:56 — odpovědi na domácnost/ceny/model zásob → specifikace v1.
- 2026-12-10 11:03 — „přihlášení přes DB z MW a BN“ + „seznam podobných appek“ → spec na sdílený Supabase; docs/podobne-aplikace.md.
- 2026-12-10 14:30 — otázka 6 (τ železa/B12): uživatel „nevím, poraď si“ → rozhodl agent: τ omezené na 60 dní + věta v detailu baru; zapsáno v 07, 11, 99.
- 2026-12-10 14:15 — „dostahuj co chybí přes můj plugin a vytáhni čísla“ → do pluginu přidán tools/fetch-file.ts (push v jeho repu), staženo 84/86; nová kap. 11 s čísly (EFSA DRV/UL, Mifflin, τ, krevní testy, limity WHO/WCRF, Nutri-Score 2022/2023, prahy EU tvrzení); 07 a 10 navázány na 11 (τ C 34, D 21, Fe a B12 omezeno na 60 → otázka 6; bílkoviny sport 1,4 g/kg; učení z váhy až po 3 týdnech).
- 2026-12-10 13:06 — „stáhni všechny dokumenty k výpočtům zdravosti“ → zdroje/ (seznam, stahovač, stav, katalog), 60/86 staženo, 26 k ručnímu stažení; 07 opraveno na pásma tlaku ESC 2024.
- 2026-12-10 11:45 — „kvalita produktu (pivo vs chleba) + odůvodnění a účinky“ → nový 10-kvalita-potravin.md, napojeno do 02/03/04/05/07/08/09, otázka 5 (týdenní bary Hlídat).
- 2026-12-10 11:41 — repo PracticalgenZ připojeno; „plán není domyšlený, např. měnící se ceny“ → návrh v2 v docs/navrh/ (10 souborů), v1 smazána.
