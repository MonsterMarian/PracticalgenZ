# 99 — Otevřené otázky

## Pro uživatele (mění, co se postaví)
1. **Historie lednice v domácnosti:** mají členové vidět, **kdo co z lednice ubral a kolik** („Petr: −½ šunky, 18:20“)?
   - Pro: méně dohadů, kdo snědl jogurt.
   - Proti: kousek soukromí, protože je z toho vidět, kdo kdy jí.
   - Návrh: u Společných ano, ale jen „ubráno“, bez rozlišení snědl/vyhodil. Bary a jídelníček nikdy.
2. **Ceny mezi všemi uživateli appky:** sdílet anonymně (rychleji se zaplní ceník pro všechny), nebo jen v domácnosti (jednodušší, ale každá domácnost začíná od nuly)? Stejná otázka platí pro paměť zkratek z účtenek.
3. **Sdílená databáze výrobků:** může výrobek opravit **kdokoli** (jako Wikipedie, s historií a vrácením), nebo se opravy projeví jen v mojí domácnosti?
4. **Upozornění mimo appku** (push: „někdo snědl tvůj jogurt“, „zbyly 2 porce“) potřebují službu Firebase Cloud Messaging, tedy další účet a nastavení. V MVP navrhuju jen **přehled novinek v appce** a push až po MVP. Souhlas?

## Pro fázi 1 (rešerše, ne pro uživatele)
- Datové zdroje a licence: Open Food Facts (API, ODbL), USDA FDC, česká nutriční databáze, české recepty.
- Referenční hodnoty živin: EFSA nebo DACH, hranice pro krevní testy.
- Hodnoty τ a stropů pro model zásob (tabulka v [07](07-vyziva.md)).
- Formáty váhových kódů 20–29 u českých řetězců.
- Česká organizace pomoci při poruchách příjmu potravy (odkaz v Profilu).
- Jde Health Connect přidat do appky bez nového APK?

## Co je na programátorovi (nerozhoduje uživatel)
- Konkrétní knihovny UI, grafů a stavů, struktura složek.
- Podoba obrazovek do detailu (řeší fáze 2).
- Algoritmus podobnosti názvů při párování na obecnou potravinu.
- Přesné texty hlášek.
