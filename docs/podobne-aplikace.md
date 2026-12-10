# Podobné aplikace — seznam pro fázi 1

Datum: 2026-12-10 · Stav: první seznam, ještě ne rozbor

Jak to číst:
- **Ověřeno** = existenci a hlavní funkce jsem viděl ve výsledcích hledání 2026-12-10 (stránky obchodů a srovnávací články). Jsou to tvrzení vývojářů, ne testování.
- **Z paměti** = znám ji, ale v tomto hledání jsem ji neověřoval.
- Ve fázi 1 se každá aplikace nainstaluje na Android, projde se a přečtou se 1★ recenze.

Přebíráme **nápady a postupy**, ne kód, grafiku, názvy ani texty.

---

## A. Výživa a kalorické tabulky (naše funkce 3)

| Aplikace | Co dělá podobně jako my | Co si vzít | Slabina / čím ji předběhneme | Stav |
|---|---|---|---|---|
| **Cronometer** | sleduje ~80 živin včetně vitamínů a minerálů, data z vládních databází (USDA, NCCDB) | hloubka mikroživin, poctivé zdroje dat | cíle zadává člověk ručně, nepřizpůsobují se; každý den začíná od nuly | ověřeno |
| **MacroFactor** | počítá skutečný výdej energie z trendu váhy a příjmu a sám upravuje cíle | učení z váhy (naše kap. 6.5) | mikroživiny jen základně | ověřeno |
| **Kalorické tabulky** (kaloricketabulky.cz) | česká appka, sken čárových kódů, velká databáze českých výrobků | česká data a návyky; hlavní lokální konkurent | hlavně kalorie a makra; mikroživiny a „zásoby v těle“ nemá | z paměti |
| **MyFitnessPal** | nejrozšířenější počítadlo kalorií, sken kódů | rychlost zápisu, obrovská databáze | databáze plná chyb (zadávají ji uživatelé), hodně za předplatné | z paměti |
| **Lifesum** | kalorie a hodnocení jídel, hezké UI | přívětivý vzhled pro běžné lidi | povrchní výživa | z paměti |
| **Yuka** | sken výrobku → hodnocení zdravosti | rychlost skenu a jasné verdikty | nevede lednici ani příjem | z paměti |

**Nikdo z nich nemá:** bary jako zásobu v těle, která přechází do dalšího dne, ani propojení s lednicí („snědl jsem 0,5 → zbytek v lednici“).

## B. Lednice, sklad a recepty z toho, co mám (naše funkce 1)

| Aplikace | Co dělá podobně | Co si vzít | Slabina | Stav |
|---|---|---|---|---|
| **Frigolo** (Android) | sken kódu, hlídání spotřeby, AI recepty z obsahu lednice, filtry alergií a diet | nejbližší konkurent na Androidu, projít jako první | bez výživy a barů | ověřeno |
| **Pantry Inventory: Food Tracker** (iPhone) | sken plní název, značku i výživu z Open Food Facts; AI recepty ze zásob | stejný zdroj dat jako my | jen iPhone, nevyzkoušíme | ověřeno |
| **FridgeBuddy** (iPhone) | evidence lednice a spíže | — | jen iPhone | ověřeno |
| **Fridgely** | evidence lednice a spotřeby | — | starší appka | ověřeno |
| **Lumi / SmartFridge+** (iPhone) | jedna fotka → AI pozná všechny věci v lednici; recepty; sdílení v rodině | focení celé lednice najednou | recepty jen za předplatné | ověřeno |
| **FridgeTrack** (iPhone) | offline, bez účtu, sken, recepty | offline napřed | jen iPhone | ověřeno |
| **Supercook** | zadáš suroviny → recepty | řazení „mám vše / chybí X“ | nevede množství, jen seznam surovin | ověřeno (zmínka) |
| **MyFridgeFood** | recepty podle zadaných surovin | — | jednoduché | ověřeno (zmínka) |
| **Samsung Food** (dřív Whisk) | recepty, plánování, nákupní seznam, rozpoznávání jídla z fotky | propojení recept → seznam | funkce z článku z roku 2024, ověřit | ověřeno (starší zdroj) |
| **Kitchen Stories / Tasty** | recepty s filtrem podle surovin | kvalita receptů a fotek | bez lednice | ověřeno |
| **Jeme zdravo** (SK) | recepty i z toho, co máš doma | lokální jazyk a recepty | — | ověřeno |

**Nikdo z nich nemá:** výživu (bary) napojenou na to, co se z lednice snědlo, ani filtr „co doplní můj nejslabší bar“.

## C. Nákupní seznam z obrázků (naše funkce 2)

| Aplikace | Co dělá podobně | Co si vzít | Slabina | Stav |
|---|---|---|---|---|
| **Bring!** | seznam jako mřížka dlaždic s ikonami, sdílení v domácnosti, česky | přesně vzor naší funkce 2 | ikony jsou obecné, ne fotky konkrétních výrobků; nevede lednici | z paměti |
| **Listonic** | populární sdílený nákupní seznam (PL/CZ) | rychlé přidávání, návrhy z historie („často kupuju“) | textový seznam | z paměti |

## D. Ceny a akce (filtr ceny u receptů)

| Aplikace | Co dělá | Co si vzít | Stav |
|---|---|---|---|
| **Kupi.cz** | české letáky a akční ceny obchodů | zdroj nebo inspirace pro ceny v ČR (ověřit, jestli mají použitelná data) | z paměti |

---

## Co z toho plyne
- Každý kus naší smyčky už někde existuje: výživa (Cronometer, MacroFactor), lednice a recepty (Frigolo), obrázkový seznam (Bring!).
- **Nikdo je nespojuje** do jedné smyčky „sken → lednice → snědl část → bary → recepty → seznam“, a to ještě česky a pro malý rozpočet. Tohle je naše výhoda.
- **Jako první projít:** Frigolo, Cronometer, MacroFactor, Kalorické tabulky, Bring!. Všechny jsou na Androidu.

## Zdroje hledání (2026-12-10)
- https://macrofactor.com/macrofactor-vs-cronometer/
- https://calorie-trackers.com/compare/cronometer-vs-macrofactor/
- https://play.google.com/store/apps/details?id=com.frigolo.app
- https://apps.apple.com/ca/app/id6747364499 (Pantry Inventory)
- https://apps.apple.com/au/app/id1500190823 (FridgeBuddy)
- https://apps.apple.com/gb/app/fridgely/id988016972
- https://apps.apple.com/app/id6749074023 (FridgeTrack)
- https://www.letemsvetemapplem.eu/?p=578846 (My Fridge Food)
- https://www.modrykonik.sk/forum/co-varit-a-piect-tipy-a-inspiracie/bola-by-mobilna-aplikacia-na-generovanie-receptov-dobra-volba/
- https://www.svetandroida.cz/samsung-food-aplikace-google-play/
- https://www.seznamzpravy.cz/clanek/magazin-jidlo-nejlepsi-aplikace-na-recepty-261553
- https://apps.apple.com/sk/app/jeme-zdravo/id1021209578?l=sk
