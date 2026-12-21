# Practic GenZ — návrh aplikace

Verze 2 · 2026-12-10 · Stav: návrh ke schválení (fáze 0)

Tahle složka nahrazuje první verzi (`docs/specs/2026-12-10-navrh-aplikace.md`, je v historii gitu).
Každá funkce má vlastní soubor. Jeho součástí jsou postupy krok za krokem, okrajové případy a data.

Značky:
- **[U]** = rozhodl uživatel, neměnit bez něj.
- **[A]** = návrh agenta, uživatel může změnit.
- **[?]** = otevřená otázka, viz [99-otevrene-otazky.md](99-otevrene-otazky.md).
- **[F1]** = ověřit ve fázi 1 (rešerše).

## Obsah
| Soubor | Co řeší |
|---|---|
| [01-ucty-a-domacnost.md](01-ucty-a-domacnost.md) | registrace, domácnost, pozvánky, odchod, soukromí mezi členy |
| [02-vyrobky.md](02-vyrobky.md) | výrobek, obecná potravina, jednotky, chybějící výrobky, váhové zboží |
| [03-lednice.md](03-lednice.md) | zásoby, množství, pohyby, spotřeba, kontrola lednice, zbytky |
| [04-skenovani.md](04-skenovani.md) | skener krok za krokem, vybalování nákupu, účtenka, fotka jídla |
| [05-nakupni-seznam.md](05-nakupni-seznam.md) | obrázkový seznam, nakupování, napojení na lednici |
| [06-ceny.md](06-ceny.md) | historie cen, aktualizace, staré ceny, akce, cena receptu |
| [07-vyziva.md](07-vyziva.md) | živiny, bary, model zásob, profil, cíle, učení, bezpečnost |
| [08-recepty.md](08-recepty.md) | recepty, párování na lednici, řazení, vaření, vlastní a AI recepty |
| [09-data-a-synchronizace.md](09-data-a-synchronizace.md) | tabulky, přístupová práva, offline, konflikty, mazání |
| [10-kvalita-potravin.md](10-kvalita-potravin.md) | hodnocení kvality 0–100, odůvodnění a účinky, stropy za zvláštní rizika (alkohol, uzeniny) |
| [11-cisla-pro-vypocty.md](11-cisla-pro-vypocty.md) | čísla se zdroji: referenční hodnoty a horní meze živin, energie, τ zásob, krevní testy, limity, Nutri-Score |
| [12-vzhled.md](12-vzhled.md) | vzhled a pohyb: tři přepínatelné verze, co mají společné a pravidla Klasiky ([Samolepky](12b-samolepky.md), [Regál](12c-regal.md)) |
| [99-otevrene-otazky.md](99-otevrene-otazky.md) | otázky pro uživatele |

## Proč a pro koho
Mladí lidé s malým rozpočtem (studenti, první práce, často spolubydlící) potřebují:
- vědět, co mají doma, a nic nevyhazovat;
- nakoupit podle seznamu, ve kterém se věc najde očima;
- jíst rozumně, aniž by museli rozumět výživě.

## Smyčka, na které stojí všechno
```
sken / účtenka / ruční výběr ─▶ LEDNICE ─▶ sním (celé nebo část) ─▶ BARY VÝŽIVY
                                  │
                                  ├─▶ RECEPTY z toho, co mám ─▶ uvařeno ─▶ porce sním / zbytek zpět do lednice
                                  └─▶ došlo ─▶ NÁKUPNÍ SEZNAM ─▶ dokončit nákup ─▶ LEDNICE
CENY se sbírají cestou (seznam, účtenka, ruční zadání) a slouží seznamu, lednici i receptům.
```

## Slovník (používá se ve všech souborech)
| Pojem | Význam |
|---|---|
| **Výrobek** | konkrétní zboží, obvykle s čárovým kódem (Kostelecká šunka 100 g) |
| **Obecná potravina** | položka výživové databáze (šunka vepřová vařená); slouží k dopočtu vitamínů a k párování s recepty |
| **Zásoba** | konkrétní balení v lednici domácnosti s tím, kolik z něj zbývá |
| **Pohyb** | změna zásoby: přidáno, snědeno, uvařeno, vyhozeno, oprava |
| **Záznam jídla** | kdo, kdy, co a kolik snědl; jen z něj se počítají bary |
| **Domácnost** | skupina lidí se společnou lednicí a seznamem; jeden člověk je domácnost o jednom členu |
| **Záznam ceny** | cena výrobku v daném obchodě k danému dni; ceny se nikdy nepřepisují, jen přibývají |

## Cíle, ne-cíle, anti-cíle
**Cíle**
- Přidat jídlo do lednice nebo do „sním“ do 5 sekund od naskenování.
- Vybalit celý nákup (20 věcí) do 2 minut.
- Bary, kterým rozumí každý: zelené pásmo = dobře.
- Recepty, které jdou uvařit hned, s cenou toho, co je potřeba dokoupit.
- Žádný údaj o zdraví není povinný **[U]**.

**Ne-cíle teď:** iOS **[U]**, jiné jazyky než čeština **[U]**, hodinky (přijdou později) **[U]**, monetizace **[U]**.

**Anti-cíle (selhání, i kdyby všechno fungovalo):**
- Appka radí jako lékař (diagnostikuje, „předepisuje“).
- Odhad vydává za přesné číslo.
- Zadávání je otravné a lidi ho po týdnu vzdají.
- Zdravotní údaje nebo jídelníček jednoho člena vidí ostatní.
- Appka tlačí mladé lidi k extrémnímu hubnutí (viz [07-vyziva.md](07-vyziva.md), kap. Bezpečnost).
- Lednice v appce se rozejde se skutečností a appka pak radí nesmysly (viz [03-lednice.md](03-lednice.md), kap. Kontrola lednice).

## Technologie (stručně, detail v 09)
- Databáze a přihlášení: sdílený Supabase projekt s MicroWins a BetterNotes **[U]**.
- Appka: Next.js (statický export) + Capacitor + živé aktualizace přes GitHub, stejně jako MW a BN **[A]**.
- Jen Android **[U]**.

## Rozsah MVP **[A]**
MVP uzavře celou smyčku bez placené AI.
1. Účet, domácnost, pozvánka kódem.
2. Sken čárového kódu → lednice / sním / část; vybalování nákupu; ruční výběr ovoce a zeleniny; ruční zadání chybějícího výrobku (bez AI čtení tabulky).
3. Lednice s pohyby, spotřebou, „vyhozeno“, zbytky a kontrolou lednice.
4. Obrázkový nákupní seznam: Často kupuju, dokončení nákupu do lednice.
5. Ceny: ruční zadání, předvyplnění z posledního nákupu, historie a stáří ceny.
6. Bary: energie, makra a 12 hlídaných živin s modelem zásob; zápis jídla jednou větou; profil a cíl (všechno nepovinné); doplňky stravy („beru denně“), voda a Moje jídla.
6b. Novinky v domácnosti jen uvnitř appky (bez push).
6c. Hodnocení kvality: skóre, tři dílčí proužky, ~40 důvodů s účinky a zdroji, varování „Pro tebe“. Lepší alternativy až po MVP.
7. Recepty: databáze plus vlastní recepty domácnosti, řazení podle lednice, filtr ceny a vybavení, „uvařeno“.

**Po MVP (v tomto pořadí):** účtenka a fotka nákupu s automatickým uložením pravidelných věcí (AI) → všechny živiny → učení z váhy → fotka jídla (AI) → AI recepty → krevní testy → hodinky.

## Fáze projektu
| Fáze | Obsah | Výstup |
|---|---|---|
| 0 Plánování | tato složka | schválený návrh |
| 1 Konkurence a zdroje | [../podobne-aplikace.md](../podobne-aplikace.md); ověřit všechna **[F1]** | co převzít, vybrané datové zdroje |
| 2 Návrh UX | obrazovky, klikací prototyp, test s pár studenty | ověřený návrh obrazovek |
| 3 MVP | rozsah výše | APK na telefonu uživatele |
| 4 Beta | reálná domácnost, 2–4 týdny | opravy, priority |
| 5 Vydání | Google Play | |
| X Rozšíření | „po MVP“ výše, akce obchodů, více seznamů | |
