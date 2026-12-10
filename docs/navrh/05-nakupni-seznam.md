# 05 — Nákupní seznam z obrázků

## Princip
Seznam je **mřížka dlaždic s obrázkem**, ne text. Šunka se najde očima za vteřinu **[U]**.
- **Jeden seznam na domácnost** v MVP **[A]**. Víc seznamů (např. „na chatu“) přijde po MVP.
- Dlaždice jsou **seskupené podle oddělení** (Pečivo, Mléčné, Maso a uzeniny, Ovoce a zelenina, Trvanlivé, Mražené, Nápoje, Drogerie, Ostatní). Pořadí oddělení si domácnost může přeskládat podle svého obchodu **[A]**.

## Co může být na seznamu
| Druh | Obrázek | Příklad |
|---|---|---|
| **Konkrétní výrobek** | fotka výrobku **[U]** | Kostelecká šunka 100 g |
| **Obecná potravina** | ikona | „šunka“ (koupím, jakou mají) |
| **Volný text** | dlaždice s počátečním písmenem | „dárek pro mámu“ |

U konkrétního výrobku je na dlaždici **barevná tečka kvality** ([10](10-kvalita-potravin.md)). Po MVP k ní přibude návrh **lepší alternativy**: stejná kategorie, lepší skóre, podobná nebo nižší cena.

Ke každé položce jde dát: počet nebo množství (2×, 500 g), poznámku („v akci“), **Moje/Společné** (kam to po nákupu půjde). Na dlaždici je vidět, kdo ji přidal (barevná tečka člena).

## Přidávání
- **Hledání:** nejdřív výrobky, které domácnost už měla, pak obecné potraviny, pak celá databáze. Když nic neodpovídá, přidá se volný text.
- **Často kupuju** **[U]**: řada nahoře na obrazovce přidávání.
  - Automaticky obsahuje 20 věcí, které domácnost kupovala nejčastěji za posledních 60 dní.
  - **Připnuté** věci (uživatel je připne ručně) jsou vždy první.
  - Ťuk = přidáno, další ťuk = 2×.
- **Z lednice:** „došlo“ (viz [03](03-lednice.md)) nebo ručně z dlaždice zásoby.
- **Z receptu:** chybějící suroviny jedním ťuknutím, viz [08](08-recepty.md). Přidají se jako obecné potraviny s množstvím z receptu. Když domácnost tu potravinu dřív kupovala, nabídne se rovnou její obvyklý výrobek.
- **Stejná věc dvakrát** (dva lidé přidají mléko): appka je **sloučí** a zvýší počet. Je vidět, že mléko chtějí dva lidé **[A]**.

## V obchodě
1. **Ťuk na dlaždici = koupeno.** Dlaždice zešedne a sjede dolů do „V košíku“. Další ťuk vrátí.
2. **Dva lidé nakupují současně:** odškrtnutí se propisuje živě (Supabase Realtime, jen dokud je seznam otevřený) **[A]**. Bez signálu se změny dorovnají později.
3. **Odhad útraty nahoře:** součet posledních známých cen všech položek (viz [06](06-ceny.md)). Položky bez ceny se počítají zvlášť: „~ 412 Kč + 3 bez ceny“. Podle zvoleného obchodu se použijí jeho ceny, když je appka zná.
4. **Hotovo s nákupem** → stejná obrazovka jako u vybalení nákupu ([04](04-skenovani.md)):
   - položky v košíku → zásoby do lednice;
   - konkrétní výrobek jde rovnou, obecná potravina se zeptá „jaký výrobek?“ (sken / vybrat / nechat obecně);
   - ceny jsou předvyplněné a dají se přepsat;
   - obchod a celková částka jsou nepovinné.

   Pak **Uložit**. Koupené položky ze seznamu zmizí, nekoupené zůstanou.

## Napojení na lednici bez zdvojení
Problém: uživatel položku odškrtne v obchodě a doma ji pak ještě naskenuje.
- **Hotovo s nákupem** dá koupené rovnou do lednice. Kdo pak doma skenuje, dostane otázku „Máš ho už v lednici (z nákupu před 20 min). Nový kus?“, viz [04](04-skenovani.md).
- **Kdo v obchodě jen odškrtává a nákup neukončí,** u toho se odškrtnuté položky po vybalení doma (sken nebo účtenka) **spárují samy**:
  - stejný výrobek → odškrtne se,
  - stejná obecná potravina → odškrtne se.
  
  Nic se nepřidá dvakrát.
- **Odškrtnuté, ale neukončené položky** zůstanou v „V košíku“ 12 hodin. Pak se appka jednou zeptá „Dát koupené do lednice?“ **[A]**.

## Okrajové případy
| Situace | Chování |
|---|---|
| Výrobek na seznamu už v lednici je | dlaždice má štítek „doma: ½“; nic se neblokuje |
| Položku smaže někdo jiný, zatímco ji odškrtávám | vyhraje novější změna; smazanou položku jde 10 s vrátit |
| Obecná potravina „šunka“ a koupím 2 různé šunky | obě jdou do lednice, položka seznamu se odškrtne jednou |
| Uživatel nemá žádnou cenu | odhad útraty se neukazuje, jen „ceny zatím nemáme“ |
