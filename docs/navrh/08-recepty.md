# 08 — Recepty

## Recept
| Údaj | Poznámka |
|---|---|
| název, fotka, postup v krocích | |
| počet porcí | jde přepočítat |
| čas přípravy | |
| **vybavení** | např. *jen varná konvice*, *mikrovlnka*, *jedna plotýnka*, *trouba*, *mixér*. Na koleji často není trouba **[A]** |
| suroviny | obecná potravina + množství + jednotka (g, ml, ks, lžíce…); příznak *nepovinná* |
| štítky | dieta (vegan, vegetarián, bez lepku, bez laktózy), alergeny, druh jídla (snídaně, hlavní, svačina) |
| zdroj | databáze / vlastní (domácnost) / AI |
| živiny na porci | **počítá je appka ze surovin**, nikdy se nepřebírají z textu receptu |

## Zdroje receptů
1. **Databáze:** zdroj s licencí, která dovoluje použití, zatím není vybraný **[F1]**. **Záloha [A]:** vlastní sada 30 levných receptů v `src/lib/recipe-book.ts`. Původně ji napsala AI. **2026-12-23 je porovnaná s vydanými recepty** (Apetit, Rohlík Chef, BBC Good Food, Skrblík) a poměry, časy i postupy jsou podle nich opravené, viz [Podle čeho jsou recepty](#podle-čeho-jsou-recepty). Text je vlastní, ze zdrojů se nepřebírá.
2. **Vlastní recepty domácnosti** **[A, v MVP]:** recepty od mámy, oblíbené. Vidí je jen domácnost. Zadávají se ve formuláři: suroviny vybrané z obecných potravin a postup.
3. **AI recepty (po MVP)** **[U]**, viz níže.

## Podle čeho jsou recepty
Ze zdroje jsou poměry, časy a pořadí kroků. Není to přesná kopie: suroviny jsou zjednodušené na to, co je levné a v sadě potravin, a dávka přepočítaná.

| Recept | Zdroj |
|---|---|
| Ovesná kaše s banánem | [Apetit](https://www.apetitonline.cz/recept/dokonala-ovesna-kase) |
| Vločky přes noc | [Rohlík Chef](https://www.rohlik.cz/chef/969-ovesna-kase-pres-noc), [BBC Good Food](https://www.bbcgoodfood.com/recipes/overnight-oats) |
| Banánové lívanečky | [Cookpad](https://cookpad.com/us/recipes/730146), [BBC Good Food](https://www.bbcgoodfood.com/recipes/banana-oat-pancakes) |
| Chleba s avokádem a vejcem | [BBC Good Food](https://www.bbcgoodfood.com/recipes/egg-avocado-open-sandwich) |
| Banánové smoothie s borůvkami | [BBC Good Food](https://www.bbcgoodfood.com/recipes/blueberry-banana-power-smoothie), [Apetit](https://www.apetitonline.cz/recept/bananove-smoothie) |
| Omeleta se sýrem | [Apetit](https://www.apetitonline.cz/recept/francouzska-omeleta) |
| Hustá čočková polévka | [Apetit](https://www.apetitonline.cz/recept/cockova-polevka-s-rajcaty), [Apetit](https://www.apetitonline.cz/recept/husta-cockova-polevka) |
| Těstoviny s rajčatovou omáčkou | [BBC Good Food](https://www.bbcgoodfood.com/recipes/penne-spicy-tomato-sauce) |
| Těstoviny s tuňákem a kukuřicí | [BBC Good Food](https://www.bbcgoodfood.com/recipes/creamy-tuna-sweetcorn-pasta-sauce) |
| Chilli s rýží | [Apetit](https://www.apetitonline.cz/recept/vydatne-chilli-con-carne), [Apetit](https://www.apetitonline.cz/recept/chilli-con-carne) |
| Cizrna na kokosu | [Rohlík Chef](https://www.rohlik.cz/chef/21063-kari-s-cizrnou), [BBC Good Food](https://www.bbcgoodfood.com/recipes/tomato-chickpea-curry) |
| Smažená rýže s vejcem | [Apetit](https://www.apetitonline.cz/recept/orientalni-smazena-ryze-s-vejcem), [BBC Good Food](https://www.bbcgoodfood.com/recipes/egg-fried-rice) |
| Kuře s rýží a brokolicí | [BBC Good Food](https://www.bbcgoodfood.com/recipes/healthy-chicken-stir-fry) |
| Pečené brambory s tvarohem | [Apetit](https://www.apetitonline.cz/recept/nove-brambory-s-maslem-tvarohem-s-pazitkou), [Rohlík Chef](https://www.rohlik.cz/chef/13399-brambory-s-tvarohem) |
| Bramboračka | [Apetit](https://www.apetitonline.cz/recept/tradicni-bramboracka) |
| Pita s hummusem | [BBC Good Food](https://www.bbcgoodfood.com/recipes/minted-hummus-pockets) |
| Toust se šunkou a sýrem | [Rohlík Chef](https://www.rohlik.cz/chef/993-zapecene-tousty-se-sunkou-a-syrem) |
| Kuskus s balkánským sýrem | [Rohlík Chef](https://www.rohlik.cz/chef/953-kuskus), [Apetit](https://www.apetitonline.cz/recept/salat-z-kuskusu-s-fetou-cuketami) |
| Kuskus s cizrnou z konvice | [Rohlík Chef](https://www.rohlik.cz/chef/799-kuskus-s-cizrnou-a-rajcaty) |
| Vylepšené instantní nudle | [Apetit](https://www.apetitonline.cz/recept/salat-z-instantnich-nudli), [BBC Good Food](https://www.bbcgoodfood.com/recipes/egg-drop-chicken-noodle-soup) Přesný protějšek není, zdroje jsou pro nudle s méně kořením a pro vejce ve vývaru. |
| Vejce v rajčatech | [Rohlík Chef](https://www.rohlik.cz/chef/15774-shakshuka), [BBC Good Food](https://www.bbcgoodfood.com/recipes/shakshuka) |
| Zapečený květák se sýrem | [BBC Good Food](https://www.bbcgoodfood.com/recipes/cauliflower-potato-bake) |
| Losos s bramborem z jednoho plechu | [Skrblík](https://www.skrblik.cz/navod/jak-upect-lososa), [Rohlík Chef](https://www.rohlik.cz/chef/18755-losos-se-zeleninou-z-jednoho-plechu) |
| Tofu se zeleninou a rýží | [Rohlík Chef](https://www.rohlik.cz/chef/24858-tofu-se-zeleninou-z-jedne-panve) |
| Fazolový salát bez vaření | [BBC Good Food](https://www.bbcgoodfood.com/recipes/easy-italian-bean-salad) |
| Pohanka se žampiony | [Rohlík Chef](https://www.rohlik.cz/chef/24517-pohanka-se-zampiony-a-vejcem) |
| Dýňový krém | [Apetit](https://www.apetitonline.cz/recept/dynova-polevka-s-kokosovym-mlekem) |
| Brambora z mikrovlnky | [BBC Good Food](https://www.bbcgoodfood.com/recipes/microwave-jacket-potatoes-with-swedish-prawn-salad) |
| Tvaroh s ovocem | [Rohlík Chef](https://www.rohlik.cz/chef/21804-tvarohovy-krem-s-ovocem) Zdroj má navíc šlehačku. |
| Jablko s arašídovým máslem | bez zdroje, jen se krájí |

**Nový recept** patří do sady jen se zdrojem v téhle tabulce. Že postup zmíní každou surovinu, hlídá test.

## Základní zásoby („mám vždycky“)
Sůl, pepř, olej, cukr, mouka nebo koření se nesledují v lednici, ale recepty je potřebují.
- Domácnost si odškrtne seznam **základních zásob**. Výchozí: sůl, pepř, olej, cukr, mouka **[A]**.
- **Recepty je berou jako dostupné** a nepočítají je jako chybějící.
- **Když dojdou,** jde je ťuknutím dát na nákupní seznam.

## Párování receptu na lednici
Pro každou surovinu receptu appka hledá zásoby, jejichž výrobek je napárovaný na stejnou obecnou potravinu ([02](02-vyrobky.md)).
- **Náhradní skupiny:** „sýr tvrdý“ přijme eidam, gouda i ementál; „těstoviny“ přijmou všechny druhy **[A]**. Skupiny jsou součástí sady obecných potravin.
- **Počítají se jen** Společné a vlastní „Moje“ zásoby ([01](01-ucty-a-domacnost.md)).
- **Stav suroviny:** **mám** / **mám málo** (je jí míň, než recept chce) / **chybí**.

## Řazení
1. **Mám všechno** (základní zásoby se počítají jako mám).
2. **Chybí 1–2 věci.**
3. **Ostatní.**

Uvnitř skupin podle skóre **[A]**:
```
skóre = 3 × (podíl surovin z lednice, které brzy končí)
      + 2 × (o kolik porce posune nejslabší zásobu)
      + 1 × (levnost: nižší „dokoupit za“)
      + 1 × (kvalita receptu, viz 10-kvalita-potravin.md)
```
**Kvalita receptu:** Výživa podle živin porce (Nutri-Score) + podíl surovin NOVA 4 + stropy za zvláštní rizika (víno v omáčce, slanina). Detail receptu ukazuje odznak a důvody stejně jako u výrobku.

## Filtry
- **Cena** **[U]:** *Dokoupit do X Kč* / *Porce do X Kč* (výpočet v [06](06-ceny.md)).
- **Čas přípravy.**
- **Vybavení,** které domácnost má. Nastaví se jednou v nastavení domácnosti a filtr je pak zapnutý sám.
- **Dieta a alergie** z profilu: zapnuté samy, vypnout jdou jen pro jedno hledání.
- **Doplní můj bar:** recepty, které nejvíc posunou vybranou zásobu (např. železo).
- **Druh jídla.**

## Detail receptu
- Suroviny se stavem (mám / málo / chybí) a **„Přidat chybějící na seznam“** jedním ťuknutím ([05](05-nakupni-seznam.md)).
- **Dokoupit za** a **Cena porce.**
- Živiny na porci a **náhled posunu mých barů** za jednu porci.
- Postup a přepočet porcí.

## Uvařeno — krok za krokem
1. **Kolik porcí** jsem uvařil (výchozí z receptu).
2. **Odečet z lednice:** pro každou surovinu předvyplněné množství z receptu a **která zásoba** (výchozí ta, která dřív končí). Jde upravit („dal jsem víc sýra“).
3. **Kolik porcí sním teď já** (výchozí 1). Vznikne záznam jídla.
4. **Zbytek:**
   - **uložit do lednice** jako hotové jídlo (Moje/Společné, trvanlivost 3 dny);
   - **nebo nabídnout domácnosti:** ostatní dostanou upozornění „X uvařil těstoviny, zbyly 2 porce“ a kdo si vezme, zapíše si porci sám.
5. **Potvrdit.** Lednice se odečte, záznam jídla vznikne, zbytek se uloží.

## AI recepty (po MVP)
1. **Vstup do AI:** zásoby z lednice (hlavně ty, které končí), základní zásoby, vybavení, dieta a alergie, cenový limit, počet porcí a nejslabší zásoby.
2. **Výstup se ověří:**
   - každá surovina se musí napárovat na obecnou potravinu;
   - surovina, kterou nejde napárovat, se označí a recept se ukáže s varováním;
   - **živiny i cenu spočítá appka sama,** čísla od AI se nepoužijí.
3. **Uložení:** recept od AI se uloží, jen když si ho uživatel uloží nebo uvaří. Pak se z něj stane vlastní recept domácnosti.

## Okrajové případy
| Situace | Chování |
|---|---|
| Prázdná lednice | appka ukáže recepty ze základních zásob a nejlevnější recepty s „dokoupit za“ |
| Surovina v lednici je prošlá | počítá se jako mám, ale se štítkem „prošlé, zkontroluj“ |
| Uživatel u uvaření zjistí, že surovinu nemá | tlačítko „Tohle nemám“ → nabídne kontrolu lednice u té zásoby ([03](03-lednice.md)) |
| Recept s nepovinnou surovinou | ta neovlivňuje skupinu „mám všechno“ |
| Množství v receptu v lžících nebo hrnkách | přepočet na gramy přes tabulku jednotek u obecné potraviny |
