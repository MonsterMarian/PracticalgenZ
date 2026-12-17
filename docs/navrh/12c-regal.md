# 12c Vzhled „Regál“

Směr: **regál s cenovkami.** Appka si bere řeč českého supermarketu, kterou každý umí číst: police, cenovka, žlutá sleva, účtenka, nálepka na ovoci, čárový kód. Nic jiného se k tomu nepřidává.

## Nosné prvky

| Prvek | Kde | Význam |
|---|---|---|
| **Police** (`Shelf`) | Lednice, Nákup, Dnes | Věci stojí na polici, pod nimi je lišta s cenovkami. |
| **Cenovka** (`tag`) | pod každou věcí, u cen | Bílá = v klidu. Žlutá = všimni si (končí do 3 dnů, akce). Červená = hned (dnes, prošlé). |
| **Čárový kód** (`Barcode`) | dnešní energie, logo | Postup: snědená část je plná, zbytek bledý. |
| **Účtenka** (`receipt`) | jídelníček dne, shrnutí nákupu | Řádky, součet dole, zubatý okraj. |
| **Trubice** (`Tube`) | „Máš dost?“ na Dnes | Hladina = kolik z doporučení, čárka = 100 %. Zelená s fajfkou stačí, šrafovaná je odhad. |
| **Nálepka** (`Sticker`) | kvalita | Oválek jako na jablku s číslem 0–100. |

Na obrazovce je **jedno obří číslo** a **jedno žluté tlačítko**.

## Barvy

Jsou v `src/looks/regal/look.css`. Žlutá patří jen cenovkám a hlavnímu tlačítku, text na ní je vždy tmavý. Zelená, oranžová a červená znamenají stav, nikdy ozdobu. Ostatní barvu nesou obrázky jídla.

## Písmo

- `Sofia Sans` na text.
- `Sofia Sans Extra Condensed` (třída `display`) na nadpisy, čísla a cenovky.
- Cena se píše jako na cenovce: velké koruny, malé haléře nahoře (`Price`).

## Obrázky jídla

Vlastní, v `public/food-regal/<id potraviny>.svg`. Nakreslil je `scripts/food-art.mjs` z tagu `vzhled-1`, dnešní podoba skriptu kreslí jen Samolepky. Světlo jde zleva shora, stín je vpravo, všechno stojí na stejné čáře, aby to sedělo na polici. Emoji se nepoužívají. Když má výrobek fotku, přednost má fotka.

## Pohyb

- Pružiny jsou v proměnných `--spring` a `--snap`, běžná reakce do 300 ms.
- Čím častější akce, tím míň pohybu: přepnutí záložky se skoro nehýbe, uložení potravin má nálepku nebo razítko.
- Co změní místo, tam doklouže (`useGlide`), nezmizí a neobjeví se.
- List jde zavřít stažením dolů. Nevratné věci se potvrzují podržením (`HoldButton`).
- Při zapnutém omezení pohybu v systému se nic z toho nehýbe.

## Nedělat

Tečky mezi údaji (`a · b`), verzálky v popiscích, šipky na tlačítkách, stejné šedé karty pod sebou, záře, přechody barev, emoji, barevné levé okraje.
