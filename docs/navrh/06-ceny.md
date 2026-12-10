# 06 — Ceny

## Princip: ceny se nepřepisují, jen přibývají
Cena výrobku se mění (zdražení, akce, jiný obchod), proto appka **nedrží „cenu výrobku“**. Drží **historii záznamů cen**. Aktualizovat cenu znamená přidat nový záznam. Starý zůstane, takže je vidět vývoj a nic se neztratí **[U: ceny musí jít aktualizovat]**.

## Záznam ceny
| Údaj | Poznámka |
|---|---|
| výrobek, nebo obecná potravina | obecná u volného zboží (banány za kg) |
| obchod | řetězec ze seznamu (Albert, Billa, Lidl, Kaufland, Penny, Tesco, Globus, COOP, Žabka, Rohlík, Košík, jiný) **[A]**; pobočka se nesleduje |
| cena | Kč za balení, nebo za kg/ks u volného zboží |
| velikost balení v tu chvíli | kvůli zmenšování balení při stejném kódu; z ní se počítá **cena za kg/l** |
| datum | den nákupu (z účtenky), jinak den zadání |
| druh | **běžná** / **akce** |
| platnost akce do | nepovinné; když chybí, akce se bere jako platná 7 dní **[A]** |
| zdroj | účtenka / vybalení nákupu / ruční / oprava |
| kdo | uživatel; při sdílení mimo domácnost anonymně, viz níže |

## Kde ceny vznikají
1. **Vybalení nákupu a Hotovo s nákupem** ([04](04-skenovani.md), [05](05-nakupni-seznam.md)): cena je předvyplněná poslední známou cenou v daném obchodě. Když ji uživatel nezmění, **znovu se neukládá**. Uloží se jen „potvrzeno dne X“, aby cena nestárla.
2. **Účtenka** (po MVP): přesné ceny, datum a obchod, akce poznané podle řádku slevy.
3. **Ručně** u výrobku: ťuk na cenu → **Aktualizovat cenu** → nová cena, obchod (předvyplněný) a akce ano/ne.
4. **Pole pro cenu je u každého výrobku vždy** [U]. U výrobku bez ceny je výzva „Víš, kolik to stojí?“.

## Jakou cenu appka ukazuje
- **Aktuální cena v obchodě X** = nejnovější běžná cena z X za posledních 90 dní.
- **Obvyklá cena** = medián běžných cen ze všech obchodů za posledních 90 dní. Používá se, když není zvolený obchod.
- **Akce:** zobrazuje se zvlášť („teď v akci v Lidlu za 24,90 do 15. 12.“) a do obvyklé ceny se nepočítá. Do odhadu útraty se použije, jen když je akce v zvoleném obchodě ještě platná.
- **Stáří ceny je vždy vidět:**
  - mladší než 30 dní: normálně;
  - 30–90 dní: šedě s datem („cena z 12. 9.“);
  - starší než 90 dní: použije se, jen když nic jiného není, s nápisem „stará cena“.
- **Vývoj ceny:** v detailu výrobku malý graf cen za poslední rok, podle obchodů.

## Kontrola překlepů
Když nová běžná cena vybočí o víc než 50 % od obvyklé, appka se zeptá: **„Opravdu 159 Kč? Obvykle 39 Kč.“** Odhalí to překlep i záměnu ceny za kg s cenou za balení. Uživatel může potvrdit.

## Opravy a mazání
- **Vlastní záznamy** jde opravit nebo smazat.
- **Cizí záznamy** (při sdílení) jde jen **nahlásit jako špatné**. Záznam se třemi nahlášeními se přestane používat **[A]**.

## Sdílení cen
- **V domácnosti:** vždy. Co zjistí jeden, vidí všichni.
- **Mezi všemi uživateli appky:** **[?] viz otázka 2.** Návrh pro variantu „sdílet“:
  - ostatním chodí jen anonymní data (výrobek, obchod, cena, datum, druh), nikdy uživatel ani domácnost;
  - medián cen je odolný vůči jednotlivým nesmyslům;
  - limit 200 záznamů cen na uživatele za den.

## Cena v receptech
Každý recept ukazuje dvě čísla, viz [08](08-recepty.md):
1. **Dokoupit za:** cena surovin, které v lednici chybí (podle obvyklé nebo aktuální ceny ve zvoleném obchodě). Tohle je pro „broke“ studenty to podstatné.
2. **Cena porce celkem:** všechny suroviny. Ty z lednice za cenu, kterou domácnost zaplatila, ty chybějící za obvyklou cenu, děleno počtem porcí.

**Filtr ceny** **[U]** pracuje s jedním z čísel podle přepínače: *Dokoupit do X Kč* / *Porce do X Kč*.

Recepty, u kterých chybí cena u víc než 30 % surovin (podle hmotnosti), mají u ceny „~“ a filtr je nevyřazuje **[A]**.

## Výpočet ceny použitého množství
- Cena za gram = cena balení ÷ velikost balení **platná pro ten záznam**.
- Použité množství × cena za gram = cena v receptu nebo hodnota v lednici.

## Okrajové případy
| Situace | Chování |
|---|---|
| Stejný výrobek, různé ceny v různých obchodech | v detailu seznam obchodů seřazený od nejlevnějšího; „nejlevněji: Lidl 29,90 (před 5 dny)“ |
| Zmenšené balení, stejná cena | cena za kg stoupne a je to vidět v grafu („zdražení skrz menší balení“) |
| Výrobek bez jakékoli ceny | výzva k zadání; v součtech „+ N bez ceny“ |
| Cena za kg u volného zboží, v lednici zadáno v ks | přepočet přes hmotnost kusu obecné potraviny |
| Akce bez data konce | platí 7 dní od zadání, pak zmizí z odhadů (záznam v historii zůstane) |
