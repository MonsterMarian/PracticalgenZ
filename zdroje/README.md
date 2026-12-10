# Zdroje k výpočtům zdravosti

Odborné podklady pro všechny výpočty v appce: bary, model zásob, energie, krevní testy, hodnocení kvality, databáze složení.

## Jak to funguje
| Soubor | Co v něm je |
|---|---|
| [seznam.tsv](seznam.tsv) | co stahovat: téma, soubor, adresa (nebo `doi:`), popis, licence |
| [stahni.mjs](stahni.mjs) | stahovač, spouští se z kořene repa: `node zdroje/stahni.mjs` |
| [stav.tsv](stav.tsv) | výsledek posledního běhu: ok/CHYBA, velikost, otisk sha256, odkud se stáhlo |
| `soubory/<tema>/…` | stažené dokumenty; **v gitu nejsou** (velké a s cizími licencemi, některé jen pro osobní použití) |

**Jak stahovač pracuje:**
- Kontroluje, že stažený soubor je opravdu PDF, ZIP nebo JSON, a ne chybová stránka serveru.
- Co už je stažené, přeskočí.
- U `doi:` hledá volnou kopii v Europe PMC. Posudky EFSA jsou na webu Wiley pro skripty zablokované (HTTP 403).
- Nový zdroj = nový řádek v `seznam.tsv` a znovu spustit.

## Který výpočet stojí na kterém zdroji
| Výpočet v appce | Kde v návrhu | Hlavní zdroje (téma) |
|---|---|---|
| **Doporučený příjem a horní meze** všech živin podle věku, pohlaví, těhotenství | [07](../docs/navrh/07-vyziva.md) | souhrny EFSA DRV a UL, posudky EFSA po živinách, nové UL 2023–2024 (01); česká doporučení 2012 (01) |
| **Energie:** bazální metabolismus, aktivita (PAL), spodní hranice | [07](../docs/navrh/07-vyziva.md) | EFSA energie 2013 (01), FAO/WHO/UNU 2004 (02), Mifflin 1990 (02) |
| **Učení z váhy:** kolik kcal je kilo, adaptace | [07](../docs/navrh/07-vyziva.md) | Hall 2011, Thomas 2013 (02) |
| **Bílkoviny** podle cíle a sportu | [07](../docs/navrh/07-vyziva.md) | EFSA bílkoviny 2012 (01), WHO/FAO/UNU 2007 (01), ISSN 2017 (02) |
| **Model zásob:** τ (jak dlouho tělo živinu drží) a strop | [07](../docs/navrh/07-vyziva.md) | kapitoly o zásobách a vylučování v posudcích EFSA (01), přehledy NIH ODS (13), FAO/WHO 2004 (01), Levine 1996 vit. C, Jones 2008 vit. D (03) |
| **Krevní testy:** hranice nízký/norma | [07](../docs/navrh/07-vyziva.md) | WHO feritin 2020, WHO folát 2015 (04), EFSA vit. D a B12 (01), NIH ODS (13) |
| **Krevní tlak:** pásma, sůl, draslík | [07](../docs/navrh/07-vyziva.md) | ESC 2024 (05), WHO sodík a draslík 2012 (05), EFSA sodík 2019 (01) |
| **Nutri-Score** (dílčí skóre Výživa) | [10](../docs/navrh/10-kvalita-potravin.md) | aktualizace algoritmu 2022 (potraviny) a 2023 (nápoje) (06) |
| **NOVA** (dílčí skóre Zpracování) | [10](../docs/navrh/10-kvalita-potravin.md) | FAO 2019, Monteiro 2019, Lane 2024 BMJ, Open Food Facts NOVA (07) |
| **Přídatné látky** (dílčí skóre) a alergeny | [10](../docs/navrh/10-kvalita-potravin.md) | taxonomie Open Food Facts (08), EFSA dusitany a dusičnany 2017 (08), WHO sladidla 2023 (08), EU 1333/2008 (11) |
| **Stropy za rizika:** alkohol, uzeniny, trans tuky, energetické nápoje | [10](../docs/navrh/10-kvalita-potravin.md) | IARC 100E, Anderson 2023, WHO alkohol 2024, IARC 114, WCRF, WHO tuky 2023, EU 2019/649, EFSA kofein 2015 (09, 11) |
| **Texty účinků** (knihovna důvodů) | [10](../docs/navrh/10-kvalita-potravin.md) | všechny výše + EU 432/2012 (povolená zdravotní tvrzení) a 1924/2006 (11) |
| **Limity „nepřekroč“:** cukry, nasycené tuky, sůl | [07](../docs/navrh/07-vyziva.md) | WHO cukry 2015, EFSA volné cukry 2022, WHO tuky 2023, WHO sodík 2012 (09, 05) |
| **Výživové hodnoty obecných potravin** (dopočet vitamínů) | [02](../docs/navrh/02-vyrobky.md) | USDA SR Legacy + Foundation Foods, UK CoFID (10) |
| **Referenční příjmy na obalu** (2000 kcal…) | [02](../docs/navrh/02-vyrobky.md) | EU 1169/2011, příloha XIII (11) |
| **Váhové kódy 20–29** | [02](../docs/navrh/02-vyrobky.md) | GS1 obecné specifikace (12) |

## Stav (2026-12-10)
**Staženo 84 z 86 dokumentů (335 MB).** Vytažená čísla jsou v [docs/navrh/11-cisla-pro-vypocty.md](../docs/navrh/11-cisla-pro-vypocty.md).

**Jak se stahovalo:**
1. `node zdroje/stahni.mjs` (curl a Europe PMC) stáhl 60 dokumentů.
2. Zbytek, který servery skriptům blokují (Wiley/EFSA, BMJ, Lancet, PMC, EUR-Lex), se stáhl přes uživatelův Chrome ve skrytém okně. Použil se nástroj `tools/fetch-file.ts` z pluginu never-give-up (repo BeterAndStrongerClaudeBrowser). Je to stejné jako otevřít odkaz v prohlížeči a uložit PDF.
3. Nakonec znovu `stahni.mjs`, který všechny soubory ověří a zapíše do `stav.tsv`.

Příkaz pro jeden soubor (Chrome musí mít povolené vzdálené ladění):
```
node <BeterAndStrongerClaudeBrowser>/tools/fetch-file.ts <url> "zdroje/soubory/<tema>/<soubor>.pdf" --expect=%PDF
```

### Chybí (ručně)
Oba články jsou v AJCN na ScienceDirect. Ten i v Chromu ukáže ověřovací stránku Cloudflare („Okamžik…“), kterou neobcházíme. Stáhnout ručně a spustit `node zdroje/stahni.mjs`:

| Uložit jako | Odkaz | Náhrada |
|---|---|---|
| `soubory/02-energie-a-vaha/mifflin-1990-bmr.pdf` | https://doi.org/10.1093/ajcn/51.2.241 | rovnice je i v příloze 2 posudku EFSA k energii |
| `soubory/03-zasoby-v-tele/jones-2008-vitamin-d-farmakokinetika.pdf` | https://doi.org/10.1093/ajcn/88.2.582S | poločas 25(OH)D je v posudku EFSA k vitamínu D |

## Co se nestahuje a proč
| Zdroj | Proč ne | Co s tím |
|---|---|---|
| Česká NutriDatabáze (ÚZEI, nutridatabaze.cz) | je to webový portál bez souboru ke stažení; podmínky použití nejsou nikde uvedené | zeptat se ÚZEI na licenci a export |
| Referenční hodnoty DACH (DGE, používá je i ČR) | placená publikace | EFSA hodnoty stačí; případně koupit |
| Open Food Facts, celý výpis databáze | ~9 GB | appka používá API po jednotlivých výrobcích; výpis jen na vyžádání |
| USDA FoodData Central, značkové výrobky | ~3 GB, americké výrobky | pro ČR nepotřebujeme |
| ESC 2024 (tlak), plné znění i „Essential Messages“ | escardio.org skripty blokuje (403, propadlý certifikát) | ručně z escardio.org; pásma tlaku jsou už přepsaná do [07](../docs/navrh/07-vyziva.md) |
| NIH ODS přehledy živin (23 stránek) | ods.od.nih.gov skripty blokuje (403) | číst v prohlížeči při vytahování τ |
| Monografie IARC 100E a 114 (plné svazky) | staré odkazy vedou na 404, nové jsou jen přes JavaScript stránky | staženy oficiální tisková zpráva a otázky a odpovědi IARC k masu; alkohol pokrývá zpráva WHO 2024 |
| WHO bílkoviny 2007, WHO sacharidy 2023, česká Výživová doporučení 2012 | na stránkách WHO / Společnosti pro výživu není soubor ke stažení | ručně, nízká priorita |
