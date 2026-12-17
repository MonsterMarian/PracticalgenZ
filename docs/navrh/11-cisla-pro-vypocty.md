# 11 — Čísla pro výpočty

Tady jsou všechna čísla, ze kterých appka počítá bary ([07](07-vyziva.md)) a hodnocení kvality ([10](10-kvalita-potravin.md)). Každé číslo má zdroj. Soubory zdrojů jsou v `zdroje/soubory/` ([katalog](../../zdroje/README.md)).

Vytaženo 2026-12-10 z textu PDF (`pdftotext`). U tabulek, které se při převodu rozpadly, jsem sloupce skládal ručně. **Před stavbou je projde ještě jednou člověk proti PDF** (značka **[zkontrolovat]**).

Značky jako v [README](README.md). Navíc:
- **[zdroj: soubor, místo]** = odkud číslo je;
- **[bez zdroje]** = rozumný předpoklad, ve stažených dokumentech ho nemáme.

## 1. Referenční hodnoty živin (dospělí 18+)
**Zdroj:** EFSA, souhrn referenčních hodnot 2017, tabulky 2, 3, 5, 7, 9 a 11 **[zdroj: efsa-drv-souhrn-2017.pdf, s. 22–24, 45, 47, 72, 74]**.
- Tučně v EFSA = PRI (doporučený příjem), jinak AI (dostatečný příjem).
- Appka bere hodnotu ze sloupce **D** (pro bar zásoby) a z **UL** (fialová „víc není lepší“).

### Makroživiny a voda
| Živina | Muži | Ženy | Těhotné | Kojící | Typ | Poznámka |
|---|---|---|---|---|---|---|
| bílkoviny | 0,83 g/kg | 0,83 g/kg | +1 / +9 / +28 g (trimestr) | +19 g (0–6 m.) | PRI | 2× PRI je u dospělých bezpečné |
| sacharidy | 45–60 % energie | 45–60 % | stejně | stejně | rozmezí | |
| tuky | 20–35 % energie | 20–35 % | stejně | stejně | rozmezí | |
| vláknina | 25 g | 25 g | 25 g | 25 g | AI | pro normální vyprazdňování |
| voda (celková, i z jídla) | 2,5 l | 2,0 l | +0,3 l | +0,7 l | AI | 70–80 % z nápojů, zbytek z jídla |
| nasycené tuky, trans tuky | co nejméně | | | | | v rámci výživově dostatečné stravy |

### Minerály
| Živina | Muži | Ženy | Těhotné | Kojící | Typ | UL |
|---|---|---|---|---|---|---|
| vápník | 1000 mg (18–24 let), 950 mg (25+) | stejně | stejně | stejně | PRI | 2500 mg |
| železo | 11 mg | **16 mg** před menopauzou, 11 mg po ní | 16 mg | 16 mg | PRI | bezpečná úroveň 40 mg |
| hořčík | 350 mg | 300 mg | 300 mg | 300 mg | AI | 250 mg **jen z doplňků** |
| draslík | 3500 mg | 3500 mg | 3500 mg | 4000 mg | AI | není |
| sodík | 2,0 g (= 5 g soli) | 2,0 g | 2,0 g | 2,0 g | bezpečný a dostatečný příjem | není **[zdroj: efsa-drv-sodik-2019.pdf]** |
| zinek | 9,4 / 11,7 / 14,0 / 16,3 mg | 7,5 / 9,3 / 11,0 / 12,7 mg | +1,6 mg | +2,9 mg | PRI | 25 mg |
| selen | 70 µg | 70 µg | 70 µg | 85 µg | AI | 255 µg |
| jód | 150 µg | 150 µg | 200 µg | 200 µg | AI | 600 µg |
| fosfor | 550 mg | 550 mg | 550 mg | 550 mg | AI | není |
| měď | 1,6 mg | 1,3 mg | 1,5 mg | 1,5 mg | AI | 5 mg |

U zinku závisí potřeba na fytátech ve stravě (celozrnné, luštěniny): sloupce jsou pro 300 / 600 / 900 / 1200 mg fytátů denně. **[A]** Appka bere 600 mg (smíšená strava), u veganů 1200 mg.

### Vitamíny
| Živina | Muži | Ženy | Těhotné | Kojící | Typ | UL |
|---|---|---|---|---|---|---|
| vitamín C | 110 mg | 95 mg | 105 mg | 155 mg | PRI | není |
| vitamín D | 15 µg | 15 µg | 15 µg | 15 µg | AI | 100 µg |
| vitamín B12 | 4,0 µg | 4,0 µg | 4,5 µg | 5,0 µg | AI | není (bez známých škodlivých účinků) |
| folát | 330 µg DFE | 330 µg DFE | 600 µg DFE | 500 µg DFE | PRI | 1000 µg **jen kyselina listová z doplňků a obohacení** |
| vitamín A | 750 µg RE | 650 µg RE | 700 µg RE | 1300 µg RE | PRI | 3000 µg **jen retinol** (ne betakaroten) |
| vitamín E | 13 mg | 11 mg | 11 mg | 11 mg | AI | 300 mg |
| vitamín K | 70 µg | 70 µg | 70 µg | 70 µg | AI | není |
| B1 thiamin | 0,1 mg/MJ | 0,1 mg/MJ | stejně | stejně | PRI | není |
| B2 riboflavin | 1,6 mg | 1,6 mg | 1,9 mg | 2,0 mg | PRI | není |
| B3 niacin | 1,6 mg NE/MJ | 1,6 mg NE/MJ | stejně | stejně | PRI | kys. nikotinová 10 mg, nikotinamid 900 mg |
| B5 kys. pantotenová | 5 mg | 5 mg | 5 mg | 7 mg | AI | není |
| B6 | 1,7 mg | 1,6 mg | 1,8 mg | 1,7 mg | PRI | 12 mg |
| B7 biotin | 40 µg | 40 µg | 40 µg | 45 µg | AI | není |
| cholin | 400 mg | 400 mg | 480 mg | 520 mg | AI | není |

**UL zdroj:** EFSA, přehled horních mezí (aktuální k roku 2025) **[zdroj: efsa-ul-souhrn.pdf, tab. 1–3]**.

**Převody:**
- folát: µg DFE = µg folátu z jídla + 1,7 × µg kyseliny listové;
- vitamín A: 1 µg RE = 1 µg retinolu = 6 µg betakarotenu = 12 µg jiných karotenoidů;
- vitamín D: 1 µg = 40 IU;
- B1 a B3 se počítají z energie: např. 2000 kcal = 8,4 MJ → B1 0,84 mg, niacin 13,4 mg NE.

**Vitamín D a slunce:** 15 µg platí „za předpokladu minimální tvorby v kůži“. Se sluncem je potřeba z jídla nižší, „možná i nulová“ **[zdroj: efsa-drv-souhrn-2017.pdf, tab. 9, pozn. f]**. Potvrzuje to poznámku u baru v [07](07-vyziva.md).

## 2. Energie
**Bazální metabolismus (REE): Mifflin-St Jeor.** EFSA ho řadí mezi pět rovnocenně platných rovnic pro zdravé dospělé v Evropě. V jedné srovnávací studii vyšel jako nejpřesnější **[zdroj: efsa-drv-energie-2013.pdf, s. 6 a kap. 2.4.1]**.
```
REE (kcal/den) = 9,99 × váha (kg) + 6,25 × výška (cm) − 4,92 × věk + 166 × pohlaví − 161
pohlaví: muž = 1, žena = 0
```
Rovnice je přepsaná z přílohy 2 posudku EFSA. Původní článek (Mifflin 1990) stažený není.

**Celkový výdej = REE × PAL.** EFSA počítá s PAL:

| PAL | EFSA | Appka (07) |
|---|---|---|
| 1,4 | málo aktivní (sedavý) | sedavá |
| 1,6 | středně aktivní | lehká |
| 1,8 | aktivní | aktivní |
| 2,0 | velmi aktivní | velmi aktivní |

Volby v appce tedy sedí. **Kontrola podle EFSA** (18–29 let, PAL 1,6): muž 11,2 MJ ≈ 2680 kcal, žena 9,0 MJ ≈ 2150 kcal **[zdroj: efsa-drv-souhrn-2017.pdf, tab. 1; řádky se při převodu posunuly, zkontrolovat]**.
- Mifflin pro muže 70 kg, 175 cm, 25 let, PAL 1,6 dává 2680 kcal, tedy shodně.

**Referenční hodnota na obalu:** 2000 kcal (8400 kJ) **[zdroj: eu-1169-2011, příloha XIII]**. Proto je to výchozí energie bez profilu v [07](07-vyziva.md).

**Bílkoviny pro sport:** ISSN uvádí 1,4–2,0 g/kg/den jako dostatečné pro většinu sportujících **[zdroj: issn-bilkoviny-sport-2017.pdf]**.
- Návrh v [07](07-vyziva.md): 1,2 g/kg (sport) a 1,6 g/kg (svaly).
- **[A] úprava:** sport 1,4 g/kg a svaly 1,6 g/kg, ať je sport v rozmezí ISSN.

### Změna váhy (učení z váhy)
- **Pravidlo „7700 kcal = 1 kg“ (3500 kcal na libru) dlouhodobě hubnutí výrazně přeceňuje.** Na sedmi studiích z uzavřených pracovišť to ukázali Thomas et al. 2013 **[zdroj: thomas-2013-3500kcal.pdf]**.
- **Hallovo pravidlo:** trvalá změna příjmu o 100 kJ/den (24 kcal) vede nakonec ke změně váhy asi o 1 kg. Polovina změny nastane asi za rok, 95 % asi za 3 roky **[zdroj: hall-2011-energeticka-nerovnovaha.pdf]**.
- **Co to znamená pro appku:** v [07](07-vyziva.md) se 7700 kcal/kg nepoužívá k předpovědi, ale ke zpětnému odhadu výdeje z trendu váhy za 14+ dní, a to s tlumením 0,7/0,3. Tam je chyba menší, protože se okno posouvá a výdej se průběžně opravuje.
- **Riziko zůstává:** první 1–2 týdny hubnutí jde hlavně voda a glykogen (energeticky „lehčí“ kila), a pak by appka výdej přecenila.
- **[A]:** učení z váhy zapnout až po 3 týdnech dat a prvních 14 dní po změně cíle ignorovat.

## 3. Model zásob: τ a stropy
### Co říkají zdroje
τ je průměrná doba, po kterou živina v těle zůstane: τ = 1 / (denní ztráta jako podíl zásoby) = poločas / 0,693.

| Živina | Co víme | Odvozené τ | Zdroj |
|---|---|---|---|
| voda | denní obrat | < 1 den | **[bez zdroje]** |
| bílkoviny | tělo nemá zásobu bílkovin, jen funkční | ~1 den | efsa-drv-bilkoviny-2012 |
| vláknina | nevstřebává se | 1 den (denní počítadlo) | — |
| draslík | celkový obsah v těle se s příjmem téměř nemění (pevná regulace) | jde o denní příjem | efsa-drv-drasik-2016, kap. 2.3.4 |
| vitamín C | ztráty 2,9 % zásoby denně; zásoba se nasytí na 1,5–2 g; nad ~200 mg/den už neroste | **~34 dní** (poločas ~24 dní) | efsa-drv-vitamin-c-2013, kap. 2.3.4 |
| vápník | 99 % v kostech; kosti appka nemodeluje | jen přiměřenost příjmu | efsa-drv-vapnik-2015 |
| hořčík | v těle 20–28 g, 60 % v kostech, rychle vyměnitelných ~25 % | neuvedeno, týdny | efsa-drv-horcik-2015 |
| vitamín D | 25(OH)D v krvi má poločas 13–15 dní; zásoba v tukové tkáni je delší | **~20 dní** (z krve) | efsa-drv-vitamin-d-2016, kap. 2.3.3 |
| folát | v těle 22–100 mg; velké zásoby mají poločas „měsíce“ | ~100+ dní | efsa-drv-folat-2014 |
| jód | v těle 10–20 mg, z toho 70–80 % ve štítné žláze | ~70–130 dní (zásoba / PRI) | efsa-drv-jod-2014 |
| vitamín A | katabolismus 0,7 % zásoby denně | **~143 dní** | efsa-drv-vitamin-a-2015 |
| železo | biologický poločas 3,5 roku (ženy s menstruací) až 9 let (muži) | **~1800–4700 dní** | efsa-drv-zelezo-2015 |
| vitamín B12 | ztráty 0,1–0,2 % zásoby denně; zásoba 2–3 mg | **~500–1000 dní** | efsa-drv-b12-2015, kap. 2.3.6 |
| zinek | žádné hlavní úložiště | krátké, dny | efsa-drv-zinek-2014 |

### Problém: skutečné τ je u části živin roky
- Původní zástupné hodnoty v [07](07-vyziva.md) byly u vitamínu C, D a hořčíku zhruba správně. **U železa a B12 byly 10–30× kratší než ve skutečnosti.**
- **Se skutečným τ by se bar B12 skoro nehýbal.** Vegan bez B12 by po měsíci viděl 97 % a appka by ho nevarovala ještě rok.
- Fyziologicky je to pravda, nedostatek B12 se opravdu rozvíjí roky. Pro appku, která má radit, co jíst, je to ale k ničemu.

**Rozhodnuto [A]** (2026-12-10, uživatel nechal rozhodnutí na agentovi):
1. τ v appce = min(skutečné τ, **60 dní**). Bar pak ukazuje, jak dobře člověk danou živinu jí za poslední ~2 měsíce. Není to přesná zásoba v játrech.
2. V detailu baru u živin s dlouhou zásobou (železo, B12, folát, jód, vitamín A) věta: „Tělo má zásobu na měsíce až roky. Bar ukazuje, jak ji doplňuješ.“
3. Krevní test (níže) pak ukáže skutečný stav.

| Živina | τ v appce (dny) | Strop (% ze 100 %) | Změna proti 07 |
|---|---|---|---|
| voda | 0,5 | 150 | — |
| bílkoviny | 1 | 200 | — |
| vláknina | 1 | 200 | — |
| draslík | 2 | 150 | — |
| vápník | 7 | 150 | — |
| vitamín D | 21 | 250 | 30 → 21 podle poločasu 25(OH)D |
| hořčík | 30 | 150 | — (bez přesného zdroje) |
| vitamín C | 34 | 130 | 14 → 34 podle ztrát 2,9 %/den; strop sedí s nasycením zásoby |
| folát | 60 | 200 | — (strop τ) |
| železo | 60 | 300 | 120 → 60 (strop τ) |
| vitamín B12 | 60 | 400 | 365 → 60 (strop τ) |
| vitamín A | 60 | 200 | strop τ |
| zinek | 7 | 150 | — |
| po MVP: jód | 60 | 200 | strop τ |

## 4. Krevní testy
| Test | Nízký | Hraniční | V normě | Vysoký | Zdroj |
|---|---|---|---|---|---|
| feritin (železo), dospělí bez zánětu | < 15 µg/l | — | 15–150 (ženy) / 15–200 (muži) | > 150 ženy, > 200 muži = riziko přetížení železem | who-feritin-2020, tab. doporučení |
| feritin při zánětu / infekci | < 70 µg/l | | | | who-feritin-2020 |
| vitamín D, 25(OH)D | < 25 nmol/l **[bez zdroje: běžná klinická hranice]** | 25–50 | ≥ 50 nmol/l (cíl EFSA) | — | efsa-drv-vitamin-d-2016 |
| folát v séru | < 6,8 nmol/l (3 ng/ml) | 6,8–10 | ≥ 10 nmol/l **[zkontrolovat]** | — | efsa-drv-folat-2014 |
| folát v červených krvinkách | < 340 nmol/l | | ≥ 906 nmol/l u žen v plodném věku (prevence rozštěpu páteře plodu) | | who-folat-krev-2015 |
| vitamín B12 v séru | < 148 pmol/l **[bez zdroje: běžná klinická hranice]** | 148–220 | > 220 pmol/l („přiměřený stav“ v citované studii) | — | efsa-drv-b12-2015 (EFSA pevnou hranici nestanovuje) |

- **Feritin a zánět:** při zánětu (nachlazení, horečka) feritin stoupá a nízké železo schová. **[A]** Appka se při zadání feritinu zeptá „byl jsi v posledních 2 týdnech nemocný?“ a když ano, použije hranici 70.
- **Jednotky:** appka převede ng/ml ↔ nmol/l (folát × 2,266; 25(OH)D × 2,496) a pg/ml ↔ pmol/l (B12 × 0,738).

## 5. Limity „Nepřekroč“ a „Hlídat za týden“
| Co | Limit | Zdroj |
|---|---|---|
| sůl | < 5 g/den (sodík < 2 g) | who-sodik-2012 (silné doporučení); EFSA 2019 stejně |
| sůl na obalu (referenční hodnota) | 6 g | eu-1169-2011, příloha XIII |
| volné cukry | < 10 % energie (podmíněně < 5 %) | who-cukry-2015 |
| cukry na obalu (referenční hodnota) | 90 g | eu-1169-2011 |
| nasycené tuky | < 10 % energie | who-nasycene-trans-tuky-2023 |
| trans tuky | < 1 % energie | who-nasycene-trans-tuky-2023 |
| trans tuky v potravině (zákon EU) | max. 2 g na 100 g tuku (kromě přirozených z živočišných tuků) | eu-2019-649 |
| draslík (cíl, ne limit) | ≥ 3510 mg/den | who-drasik-2012 |
| kofein | jednorázově do 200 mg; běžně do 400 mg/den; těhotné do 200 mg/den | efsa-kofein-2015 |
| alkohol | **bezpečná dávka neexistuje**; standardní dávka 10 g čistého alkoholu | anderson-2023 (WHO), who-alkohol-zprava-2024 |
| červené maso | nejvýš ~3 porce týdně, 350–500 g vařeného | wcrf-10-zpusobu-2023 |
| zpracované maso | „málo, pokud vůbec“ | wcrf-10-zpusobu-2023; IARC skupina 1 (iarc-114) |

**Pro týdenní bary „Hlídat“ (otázka 5):**
- **alkohol:** ukazovat standardní dávky (10 g) za týden bez „zeleného pásma“, protože bezpečná dávka neexistuje;
- **červené maso:** limit 500 g vařeného týdně;
- **zpracované maso:** bez limitu, jen součet;
- **ultrazpracované potraviny:** číselný limit ve zdrojích není. Lane 2024 (BMJ) popisuje souvislost s 32 zdravotními výsledky, takže jen součet a trend.

## 6. Nutri-Score (aktuální verze: potraviny 2022, nápoje 2023)
**Zdroje:** nutriscore-potraviny-2022.pdf (příloha „Algorithm modifications – recap“) a nutriscore-napoje-2023.pdf (kap. „Recap of the update algorithm for beverages“). Všechny hodnoty jsou na 100 g, u nápojů na 100 ml. Body se dávají za překročení hranice („> x“).

### Běžné potraviny
**Body A (nepříznivé), součet 0–55:**

| Body | Energie (kJ) | Cukry (g) | Nasycené tuky (g) | Sůl (g) |
|---|---|---|---|---|
| 0 | ≤ 335 | ≤ 3,4 | ≤ 1 | ≤ 0,2 |
| 1 | > 335 | > 3,4 | > 1 | > 0,2 |
| 2 | > 670 | > 6,8 | > 2 | > 0,4 |
| 3 | > 1005 | > 10 | > 3 | > 0,6 |
| 4 | > 1340 | > 14 | > 4 | > 0,8 |
| 5 | > 1675 | > 17 | > 5 | > 1,0 |
| 6 | > 2010 | > 20 | > 6 | > 1,2 |
| 7 | > 2345 | > 24 | > 7 | > 1,4 |
| 8 | > 2680 | > 27 | > 8 | > 1,6 |
| 9 | > 3015 | > 31 | > 9 | > 1,8 |
| 10 | > 3350 | > 34 | > 10 | > 2,0 |
| 11–15 | — | > 37 / > 41 / > 44 / > 48 / > 51 | — | > 2,2 … > 3,0 (po 0,2) |
| 16–20 | — | — | — | > 3,2 … > 4,0 (po 0,2) |

**Body C (příznivé):**

| Body | Bílkoviny (g) | Vláknina (g) | Ovoce, zelenina, luštěniny (%) |
|---|---|---|---|
| 0 | ≤ 2,4 | ≤ 3,0 | ≤ 40 |
| 1 | > 2,4 | > 3,0 | > 40 |
| 2 | > 4,8 | > 4,1 | > 60 |
| 3 | > 7,2 | > 5,2 | — |
| 4 | > 9,6 | > 6,3 | — |
| 5 | > 12 | > 7,4 | > 80 |
| 6 | > 14 | — | — |
| 7 | > 17 | — | — |

- **Červené maso** (hovězí, telecí, vepřové, jehněčí, zvěřina, koňské, kozí…): bílkoviny max. 2 body.
- **Ořechy a oleje** se do „ovoce, zelenina, luštěniny“ nepočítají.
- **Výpočet:**
  - když A ≥ 11 (a nejde o sýr): skóre = A − (vláknina + ovoce/zelenina);
  - jinak: skóre = A − C (C = bílkoviny + vláknina + ovoce/zelenina).
- **Třídy:** A ≤ 0 · B 1–2 · C 3–10 · D 11–18 · E ≥ 19.

### Tuky, oleje, ořechy a semínka
Energie se nahrazuje energií z nasycených tuků: kJ = nasycené tuky (g) × 37, 0 bodů ≤ 120, pak +1 bod za každých 120 kJ, max. 10 bodů nad 1200.

| Body | Nasycené / celkové tuky (%) |
|---|---|
| 0 | < 10 |
| 1–9 | < 16, < 22, < 28, < 34, < 40, < 46, < 52, < 58, < 64 |
| 10 | ≥ 64 |

- **Ostatní složky:** cukry a sůl jako u běžných potravin.
- **Ovoce a zelenina:** zde se počítají i oleje z nich, např. olivový nebo avokádový.
- **Výpočet:**
  - když A ≥ 7: bílkoviny se nepočítají;
  - jinak: A − C.
- **Třídy:** A ≤ −6 · B −5 až 2 · C 3–10 · D 11–18 · E ≥ 19.

### Nápoje (2023)
- **Kam patří:** nealkoholické nápoje, mléko a mléčné nápoje, rostlinné „mléka“.
- **Mimo:** alkohol nad 1,2 % Nutri-Score nehodnotí vůbec, proto v [10](10-kvalita-potravin.md) platí strop za alkohol.

| Body | Energie (kJ/100 ml) | Cukry (g/100 ml) |
|---|---|---|
| 0 | ≤ 30 | ≤ 0,5 |
| 1 | ≤ 90 | ≤ 2 |
| 2 | ≤ 150 | ≤ 3,5 |
| 3 | ≤ 210 | ≤ 5 |
| 4 | ≤ 240 | ≤ 6 |
| 5 | ≤ 270 | ≤ 7 |
| 6 | ≤ 300 | ≤ 8 |
| 7 | ≤ 330 | ≤ 9 |
| 8 | ≤ 360 | ≤ 10 |
| 9 | ≤ 390 | ≤ 11 |
| 10 | > 390 | > 11 |

- **Body A dál:**
  - nasycené tuky a sůl jako u potravin;
  - **nekalorická sladidla: 4 body, když jsou ve složení** (rozhoduje jen přítomnost).
- **Body C:**
  - bílkoviny: 0 bodů ≤ 1,2 g, pak +1 bod za každých 0,3 g, max. 7 bodů nad 3,0 g;
  - vláknina: jako u potravin;
  - ovoce/zelenina: 0 bodů ≤ 40 %, 2 body > 40 %, 4 body > 60 %, 6 bodů > 80 %.
- **Výpočet:** A − C.
- **Třídy:**
  - A = **jen voda**;
  - B ≤ 2 · C 3–6 · D 7–9 · E ≥ 10.

### Převod na Výživa 0–100 (pro [10](10-kvalita-potravin.md)) **[A]**
Nutri-Score skóre se převede lineárně v rámci třídy, aby hranice tříd seděly na hranice odznaků:

| Třída | Výživa |
|---|---|
| A | 80–100 |
| B | 60–79 |
| C | 40–59 |
| D | 20–39 |
| E | 0–19 |

- **Uvnitř třídy:** lepší konec rozsahu třídy = horní konec pásma.
- **Krajní třídy:** u běžných potravin se A ořízne na −15 a E na 40.
- **Voda:** 100.

## 7. Prahy pro „důvody“ (knihovna důvodů v [10](10-kvalita-potravin.md))
Hranice „hodně / málo“ vychází z výživových tvrzení EU, protože jsou to zákonné definice **[zdroj: eu-1924-2006-tvrzeni.pdf, příloha]**:

| Důvod | Práh na 100 g (nápoje na 100 ml) |
|---|---|
| málo cukru | ≤ 5 g (≤ 2,5 g) |
| bez cukru | ≤ 0,5 g |
| málo soli | ≤ 0,3 g soli (0,12 g sodíku) |
| málo tuku | ≤ 3 g (≤ 1,5 g) |
| málo nasycených tuků | ≤ 1,5 g (≤ 0,75 g) |
| zdroj vlákniny | ≥ 3 g (nebo ≥ 1,5 g na 100 kcal) |
| hodně vlákniny | ≥ 6 g (nebo ≥ 3 g na 100 kcal) |
| zdroj bílkovin | bílkoviny ≥ 12 % energie |
| hodně bílkovin | bílkoviny ≥ 20 % energie |

- **Opačné prahy** („hodně soli“, „hodně cukru“) zákon EU nedefinuje.
- **[A]:** body Nutri-Score ≥ 7 za sůl (> 1,4 g), ≥ 6 za cukry (> 20 g) nebo ≥ 5 za nasycené tuky (> 5 g) = „hodně“.
- Dosavadní práh v [10](10-kvalita-potravin.md) (sůl > 1,5 g) tomu zhruba odpovídá.

**Kontext na kartě** podle referenčních hodnot z obalu: „3 g soli = 50 % ze 6 g“. **[A]** V appce ale použít 5 g (WHO), u člověka se zvýšeným tlakem vždy 5 g.

## 8. Co se nepodařilo vytáhnout
- **Stropy u hořčíku a vápníku:** zdroje dávají jen celkový obsah v těle, ne rychlost výměny. Hodnoty τ zůstávají odhad.
- **Plné znění monografií IARC a článek Mifflin 1990** nejsou stažené. Rovnice je převzatá z přílohy EFSA.
- **Jones 2008 (zásoba vitamínu D v tuku)** je za ověřovací stránkou ScienceDirect. Proto τ vitamínu D jen z poločasu 25(OH)D v krvi.
- **Hranice pro B12 a 25(OH)D pod 25 nmol/l** nejsou ze stažených dokumentů, jsou to běžné klinické hodnoty.
- **Tabulka rizik přídatných látek (éček)** ještě není. Podklady jsou v `zdroje/` (EU 1333/2008, posudky EFSA k dusitanům a dusičnanům). Je to samostatný krok.
