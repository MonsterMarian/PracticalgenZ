# 07 — Výživa a bary

## Záznam jídla
Bary se počítají **jen ze záznamů jídla**. Záznam vznikne:
- ze zásoby („snědl jsem“);
- ze skenu („sním teď“, i bez lednice: svačina z automatu);
- z obecné potraviny (jablko);
- z porce receptu;
- z jedné věty, řečené nebo napsané (níže);
- z „Mých jídel“;
- z fotky jídla (po MVP);
- z doplňku stravy (níže).

| Údaj | Poznámka |
|---|---|
| kdo, kdy | čas jde zpětně změnit („k obědu“) |
| jídlo dne | snídaně / oběd / večeře / svačina, doplní se podle času |
| co a kolik | v gramech (přepočteno z ks, ml, zlomku balení) |
| **kopie živin** | spočítané v okamžiku zápisu; pozdější oprava výrobku záznam nezmění |
| příznak u každé živiny | **z obalu** / **odhad** (z obecné potraviny, z fotky) |

Záznam jde upravit nebo smazat. Bary se pak přepočítají. Model se počítá v telefonu ze záznamů za posledních 180 dní, takže změna minulosti se projeví hned.

**Den začíná ve 4:00 ráno** **[A]**. Pizza ve 2 v noci patří ještě ke včerejšku.

## Zápis jednou větou
„Dělám si tři vejce, osminu másla, trochu pepře a tři plátky šunky, celkem je jich v balení osm.“
- **Řeč na text** převádí rozpoznávač v telefonu (`src/lib/dictation.ts`). Kde není, píše se.
- **Text na suroviny** rozebírá `src/lib/spoken.ts`: pravidla v telefonu, zdarma a bez signálu, není to jazykový model. Zná potraviny z appky a výrobky z domova, kusy, plátky, lžíce, zlomky balení a „trochu“. Co nepozná, vypíše.
- Přednost má to, co je doma. Zlomek balení a plátek se počítají z jeho skutečné velikosti. Řečený počet plátků v balení se u výrobku zapamatuje.
- Před uložením je vidět každé množství, kolik zbude doma a posun barů. Uložením se jídlo zapíše a ubere z lednice, Zpět vrátí obojí.

## Doplňky stravy
Vitamín D v kapslích, multivitamín nebo hořčík zásadně mění bary, a bez nich by appka radila špatně.
- **Zadání:** doplněk se naskenuje (je-li v databázi), nebo zadá ručně (název + obsah živin v jedné dávce).
- **„Beru denně“:** opakovaný záznam. Každý den se započítá sám, dokud ho uživatel nevypne. Ráno je dlaždice „Dnešní doplňky ✓“ a jedním ťuknutím jde odškrtnout „dnes ne“ **[A]**.

## Voda
- **Rychlé tlačítko** +250 ml (sklenice) a +500 ml (láhev). Kohoutková voda se neskenuje.
- **Bar vody** = nápoje + voda obsažená v jídle (z obecné potraviny).

## Které živiny
| Skupina | MVP | Po MVP |
|---|---|---|
| Energie a makra | energie, bílkoviny, sacharidy, tuky, vláknina, voda | omega-3 |
| Hlídat (nepřekroč) | sůl, cukry, nasycené tuky | alkohol, kofein |
| Vitamíny | A, C, D, B12, folát | E, K, B1, B2, B3, B5, B6, B7 |
| Minerály | železo, vápník, hořčík, draslík, zinek | selen, jód, fosfor |

Jód by dával smysl jako další, ale USDA SR Legacy ho neuvádí a číslo bez dat by lhalo.

## „Máš dost?“
Hlavní otázka přehledu ve všech vzhledech: kolik z 12 živin (bez vody) je v zeleném pásmu, od nejslabší. Přepíná se **Dnes** (dnešní příjem proti doporučení) a **Dlouhodobě** (zásoba v těle). Dokud je zásoba odhad, otevře se Dnes. Pod tím je, co z domova nejslabší živinu doplní. Recepty jsou až v detailu živiny a na konci lišty.

**Referenční hodnoty:**
- Zdroj: **EFSA** (hodnoty v [11](11-cisla-pro-vypocty.md)). Pro každou živinu podle věku, pohlaví, těhotenství a kojení:
  - **doporučený příjem** (PRI, případně AI),
  - **průměrná potřeba** (AR), kde existuje,
  - **horní bezpečná mez** (UL), kde existuje.
- **Chybějící údaje v profilu** **[A]:**
  - věk 25;
  - pohlaví neuvedeno = průměr hodnot pro muže a ženy, u železa vyšší z obou;
  - bez váhy a výšky = energie podle evropské referenční hodnoty 2000 kcal.

## Tři typy barů
| Typ | Živiny | Co bar ukazuje | Zelené pásmo |
|---|---|---|---|
| **Zásoba** | vitamíny, minerály, vláknina, voda, bílkoviny | model zásoby v těle (níže) | 80 % doporučení až horní mez |
| **Trefa** | energie | dnešní příjem vůči cíli + týdenní rozpočet | cíl ± 10 % |
| **Nepřekroč** | sůl, cukry, nasycené tuky, alkohol | součet za dnešní den | do 80 % limitu; 80–100 % oranžová; nad limit červená |
| **Hlídat za týden** **[?] otázka 5** | alkohol (standardní dávky), zpracované maso (g), ultrazpracované potraviny (% energie) | součet za posledních 7 dní | podle WHO/WCRF, viz [11](11-cisla-pro-vypocty.md) kap. 5 (alkohol bez zeleného pásma); souvisí s hodnocením kvality ([10](10-kvalita-potravin.md)) |

**Barvy u zásob:**
- pod 50 % červená, 50–80 % oranžová;
- 80 % až horní mez zelená;
- nad horní mezí fialová s vysvětlením „víc není lepší“.

U energie appka **nepoužívá červenou** pro „snědl jsi moc“, jen neutrální barvu a číslo, viz kap. Bezpečnost **[A]**.

## Model zásob v těle **[U: schváleno]**
Bar „zásoba“ neukazuje dnešní součet, ale odhad toho, kolik živiny má tělo teď k dispozici.

Pro každou živinu *n*:
```
Z(t) = Z(t₀) · e^(−(t − t₀) / τ)  + příjem (v okamžiku jídla)
Z    = min(Z, strop)
bar  = Z / (D · τ)
```
| Symbol | Význam |
|---|---|
| `τ` | časová konstanta ve dnech, jak dlouho tělo živinu drží |
| `D` | doporučený denní příjem pro tohoto člověka |
| `D · τ` | **průměrná zásoba člověka, který jí každý den přesně doporučené množství** = 100 % baru |
| `strop` | nad tento strop tělo přebytek nevstřebá nebo vyloučí; u vitamínů rozpustných ve vodě nízký (megadávka vitamínu C nevydrží týden), u rozpustných v tucích vysoký |
| `k` | osobní koeficient vstřebávání, výchozí 1,0, mění ho jen krevní testy (níže); příjem se násobí `k` |

**Krátké τ** (pod 1 den) se chová jako denní počítadlo. **Dlouhé τ** se pohybuje pomalu a jedna dobrá porce vydrží týdny.

**τ a stropy jsou ověřené proti posudkům EFSA, podrobně v [11](11-cisla-pro-vypocty.md) kap. 3.**
- U železa a B12 je skutečné τ roky, takže appka ho omezuje na 60 dní. Bar pak ukazuje, jak dobře člověk živinu jí za poslední ~2 měsíce **[A]**. V detailu baru je věta „Tělo má zásobu na měsíce až roky. Bar ukazuje, jak ji doplňuješ.“

| Živina | τ (dny) | strop (% z 100 %) |
|---|---|---|
| voda | 0,5 | 150 |
| bílkoviny | 1 | 200 |
| vláknina | 1 | 200 |
| draslík | 2 | 150 |
| vápník | 7 | 150 |
| zinek | 7 | 150 |
| vitamín D | 21 | 250 |
| hořčík | 30 | 150 |
| vitamín C | 34 | 130 |
| vitamín A | 60 | 200 |
| folát | 60 | 200 |
| železo | 60 | 300 |
| vitamín B12 | 60 | 400 |

### Start nového uživatele **[A]**
- Při startu od nuly by byly dlouhé bary (B12, železo) týdny červené, i když člověk jí normálně. To by byla lež.
- **Proto všechny zásoby začínají na 100 %** s nápisem „zatím odhad, potřebuju víc dní“.
- Varování (červená, oranžová, doporučené recepty) se u živiny zapnou, až má uživatel **min(τ, 14) dní** zápisů.

### Nezapsané dny **[A]**
Když člověk jeden den nic nezapíše, model by si myslel, že nic nejedl, a bary by spadly. To je další lež.
- **Den je kompletní,** když má aspoň 60 % cílové energie, nebo když uživatel ťukne „Dnes mám zapsáno vše“.
- **Nekompletní uplynulý den** se pro model doplní **osobním průměrem** z posledních 14 kompletních dnů (dokud žádný není, tak 100 % doporučení). V historii je šrafovaný.
- **Dnešek se nedoplňuje,** den ještě běží.

### Vitamín D a slunce
Většinu vitamínu D tělo vyrobí ze slunce a appka slunce nevidí. U baru vitamínu D je proto trvalá poznámka **„jen z jídla a doplňků, slunce nepočítám“**. Přesnější je jen přes krevní test (níže).

## Profil a cíl (všechno nepovinné **[U]**)
| Údaj | K čemu | Bez něj |
|---|---|---|
| věk, pohlaví | referenční hodnoty | výchozí (viz výše) |
| výška, váha | bazální metabolismus (vzorec Mifflin-St Jeor), bílkoviny na kg | energie 2000 kcal, bílkoviny podle referenční hodnoty |
| aktivita | koeficient 1,4 sedavá / 1,6 lehká / 1,8 aktivní / 2,0 velmi aktivní | 1,6 |
| cíl | viz níže | Udržet |
| krevní tlak (horní/dolní, ručně) | sůl a draslík | standard |
| stav | těhotenství, kojení, vegan, vegetarián, sport | — |
| omezení | celiakie, laktóza, alergie (14 alergenů EU), cukrovka | — |

**Cíle:**
- **Udržet:** energie = odhad výdeje.
- **Hubnout:**
  - výdej − 15 %, tempo nastavitelné do max. 0,5 kg/týden;
  - **nikdy pod bazální metabolismus** a nikdy pod 1500 kcal (muži) / 1200 kcal (ženy).
- **Nabrat:** výdej + 10 %.
- **Nabrat svaly:** výdej + 10 %, bílkoviny 1,6 g/kg.
- **Jen jíst zdravě:** energie je vidět, ale bez cíle. Důraz je na zásoby.

**Bílkoviny:** 0,83 g/kg (standard, EFSA), 1,4 g/kg (sport, spodní hranice ISSN), 1,6 g/kg (svaly).

**Bazální metabolismus** podle Mifflin-St Jeor, koeficienty z přílohy EFSA ([11](11-cisla-pro-vypocty.md) kap. 2). Úrovně aktivity 1,4 / 1,6 / 1,8 / 2,0 odpovídají PAL podle EFSA.

**Krevní tlak** (pásma podle ESC 2024, zdroj v `zdroje/`):
- **pod 120/70:** standard.
- **120–139 / 70–89 (zvýšený tlak):** limit soli 5 g/den a vyšší cíl draslíku.
- **140/90 a výš (hypertenze):** totéž + poznámka „tohle už je vysoký tlak, řeš ho s lékařem“.
- **180/120 a výš:** jen zpráva „obrať se na lékaře“, nic víc.

V první verzi tu byla hranice 130/80 z paměti. Opraveno podle ESC 2024.

**Těhotenství a kojení:**
- hodnoty EFSA, alkohol 0, hlídání vitamínu A;
- trvalá poznámka „řiď se lékařem“.

**Cukrovka:**
- cukry jsou zvýrazněné a recepty jdou filtrovat na méně cukru;
- **žádné rady k inzulinu ani dávkování.**

## Týdenní rozpočet energie **[A]**
- **Cíl × 7 = týdenní rozpočet.** Na detailu energie je vidět „tento týden zbývá X kcal“ a průměr na zbylé dny.
- **Přestřelená sobota:** appka rozloží rozdíl do zbývajících dnů. Denní cíl ale nikdy nespadne pod spodní hranici (viz Hubnout).

## Učení z váhy (po MVP)
- **Váha:** nepovinná, ideálně jednou týdně, ve stejnou denní dobu.
- **Trend váhy:** vyhlazený průměr (exponenciální, α = 0,1 na den), aby výkyvy vody a cyklu nic nerozhodily.
- **Start:** učení se zapne až po 3 týdnech dat. Prvních 14 dní po změně cíle se ignoruje, protože na začátku hubnutí jde hlavně voda a glykogen a výdej by vyšel přeceněný ([11](11-cisla-pro-vypocty.md) kap. 2, Hall 2011, Thomas 2013).
- **Jednou týdně:** když je za posledních 14+ dní aspoň 80 % dnů kompletních:
  ```
  výdej_pozorovaný = průměrný příjem − (změna trendu v kg × 7700) / počet dní
  výdej_nový       = 0,7 · výdej_starý + 0,3 · výdej_pozorovaný   (změna max ± 150 kcal)
  ```
- **Když je dnů málo,** učení se pozastaví a appka řekne proč („za poslední 2 týdny máš zapsané jen 6 dní“).
- Tohle je měřitelná podoba toho, „jak rychle kdo spaluje“ **[U: počítat podle člověka]**.

## Krevní testy (po MVP, nepovinné **[U]**)
- **Podporované:** vitamín D (25(OH)D), B12, folát, feritin (železo). Zadává se hodnota, jednotka (appka převede) a datum.
- **Porovnání:** appka porovná výsledek (nízký / hraniční / v normě / vysoký podle hranic v [11](11-cisla-pro-vypocty.md) kap. 4) s průměrem modelu za 4 týdny před odběrem:
  - u feritinu se nejdřív zeptá na nemoc v posledních 2 týdnech (zánět feritin zvedá, hranice je pak 70 µg/l místo 15);
  - test nízký, model ≥ 100 % → `k` té živiny −0,15;
  - test v normě nebo vysoký, model < 80 % → `k` +0,15;
  - `k` se drží v mezích 0,5–1,5.
- **Vysvětlení:** u změny appka napíše, co upravila a proč. U nízkého výsledku vždy dodá „poraď se s lékařem“.

## Obrazovka Dnes
1. **Nahoře:** energie (dnes + týden) a bílkoviny.
2. **Potřebuje pozornost:** 3 nejslabší zásoby (jen ty, které už nejsou ve „zatím odhad“).
3. **Skupiny** Vitamíny, Minerály, Hlídat: sbalené, rozbalí se ťuknutím.
4. **Velké tlačítko Skenovat.**

**Detail baru:**
- graf zásoby za 30 dní;
- dnešní příjem;
- co bar nejvíc plnilo;
- **recepty, které ho doplní** z toho, co je v lednici ([08](08-recepty.md));
- podíl odhadnutých hodnot (šrafování).

**Náhled posunu** před každým „sním“: průhledné prodloužení baru u energie a u 3 živin, které se posunou nejvíc.

## Bezpečnost
Uživatelé jsou mladí a část z nich je ohrožená poruchami příjmu potravy.
- **Žádné diagnózy,** jen „odhad“ a „wellness“. U zdravotních stavů vždy poznámka „řiď se lékařem“.
- **Spodní hranice energie** (výše) a maximální tempo hubnutí 0,5 kg/týden.
- **Kdo má BMI pod 18,5, nemůže zvolit Hubnout.** Kdo je mladší 18 let, má místo Hubnout volbu „Jíst zdravě“ a doporučení probrat cíl s lékařem **[A]**.
- **Přepínač „Skrýt kalorie“:** energie zmizí z celé appky a zůstanou jen zásoby živin.
- **Žádné řady dnů („streaky“), tresty ani červená za přejedení.**
- **Odkaz na pomoc** při poruchách příjmu potravy v Profilu (česká organizace **[F1]**).
- **Zdravotní údaje** jsou citlivá data (GDPR čl. 9): výslovný souhlas při prvním zadání, uložení jen pod účtem uživatele, nikdy v domácnosti, export a smazání kdykoli.
