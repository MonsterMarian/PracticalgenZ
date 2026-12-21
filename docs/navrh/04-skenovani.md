# 04 — Skenování a přidávání

## Vstupy
| Režim | MVP | Co dělá |
|---|---|---|
| **Kód** | ano | čárový kód → výrobek |
| **Mám doma** | ano | naplnění lednice: každý kód se hned uloží, bez ptaní |
| **Vybalit nákup** | ano | sériové skenování celé tašky najednou |
| **Bez kódu** | ano | mřížka obecných potravin (ovoce, zelenina, pečivo) + množství |
| **Účtenka** | po MVP | fotka účtenky → všechny položky i ceny najednou |
| **Fotka nákupu** | po MVP | fotka nákupu (účtenka nebo věci na stole) → pravidelné věci se samy uloží do lednice |
| **Fotka jídla** | po MVP | fotka talíře → odhad jídla a porce |

Tlačítko **Skenovat** je na hlavní obrazovce a v liště vždy. Otevře rovnou kameru, přepínač režimů je nahoře.

## Režim Kód — krok za krokem
1. **Kamera čte kód** (nativní ML Kit, offline). Po přečtení telefon zavibruje.
2. **Hledání výrobku:** telefon → sdílená databáze → Open Food Facts, viz [02](02-vyrobky.md). Když je výrobek v telefonu, nečeká se na síť.
3. **Karta výrobku:** fotka, název, balení, **odznak kvality s hlavním důvodem** a případné varování „Pro tebe“ (alergen, celiakie), viz [10](10-kvalita-potravin.md). Pak otázka:
   - **Do lednice**
   - **Sním teď**
   - **Část sním, zbytek do lednice**

   Předvybraná je volba, kterou uživatel u tohoto výrobku použil naposledy **[A]**.
4. **Podle volby:**
   - **Do lednice:** počet balení (výchozí 1), místo (předvyplněné), Moje/Společné (předvyplněné), cena (předvyplněná poslední známá cena, viz [06](06-ceny.md)), spotřebujte do (předvyplněné). Všechno jde potvrdit jedním ťuknutím.
   - **Sním teď:** kolik (*Celé*, *½*, *¼*, *ks*, *g*), **kdy** (výchozí teď, jde změnit na „k obědu“ nebo čas) a náhled posunu barů.
   - **Část sním:** totéž plus zbytek automaticky do lednice.
5. **Potvrdit** → krátká potvrzovací zpráva s **Zpět** a kamera je hned připravená na další kód.

**Když výrobek už v lednici je** (stejný kód): appka se zeptá **„Máš ho už v lednici. Je to nový kus, nebo jíš z toho, co tam je?“** Tím se zabrání zdvojení.

## Mám doma — krok za krokem
Pro první spuštění a velkou inventuru. Dokud appka nezná nic doma, otevře se skener rovnou tady.
1. Každý přečtený kód se **hned uloží** s velikostí balení a fotkou, místo a trvanlivost se odhadnou. Kamera běží dál. Kód držený před kamerou se počítá jednou.
2. Když databáze nezná velikost balení, zeptá se jen na ni. Když nezná výrobek, stačí název a jde ho vyfotit.
3. **Bez kódu:** mřížka věcí, které kód nemají. Ťuknutí přidá, druhé ubere.
4. Ťuknutím na přidanou věc se upraví, kolik jí zbývá (načaté balení).

Open Food Facts pustí 15 dotazů za minutu, při překročení appka chvíli počká a zkusí to sama znovu.

**Fotky** se stáhnou jednou a zůstanou v telefonu (`src/lib/photos.ts`). Než dorazí, je vidět kresba podobné potraviny. Vlastní fotka se ukládá k výrobku, takže ji vidí i spolubydlící.

## Vybalit nákup — krok za krokem
Pro chvíli, kdy člověk přijde s taškou a chce všechno naházet do lednice.
1. Režim **Vybalit nákup**: kamera běží nepřetržitě.
2. Každý kód přidá řádek do seznamu dole. **Opakovaný sken stejného kódu zvýší počet** („Mléko 2×“).
3. **Bez kódu:** tlačítko „+ bez kódu“ (rohlíky, banány) otevře mřížku obecných potravin.
4. **Hotovo** → shrnutí:
   - u každé položky počet, místo, Moje/Společné a **cena předvyplněná z poslední ceny** (kdo chce, přepíše);
   - nahoře **obchod** (předvyplněný posledním použitým) a nepovinně **celková částka z účtenky**. Když nesedí se součtem cen, appka ukáže rozdíl, ale nic nevynucuje.
5. **Uložit:** zásoby do lednice, záznamy cen do historie a odpovídající položky z nákupního seznamu se odškrtnou, viz [05](05-nakupni-seznam.md).

## Fotka účtenky (po MVP)
1. Fotka, nebo víc fotek u dlouhé účtenky.
2. AI přečte: obchod, datum, položky (zkrácený název, množství, cena), slevy a celkovou částku.
3. **Párování řádků na výrobky:**
   - **Paměť zkratek:** když se „SUNKA KOST.100G“ v Albertu jednou spáruje s výrobkem, příště se spáruje sama. Paměť je sdílená mezi uživateli **[?] stejně jako ceny, otázka 2**.
   - **Neznámé řádky:** appka nabídne kandidáty podle názvu, uživatel vybere nebo naskenuje kód. Řádek jde i přeskočit (drogerie a podobně).
   - **Sleva** („SLEVA −10,90“) se přičte k předchozí položce a cena se označí jako **akce**.
   - **Vážené zboží** („0,532 kg × 89,90“) → množství v g a cena za kg.
4. **Kontrola:** součet položek proti celkové částce. Když nesedí, appka ukáže rozdíl.
5. **Uložit:** stejné jako u vybalení nákupu (zásoby, ceny, odškrtnutí seznamu).
6. **Dvojí nahrání stejné účtenky** (stejný obchod, datum, čas a celková částka) appka pozná a zeptá se.
7. Fotka účtenky se po uložení **smaže** a zůstanou jen přečtená data **[A]**.

## Fotka nákupu — pravidelné věci samy (po MVP) **[U]**
Uživatel přijde z nákupu, vyfotí ho a věci, které kupuje pořád, už nemusí nikde odklikávat.
1. **Fotka:** účtenka (postup výše), nebo věci vyskládané na stole či v tašce. Jde i víc fotek.
2. **AI vrátí seznam věcí:** u každé název, značku nebo kód, pokud je vidět, počet kusů a jistotu rozpoznání.
3. **Pravidelná věc** = výrobek, který domácnost za posledních 60 dní koupila aspoň 2×, nebo je připnutý v **Často kupuju** ([05](05-nakupni-seznam.md)).
4. **Pravidelné věci s vysokou jistotou se uloží hned, bez ptaní.** Do zásoby se doplní všechno, co appka o věci ví z minulých nákupů:
   - velikost balení a počet kusů z fotky,
   - místo (lednice / mrazák / spíž) a Moje/Společné jako minule,
   - spotřebujte do odhadem z obvyklé trvanlivosti,
   - cena z účtenky, jinak poslední známá (označená jako předvyplněná, viz [06](06-ceny.md)),
   - odškrtnutí odpovídajících položek z nákupního seznamu.
5. **Ostatní věci** (nové, nejisté, nebo AI váhá mezi dvěma výrobky) jdou do krátkého seznamu ke kontrole, stejného jako u Vybalit nákup: ťuk potvrdí, jde vybrat jiný výrobek nebo naskenovat kód.
6. **Výsledek:** „Uloženo 9 věcí, 2 ke kontrole.“ U automaticky uložených je **Zpět** (celé uložení) a každou jde ťuknutím opravit nebo odebrat.
7. **Učení:** když uživatel automaticky uloženou věc opraví na jiný výrobek, appka si to zapamatuje jako paměť zkratek u účtenky a ta věc se příště sama neuloží, dokud ji 2× nepotvrdí.
8. **Stejný nákup dvakrát** (účtenka i fotka věcí, nebo dvě fotky téže tašky během 2 hodin): appka spáruje věci místo zdvojení a zeptá se jen na rozdíly.
9. **Vypínač** v nastavení: „Pravidelné věci ukládat samy“ (výchozí zapnuto). Vypnuto = všechno jde do seznamu ke kontrole.

## Fotka jídla (po MVP)
1. Fotka talíře.
2. AI vrátí složky s odhadem gramů („rýže ~200 g, kuře ~120 g, omáčka ~80 g“).
3. Uživatel upraví posuvníky a složky přidá nebo ubere.
4. Uloží se jako záznam jídla s příznakem **odhad**. Nemění lednici, pokud uživatel nezvolí „bylo z lednice“.
5. **Moje jídla:** opakované jídlo (oběd v menze) jde uložit a příště zapsat jedním ťuknutím, i bez fotky. Tohle bude i v MVP, ručně ze složek **[A]**.

## Okrajové případy
| Situace | Chování |
|---|---|
| Uživatel nepovolí kameru | vysvětlení, proč ji appka potřebuje, a tlačítko do nastavení; mezitím jde kód opsat ručně |
| Kód nejde přečíst (pomačkaný obal) | po 5 s nabídka „Opsat kód“ |
| Bez internetu, výrobek není v telefonu | uloží se kód + obecná potravina + množství; výrobek se dohledá později (viz [02](02-vyrobky.md)) |
| Kód z jiného světa (kniha, QR) | „Tohle není potravina“ |
| Váhové zboží (kód 20–29) | viz [02](02-vyrobky.md) |
| Zapsáno omylem | Zpět (10 s), později přes historii zásoby nebo záznamů jídla |
