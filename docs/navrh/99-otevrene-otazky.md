# 99 — Otevřené otázky

## Pro uživatele (mění, co se postaví)
1. **Historie lednice v domácnosti:** mají členové vidět, **kdo co z lednice ubral a kolik** („Petr: −½ šunky, 18:20“)?
   - Pro: méně dohadů, kdo snědl jogurt.
   - Proti: kousek soukromí, protože je z toho vidět, kdo kdy jí.
   - Návrh: u Společných ano, ale jen „ubráno“, bez rozlišení snědl/vyhodil. Bary a jídelníček nikdy.
2. **Ceny mezi všemi uživateli appky:** sdílet anonymně (rychleji se zaplní ceník pro všechny), nebo jen v domácnosti (jednodušší, ale každá domácnost začíná od nuly)? Stejná otázka platí pro paměť zkratek z účtenek.
3. **Sdílená databáze výrobků:** může výrobek opravit **kdokoli** (jako Wikipedie, s historií a vrácením), nebo se opravy projeví jen v mojí domácnosti?
4. **Upozornění mimo appku** (push: „někdo snědl tvůj jogurt“, „zbyly 2 porce“) potřebují službu Firebase Cloud Messaging, tedy další účet a nastavení. V MVP navrhuju jen **přehled novinek v appce** a push až po MVP. Souhlas?

5. **Týdenní bary „Hlídat“:** chceš mezi bary i týdenní součet **alkoholu, zpracovaného masa a ultrazpracovaných potravin** ([07](07-vyziva.md), [10](10-kvalita-potravin.md))? Navazuje to na hodnocení kvality: kvalita hodnotí jeden výrobek, tyhle bary ukazují, kolik toho za týden sníš.

6. **Bary živin s dlouhou zásobou (železo, B12):** tělo je drží roky (B12 ~500–1000 dní, železo ~5–13 let, [11](11-cisla-pro-vypocty.md) kap. 3). Bar podle skutečnosti by se skoro nehýbal a vegan bez B12 by rok neviděl varování.
   - Návrh: omezit τ na 60 dní, takže bar ukazuje, jak dobře živinu jíš za poslední ~2 měsíce.
   - V detailu baru by byla věta, že tělo má zásobu na měsíce až roky.
   - Souhlas, nebo chceš bar podle skutečné zásoby?

## Pro fázi 1 (rešerše, ne pro uživatele)
Podklady jsou v `zdroje/` ([katalog](../../zdroje/README.md)). Čísla jsou vytažená v [11](11-cisla-pro-vypocty.md): Nutri-Score, referenční hodnoty, horní meze, τ, krevní testy, limity WHO a WCRF. Zbývá:
- Tabulka rizik přídatných látek (EFSA, IARC), texty ~40 důvodů, soudní spor Yuka vs. výrobci uzenin (co přesně bylo problém).
- Kontrola tabulek v [11](11-cisla-pro-vypocty.md) označených **[zkontrolovat]** proti PDF (sloupce se při převodu rozpadly).
- Datové zdroje a licence: Open Food Facts (API, ODbL), USDA FDC, česká nutriční databáze, české recepty.
- Formáty váhových kódů 20–29 u českých řetězců.
- Česká organizace pomoci při poruchách příjmu potravy (odkaz v Profilu).
- Jde Health Connect přidat do appky bez nového APK?

## Co je na programátorovi (nerozhoduje uživatel)
- Konkrétní knihovny UI, grafů a stavů, struktura složek.
- Podoba obrazovek do detailu (řeší fáze 2).
- Algoritmus podobnosti názvů při párování na obecnou potravinu.
- Přesné texty hlášek.
