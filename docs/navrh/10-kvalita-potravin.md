# 10 — Kvalita potravin a odůvodnění

## Proč
Kalorie a živiny neřeknou všechno **[U]**. Pivo a chleba mají na 100 g podobně energie, jenže:
- pivo obsahuje alkohol, který je podle WHO karcinogen a pro který neexistuje bezpečná dávka;
- celozrnný chleba přináší vlákninu.

Appka proto u každé potraviny ukáže **hodnocení kvality** a hlavně **proč**: co v ní je a jaký to může mít na člověka účinek **[U]**.

## Co uživatel uvidí
**Na kartě výrobku** (po skenu, v lednici, na seznamu):
- **Odznak:** barva + slovo + číslo 0–100.

  | Skóre | Slovo | Barva |
  |---|---|---|
  | 80–100 | Výborné | tmavě zelená |
  | 60–79 | Dobré | zelená |
  | 40–59 | Průměrné | žlutá |
  | 20–39 | Slabé | oranžová |
  | 0–19 | Špatné | červená |

- **Jedna věta s hlavním důvodem:** „Obsahuje alkohol“ / „Hodně soli“ / „Celozrnné, hodně vlákniny“.

**Po ťuknutí na odznak (detail hodnocení):**
1. **Tři dílčí proužky:** Výživa / Zpracování / Přídatné látky (viz výpočet).
2. **Seznam důvodů** seřazený podle váhy, nejdřív to špatné, pak to dobré. Každý důvod má:

   | Část | Příklad (pivo 0,5 l) |
   |---|---|
   | **co** | Alkohol: 20 g v 0,5 l |
   | **účinek na tebe** | Alkohol je pro tělo toxický. Už malé množství pravidelně zvyšuje riziko několika druhů rakoviny. Krátkodobě zhoršuje spánek a odvodňuje. |
   | **v kontextu** | Tohle je 2 standardní dávky alkoholu. |
   | **síla důkazů** | silné / střední / slabé |
   | **zdroj** | WHO, IARC (skupina 1) — odkaz |

3. **„Pro tebe“** (jen když se ho něco týká, podle profilu z [07](07-vyziva.md)):
   - ⚠️ „Obsahuje lepek, máš zadanou celiakii“ (alergeny a omezení jsou vždy nahoře a červeně);
   - „Máš vysoký tlak: tohle balení má 60 % denního limitu soli“;
   - „Jsi těhotná: alkohol v žádném množství“.
4. **Co chybí:** když nejsou známé složení nebo přídatné látky, je u proužku „nevíme, nehodnoceno“ a skóre je označené jako **neúplné**.

**Hodnocení je pro všechny stejné** (výrobek má jedno skóre, jde ho porovnat s jiným). **Osobní je jen sekce „Pro tebe“** **[A]**. Kdyby se skóre měnilo podle člověka, nedalo by se porovnávat ani sdílet.

## Výpočet skóre **[A]**
```
skóre = 0,6 × Výživa + 0,2 × Zpracování + 0,2 × Přídatné látky
skóre = min(skóre, strop za zvláštní rizika)
```

### 1. Výživa (0–100)
- **Podklad:** **Nutri-Score** (oficiální evropský algoritmus, verze 2022 pro potraviny a 2023 pro nápoje; tabulky bodů v [11](11-cisla-pro-vypocty.md) kap. 6), spočítaný z hodnot na 100 g/ml.
  - Penalizuje energii, cukry, nasycené tuky a sůl.
  - Kladně hodnotí vlákninu, bílkoviny a podíl ovoce, zeleniny, luštěnin a ořechů.
- **Převod na 0–100:** lineárně v rámci třídy (A = 80–100 … E = 0–19), takže hranice tříd sedí na hranice odznaků ([11](11-cisla-pro-vypocty.md) kap. 6).
- **Počítáme ho sami** z výživových hodnot, nepřebíráme ho. Funguje tak i u výrobků bez Nutri-Score na obalu a u obecných potravin.

### 2. Zpracování (0–100)
- **Podklad:** skupina **NOVA** z Open Food Facts:
  - 1 nezpracované (jablko, rýže) = 100
  - 2 kulinářské přísady (olej, máslo) = 75
  - 3 zpracované (sýr, chleba z pekárny) = 50
  - 4 ultrazpracované (sladkosti, instantní polévky, většina uzenin) = 15
- **Obecné potraviny** mají NOVA zadanou ve startovní sadě.

### 3. Přídatné látky (0–100)
- Každé „éčko“ ze složení má v **tabulce přídatných látek** jednu ze tří úrovní rizika:

  | Úroveň | Odečet | Příklad |
  |---|---|---|
  | bez rizika | 0 | E300 vitamín C |
  | omezené riziko | −10 | některá barviva s upozorněním |
  | zvýšené riziko | −30 | dusitany v uzeninách (E250) |

- **Začíná se na 100** a skóre nejde pod 0.
- **Tabulka** vychází z přehodnocení EFSA a IARC, u každé látky je zdroj a datum přehodnocení **[F1]**. Sestaví se jednou (AI návrh + kontrola proti zdrojům) a přibalí se do appky jako data.

### Stropy za zvláštní rizika
Některé věci jsou tak podstatné, že je dobrý Nutri-Score nesmí „přebít“:

| Riziko | Strop skóre | Proč (zdroj) |
|---|---|---|
| **alkohol** (> 0,5 % obj.) | 15 | karcinogen skupiny 1, bez bezpečné dávky (WHO, IARC) |
| **zpracované maso** (uzeniny, šunka, salám, slanina) | 40 | karcinogen skupiny 1, rakovina tlustého střeva (IARC 2015) |
| **průmyslové trans tuky** (částečně ztužené tuky ve složení) | 30 | srdeční choroby (WHO) |
| **energetický nápoj** | 30 | kofein + cukr; nevhodné pro děti a mladistvé (EFSA, výrobci sami) |

Kategorie rizik pozná appka z kategorie Open Food Facts, ze složení nebo z obecné potraviny. **Seznam stropů je uzavřený.** Nový strop přidá jen vývojář, se zdrojem **[A]**.

## Knihovna důvodů a účinků
Texty „účinek na tebe“ **negeneruje AI za běhu**. Jsou to předem napsané a zkontrolované texty, stejné pro všechny výrobky se stejným důvodem **[A]**.

- **Jeden důvod = jeden záznam:**
  - klíč (např. `salt_high`, `alcohol`, `processed_meat`, `fiber_high`, `wholegrain`, `e250`);
  - práh, od kdy platí: „málo“ podle výživových tvrzení EU (např. sůl ≤ 0,3 g/100 g), „hodně“ podle bodů Nutri-Score (např. sůl > 1,4 g/100 g), viz [11](11-cisla-pro-vypocty.md) kap. 7;
  - **krátký text** (jedna věta na kartu) a **dlouhý text** (účinek);
  - síla důkazů, zdroj (odkaz) a datum poslední kontroly.
- **Rozsah v MVP:** ~40 důvodů. Sůl, cukry, nasycené tuky, vláknina, bílkoviny, celozrnné, ovoce/zelenina/luštěniny, NOVA 4, alkohol, zpracované maso, trans tuky, energetický nápoj, ~20 nejčastějších éček.
- **Čísla v kontextu** dopočítá appka: „3 g soli = 60 % denního limitu 5 g“, „20 g alkoholu = 2 standardní dávky“. Na denní limit jde přepočítat porce, kterou člověk obvykle jí, nebo celé balení.
- **Vznik textů:** napíše je AI podle zdrojů, pak je člověk zkontroluje. Každý text cituje svůj zdroj.

## Tón **[A]**
Přímo a lidsky („alkohol je pro tělo toxický“), ale **každé tvrzení musí mít zdroj a sílu důkazů**. Žádná „jedovatá“ nálepka na konkrétní značku bez podkladu. Důvody:
- **Poctivost:** u slabých důkazů (např. sladidla) appka napíše „důkazy jsou zatím slabé“, nestraší.
- **Právní riziko:** appka Yuka ve Francii prohrála spor s výrobci uzenin kvůli tomu, jak psala o dusitanech **[F1: ověřit detaily]**. Hodnotíme proto složení a kategorie podle zdrojů, ne značky.
- **Nesmí to tlačit k poruchám příjmu potravy** ([07](07-vyziva.md), Bezpečnost): hodnotí se jídlo, ne člověk. Žádné „snědl jsi špatné jídlo“.

## Kde všude se hodnocení projeví
| Místo | Jak |
|---|---|
| Karta výrobku po skenu ([04](04-skenovani.md)) | odznak + hlavní důvod; „Pro tebe“ varování hned viditelně |
| Lednice ([03](03-lednice.md)) | barevná tečka v rohu dlaždice; filtr „Seřadit podle kvality“ |
| Nákupní seznam ([05](05-nakupni-seznam.md)) | barevná tečka; po MVP **lepší alternativa**: stejná kategorie, vyšší skóre, podobná nebo nižší cena |
| Recepty ([08](08-recepty.md)) | hodnocení receptu = Výživa z živin porce + podíl surovin NOVA 4; vstupuje do řazení |
| Bary ([07](07-vyziva.md)) | **týdenní bary „Hlídat“**: alkohol (standardní dávky/týden), zpracované maso (g/týden), ultrazpracované (% energie). **[?] otázka 5** |

Nastavení **„Zobrazovat hodnocení“** (výchozí zapnuto). Kdo nechce být hodnocen, vypne odznaky a nechá si jen varování „Pro tebe“ **[A]**.

## Okrajové případy
| Situace | Chování |
|---|---|
| Výrobek bez složení (jen výživa) | spočítá se jen Výživa; Zpracování a Přídatné látky „nevíme“; skóre „neúplné“ = jen Výživa a stropy, které jde poznat z kategorie |
| Výrobek bez výživy i složení | žádné skóre, výzva „pomoz doplnit“ (vyfotit tabulku a složení) |
| Nealkoholické pivo (≤ 0,5 %) | strop za alkohol neplatí; hodnotí se jako nápoj (cukry) |
| Čistá voda, nesladký čaj | Výborné (zvláštní pravidlo pro nápoje bez energie, jako v Nutri-Score) |
| Olej, máslo (Nutri-Score je přísný na tuky) | hodnotí se podle pravidel Nutri-Score pro tuky; v detailu poznámka „v malém množství běžná součást vaření“ |
| Doplněk stravy | nehodnotí se, jen „Pro tebe“ (např. dávka nad horní mez) |
| Složení se opravou výrobku změní | skóre se přepočítá; je to výpočet, neukládá se natvrdo |
