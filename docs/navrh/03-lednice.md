# 03 — Lednice (zásoby)

## Zásoba
Jedno balení (nebo hromádka volného zboží) v domácnosti.

| Údaj | Poznámka |
|---|---|
| výrobek nebo obecná potravina | |
| původní množství | v základní jednotce (g, ml, ks) |
| **zbývá** | počítá se z pohybů, viz níže; nikdy se neukládá „natvrdo“ |
| místo | Lednice / Mrazák / Spíž **[A]**; výchozí podle kategorie |
| Moje / Společné | majitel, viz [01](01-ucty-a-domacnost.md) |
| přidal, kdy | |
| spotřebujte do | nepovinné; appka navrhne podle výchozí trvanlivosti, uživatel může změnit |
| otevřeno dne | nastaví se samo při prvním ubrání; zkrátí trvanlivost (otevřená šunka ≈ 3 dny) |
| cena zaplacená | odkaz na záznam ceny, nepovinné, viz [06](06-ceny.md) |
| stav | aktivní / spotřebováno / vyhozeno |

## Proč se „zbývá“ počítá z pohybů
Dva spolubydlící si offline vezmou ze stejné šunky: jeden 0,5 a druhý 0,25.
- Kdyby se ukládalo jen „zbývá“, poslední synchronizace by přepsala tu první a jedno ubrání by se ztratilo.
- Proto se ukládá každý **pohyb** zvlášť a zbývá = původní množství + součet pohybů. Pohyby se při synchronizaci jen sčítají a nikdy se nepřepisují **[A]**.

**Druhy pohybů:**

| Pohyb | Mění zásobu | Mění bary |
|---|---|---|
| přidáno | + | ne |
| **snědl jsem** | − | ano (záznam jídla, viz [07](07-vyziva.md)) |
| spotřebováno (uvařeno pro jiné, dal jsem kamarádovi) | − | ne |
| uvařeno podle receptu | − | jen porce, kterou sním, viz [08](08-recepty.md) |
| vyhozeno | − | ne, počítá se do statistiky „vyhozeno za X Kč“ |
| oprava (kontrola lednice) | ± | ne |

**Když „zbývá“ klesne pod nulu** (dva lidé současně snědli poslední kus): zásoba se zobrazí jako spotřebovaná a appka nic nehlásí. Pohyby zůstanou, jak byly.

## Obrazovka lednice
- **Mřížka dlaždic:** fotka, název, kolik zbývá (proužek na dlaždici + číslo: „½“, „3 ks“, „120 g“) a barevný štítek spotřeby (zítra / dnes / prošlé).
- **Stejný výrobek víckrát** (2 mléka) = jedna dlaždice s „2×“. Ubírá se z balení, které dřív končí; rozkliknutím jde vybrat konkrétní.
- **Záložky:** Vše / Lednice / Mrazák / Spíž. **Filtr:** Vše / Moje / Společné.
- **Řazení:** nejdřív to, co brzy končí (výchozí), pak podle názvu, naposledy přidané nebo kvality.
- **Barevná tečka kvality** v rohu dlaždice ([10](10-kvalita-potravin.md)). Jde vypnout v nastavení.
- **Hledání** nahoře.

## Ubrání ze zásoby (bez skenování)
Ťuk na dlaždici:
1. **Akce:** Snědl jsem / Spotřebováno / Vyhozeno / Upravit.
2. **Kolik:**
   - rychlá tlačítka *Celé*, *½*, *¼*, *1 ks*,
   - posuvník od 0 do zbytku,
   - přesné gramy.
   
   U „Snědl jsem“ je vidět náhled posunu barů.
3. **Potvrdit.** Dole se 10 s ukazuje **Zpět** **[A]**. Starší pohyby jdou opravit v historii zásoby.

## Došlo
Když zásoba klesne na 0 nebo pod 10 %, appka jednou nabídne **„Přidat na nákupní seznam?“** (Ano / Ne / Nikdy pro tento výrobek).

## Zbytky a hotová jídla
Uvařený recept, ze kterého se nesní všechno, se uloží jako zásoba typu **hotové jídlo**:
- má název receptu a počet porcí;
- živiny se počítají ze surovin;
- trvanlivost je výchozí 3 dny;
- jde z něj ubírat po porcích.

## Kontrola lednice (proti rozjetí appky a reality)
Lidi zapomenou zapsat, co snědli nebo vyhodili. Lednice v appce se pak rozjede se skutečností a recepty radí z věcí, které doma nejsou.
- **Rychlá kontrola:** jedna zásoba po druhé, ke každé tři tlačítka: *Pořád mám* / *Je pryč* / *Zbývá…* (posuvník). Celá lednice zabere zhruba minutu.
- **Kdy appka kontrolu nabídne:**
  - jednou týdně (den si uživatel nastaví, nebo vypne);
  - když recept vybere surovinu a uživatel napíše, že ji nemá.
- **Bez zásahu uživatele se nic samo nemaže.** Zásoby 14 dní po datu spotřeby se jen nabídnou ke kontrole **[A]**.

## Upozornění
- **„Zítra končí: mléko, šunka“:** jedno souhrnné upozornění denně, čas si uživatel nastaví a jde vypnout. Upozorňuje jen na vlastní a společné zásoby.
- **Technicky:** lokální notifikace jsou nativní plugin Capacitoru, takže musí být v APK od první verze, viz [09](09-data-a-synchronizace.md).

## Statistiky (MVP jen tyto dvě)
- Hodnota lednice (součet zbylého množství × zaplacená cena).
- Vyhozeno za posledních 30 dní v Kč.

## Okrajové případy
| Situace | Chování |
|---|---|
| Zásoba bez ceny | v hodnotě lednice se nepočítá, u součtu je „+ 3 bez ceny“ |
| Uživatel ubere víc, než zbývá | posuvník to nedovolí; přes gramy appka nabídne „Snědl jsi všechno?“ |
| Mražené maso rozmražené | Upravit → přesunout z Mrazáku do Lednice; trvanlivost se přepočítá na „po rozmrazení“ |
| Zásoba bez data spotřeby | žádný štítek, nikdy se nenabídne jako „končí“ |
