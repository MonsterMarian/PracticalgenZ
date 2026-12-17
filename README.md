# Practic GenZ

Androidí appka pro studenty a lidi na začátku: naskenuješ jídlo, appka ví, co máš doma, co z toho uvařit, co dokoupit a co to dělá s tvým tělem. Návrh je v [docs/navrh](docs/navrh/README.md). Next.js (statický export) + Capacitor, stejně jako MicroWins, mpL a BetterNotes.

```bash
npm install
npm run dev           # http://localhost:3000
npm run ci:validate   # typy + testy
npm run ota:bundle    # živá aktualizace: ota/latest.json + balík
npm run android:apk   # balík + android/app/build/outputs/apk/debug/app-debug.apk
```

Před prvním sestavením APK v čerstvém klonu založ `android/local.properties` s řádkem `sdk.dir=C:/Android/sdk`.

## Živé aktualizace

Appka si nový web stahuje sama z větve `main` na GitHubu a nasadí ho při dalším startu nebo po minutě mimo appku. Vydání: `npm run ota:bundle`, commit a push na `main`. Telefon stahuje bez přihlášení, takže to funguje jen s veřejným repozitářem. **Tenhle je soukromý, nová verze se proto do telefonu dostává přes APK kabelem.**

- Když nová verze do deseti vteřin nenaběhne, vrátí se web z APK a vadný balík se už nestáhne.
- Nové APK je potřeba jen při změně v `android/` nebo nativního pluginu.

## Databáze

Sdílený projekt Supabase s MicroWins a BetterNotes, takže platí stejný účet. Schéma [supabase/schema.sql](supabase/schema.sql) je nasazené od 2026-12-16. Zakládá jen tabulky a funkce s předponou `genz_`, na ostatní appky nesahá.

- `genz_records` drží všechno jako `(rozsah, druh, klíč) → JSON`. Rozsah je domácnost (lednice, seznam, ceny), nebo jeden člověk (jídelníček, zdraví, nastavení). Zdravotní údaj v domácnosti databáze odmítne.
- Zápis jde jen přes `genz_push_records`. Vyhrává novější změna, smazání je náhrobek.
- V telefonu je kopie v `localStorage`, takže appka funguje i bez signálu.

## Kde co je

| Místo | Obsah |
|---|---|
| `src/lib/model.ts` | druhy záznamů a výčty |
| `src/lib/store.ts` | kopie v telefonu, synchronizace, domácnost |
| `src/lib/nutrition.ts` | cíle a zásoby v těle |
| `src/lib/spoken.ts`, `dictation.ts` | zápis jídla řečí: věta → suroviny a gramy |
| `src/lib/quality.ts` | hodnocení potravin a jeho důvody |
| `src/lib/recipes.ts`, `recipe-book.ts` | párování s lednicí, vlastní sada receptů |
| `src/lib/live-update.ts` | živé aktualizace z GitHubu |
| `src/lib/foods.json` | obecné potraviny, generuje `scripts/foods.mjs` |
| `src/looks/<verze>/` | obrazovky a styly tří verzí vzhledu, viz [kapitola 12](docs/navrh/12-vzhled.md) |
| `src/components/` | data a akce společné všem verzím, i chování skeneru (`use-scan.ts`) a zápisu větou (`use-meal.ts`) |

## Zdroje dat

Výrobky: [Open Food Facts](https://world.openfoodfacts.org/) (ODbL). Živiny obecných potravin: USDA FoodData Central, SR Legacy. Doporučené dávky: EFSA, viz [kapitola 11](docs/navrh/11-cisla-pro-vypocty.md).
