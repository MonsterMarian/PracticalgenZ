# 02 — Výrobky a obecné potraviny

## Dva druhy „věcí“
1. **Výrobek:** konkrétní zboží (Kostelecká šunka 100 g, EAN 859…).
2. **Obecná potravina:** položka výživové databáze (šunka vepřová vařená, banán, rýže bílá).

Každý výrobek je **napárovaný na jednu obecnou potravinu**. Vazba slouží ke třem věcem:
- **dopočet živin,** které na obalu nejsou (vitamíny, minerály);
- **recepty:** recept chce „šunku“ a pozná, že Kostelecká šunka je šunka;
- **ikona,** když výrobek nemá fotku.

Ovoce, zelenina a pečivo bez kódu se zadávají rovnou jako obecná potravina.

## Co výrobek obsahuje
| Údaj | Poznámka |
|---|---|
| EAN | může chybět (výrobek zadaný ručně bez kódu) |
| název, značka | |
| fotka | z Open Food Facts, od uživatele, nebo žádná (pak ikona obecné potraviny) |
| velikost balení + jednotka | g, ml, nebo ks |
| počet kusů v balení | např. 4 × 150 g jogurt → 4 ks po 150 g |
| hmotnost 1 kusu | u ks (vejce ≈ 60 g); výchozí z obecné potraviny |
| hustota | jen pro ml; výchozí 1 g/ml |
| výživové hodnoty na 100 g/ml | z obalu; každá hodnota nese zdroj |
| obecná potravina | vazba (viz výše) |
| oddělení v obchodě | pro seskupení seznamu; výchozí z kategorie |
| výchozí trvanlivost | zavřené / po otevření (dny); výchozí z kategorie, nepovinné |
| složení (text) | z Open Food Facts nebo z fotky; podklad pro hodnocení kvality ([10](10-kvalita-potravin.md)) |
| přídatné látky (seznam éček) | ze složení |
| alergeny | 14 alergenů EU; podklad pro varování „Pro tebe“ |
| skupina NOVA (1–4) | míra zpracování; z Open Food Facts, u obecných potravin ze startovní sady |
| obsah alkoholu (% obj.) | jen u nápojů |
| kategorie | z Open Food Facts; podle ní se poznají zvláštní rizika (zpracované maso, energetický nápoj) |

**Sůl a sodík:** obal uvádí sůl, my počítáme i sodík (sodík = sůl ÷ 2,5).

## Odkud se výrobek vezme (pořadí hledání)
1. **Telefon:** výrobky, které domácnost už měla, jsou uložené offline.
2. **Sdílená databáze appky** (`genz_products`): výrobky, které už někdo z uživatelů zadal nebo opravil.
3. **Open Food Facts:** výsledek se uloží do sdílené databáze, příště se už nehledá **[F1: licence ODbL a podmínky API]**.
4. **Nenalezeno:** ruční zadání (níže).

## Výrobek nenalezen — ruční zadání
Postup musí jít zvládnout do 60 s. Povinný je jen název, zbytek je nepovinný.
1. **Fotka přední strany** (nepovinná, slouží jako obrázek).
2. **Název.** Appka hned nabídne obecnou potravinu podle podobnosti názvu, uživatel ji potvrdí nebo vybere jinou.
3. **Velikost balení**, např. 100 g.
4. **Výživa z obalu:** formulář se 7 povinnými údaji z obalu (energie, tuky, nasycené, sacharidy, cukry, bílkoviny, sůl), všechny nepovinné.
   - Když je uživatel přeskočí, použijí se hodnoty z obecné potraviny a výrobek se označí jako „odhad“.
   - Po MVP: vyfotit tabulku a AI ji přečte.
5. **Složení** (nepovinné): fotka složení. V MVP se jen uloží a zobrazí. Po MVP z ní AI přečte text a éčka. Bez složení je hodnocení kvality „neúplné“ ([10](10-kvalita-potravin.md)).
6. **Uložit** → výrobek jde do sdílené databáze. Zadané hodnoty mají přednost před obecnou potravinou.

**Bez internetu:** uloží se jen kód a uživatel vybere obecnou potravinu a množství. Výrobek se dohledá, až bude signál, a když se najde, údaje se doplní.

## Opravy výrobků (sdílená databáze)
- **Opravit výrobek může kdokoli:** název, balení, výživu, fotku, obecnou potravinu **[?] viz otázka 3**.
- Každá oprava se uloží do **historie výrobku** (kdo, kdy, co). Stará verze jde vrátit.
- **Ochrana proti nesmyslům:**
  - hodnoty mimo fyzikální meze se nepřijmou (např. víc než 100 g bílkovin na 100 g, energie nesedí s makry o víc než 20 %);
  - limit 50 oprav na uživatele za den.
- **Záznamy jídla, které už proběhly, se opravou nemění.** Ukládají si vlastní kopii živin, viz [07](07-vyziva.md).

## Zvláštní případy
| Případ | Řešení |
|---|---|
| **Váhové zboží od pultu** (šunka od pultu, maso, sýr). Kód začíná **20–29**, je to vnitřní kód obchodu se zakódovanou váhou nebo cenou | appka kód pozná a nehledá ho v databázích. Zkusí z něj vyčíst váhu nebo cenu (formát se liší podle obchodu), jinak se zeptá. Uživatel vybere obecnou potravinu (šunka vepřová) a potvrdí váhu **[F1: formáty kódů českých řetězců]** |
| **Multipack** (4 × jogurt): kód balíku se liší od kódu kusu | balík = výrobek s počtem kusů 4; do lednice jde jako 4 ks |
| **Ovoce a zelenina bez kódu** | výběr z mřížky obecných potravin s ikonami + množství v ks nebo g (1 banán ≈ 120 g) |
| **Stejný kód, jiný výrobek** (obchody kódy recyklují) | když uživatel opraví název tak, že je výrobek úplně jiný, appka se zeptá „Jde o jiný výrobek se stejným kódem?“ a založí novou verzi výrobku |
| **Změna receptury** (výrobce změní složení) | oprava výživy prostě platí od teď; staré záznamy jídla mají vlastní kopii |
| **Zmenšení balení při stejném kódu** | oprava velikosti balení; ceny si pamatují balení, ke kterému patřily, viz [06](06-ceny.md) |

## Obecné potraviny (výživová databáze)
- **Zdroj:** USDA FoodData Central (volné dílo) a/nebo česká nutriční databáze **[F1: licence, pokrytí, kvalita mikroživin]**.
- **Český název:** USDA je anglicky. Startovní sada **~500 nejčastějších potravin** se ručně přeloží a zkontroluje **[A]**. Každá má:
  - český název a synonyma (pro hledání a párování),
  - ikonu, kategorii a oddělení v obchodě,
  - hmotnost kusu, typickou porci a výchozí trvanlivost,
  - kompletní živiny na 100 g.
- **Sada je jen ke čtení,** mění se jen aktualizací appky. Uživatelé ji neopravují.
- **Párování výrobku na obecnou potravinu:**
  - v MVP podle kategorie z Open Food Facts a podobnosti názvu (synonyma), uživatel potvrdí;
  - po MVP: AI návrh.
