# 12 Vzhled a pohyb

Appka má tři verze vzhledu a přepínají se v nastavení (část **Vzhled**). Je to zkouška: uživatel porovná, jedna zůstane a ostatní se smažou.

| Verze | Složka | Čím je jiná | Pravidla |
|---|---|---|---|
| **Klasika** (výchozí) | `src/looks/klasik` | stejné stavební prvky jako P/_ayer, MicroWins a S/_ave | níže |
| **Samolepky** | `src/looks/samolepky` | plné barvy, nápisy od kraje ke kraji, jídlo má váhu | [12b-samolepky.md](12b-samolepky.md) |
| **Regál** | `src/looks/regal` | police a cenovky českého supermarketu | [12c-regal.md](12c-regal.md) |

## Co je společné a co ne

- Každá verze má vlastní obrazovky a vlastní `look.css`. Všechno v něm platí jen pod `:root[data-look="…"]` a klíčové snímky mají předponu verze, takže se verze neovlivní.
- Data, výpočty a akce jsou společné: `src/lib`, `src/components/app-context.tsx`, `app-actions.ts`, `choices.ts`, skener `use-scan.ts`, zápis větou `use-meal.ts`. Co počítá nebo zapisuje, patří tam, ne do obrazovky jedné verze.
- Volbu drží `src/lib/look.ts` v telefonu, spolubydlícím se nepřepne. Po přepnutí se appka načte znovu. Do telefonu se načte jen kód zvolené verze.

**Smazání verze:** smazat její složku, řádek v `LOOKS`, v `APPS` (`src/app/page.tsx`), v `SKETCHES` (`look-switch.tsx`) a import v `globals.css`. Na zapomenuté místo ukáže kontrola typů. `public/food-regal` používá Regál i Klasika, `public/food` jen Samolepky.

## Klasika

Směr: **appka, kterou uživatel už umí ovládat.** Rozložení, zaoblení, lišty a tlačítka jsou stejné jako v jeho ostatních appkách. Vlastní je jen to, co nese informaci o jídle.

| Obrazovka | Co je první | Hlavní tlačítko |
|---|---|---|
| **Přehled** (start) | „Máš dost?“ X z 12, pak kruh s energií a jídla dne | Řekni, co jíš |
| **Lednice** | „Spotřebuj brzy“, pod tím místa | Skenovat |
| **Nákup** | oddělení v pořadí obchodu, dole „V košíku“ a součet | Přidat, pak Zaplaceno |
| **Recepty** | co uvaříš hned | Mám uvařeno (v receptu) |

Nastavení je pod ozubeným kolem vpravo nahoře jako celá obrazovka, stejně jako jinde. Novinky domácnosti mají zvonek jen tehdy, když nějaká domácnost je.

- **Dlaždice je hladina** (`Tile`): barva v dlaždici sahá tak vysoko, kolik ve skutečnosti zbývá. Červená končí dnes, oranžová do tří dnů, šedá nespěchá. Je to jediný ozdobný nápad téhle verze.
- **Barvy:** pozadí, text a jeden zelený akcent pro to, na co se dá ťuknout nebo co je splněné. Červená a oranžová znamenají jen „končí“ nebo „pozor“, modrá jen vodu. Tmavý a světlý režim podle systému, tmavý má černé pozadí jako P/_ayer.
- **Písmo** je systémové.
- **Ikony** `lucide-react`, jídlo má kresby z `public/food-regal`.
- Hlavní tlačítko je vždycky na stejném místě vpravo dole. Dotyková plocha má aspoň 40 px.
- List jde zavřít stažením dolů, nevratné věci se potvrzují podržením (`HoldButton`). Při omezeném pohybu v systému se nic neanimuje.

**Nedělat:** druhý akcent, přechody, nadpisy verzálkami, tečky mezi údaji (`a · b`), emoji, karta v kartě.