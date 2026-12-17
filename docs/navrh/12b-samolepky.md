# 12b Vzhled „Samolepky“

Směr: **samolepky, které mají váhu.** Jídlo je v appce věc, ne řádek: dá se nakousnout, hodit do síťovky a spadne na hromadu. Obrazovky jsou plné barvy, velkého písma a jídla, nic dalšího se nepřidává.

## Cesta jídla

Čtyři místa leží vedle sebe: koupit, mít doma, sníst. Recepty nejsou hlavní věc, proto jsou až na konci. Přejíždí se prstem nebo lištou dole.

| Místo | Barva | Co je největší | Proč |
|---|---|---|---|
| **Koupit** | zelená | seznam, pod ním síťovka | Ťuknutí na řádek věc hodí do síťovky. Zaplacením se přesune domů. |
| **Doma** | modrá | jediná věc, která končí první | Velikost = naléhavost. Co počká, je malé a čtyři vedle sebe. |
| **Dnes** (start) | růžová | číslo, kolik zbývá | Pod ním hromada dnešního jídla. Plocha kousku = jeho energie, voda stoupá za ním, čárkovaná linka je plán. Níž „Máš dost?“ jako řádky přes celou obrazovku. |
| **Uvařit** | oranžová | jeden recept na obrazovku | Listuje se nahoru. Na pánvi leží, co se použije, co chybí, je jen obrys. |

Profil je fialový. Skener je mimo cestu, má vlastní tlačítko dostupné odevšad.

## Nosné prvky

| Prvek | Kde | Význam |
|---|---|---|
| **Samolepka** (`Picture`, `Cutout`) | všude | Potravina s bílým obrysem. Snědená část je vykousnutá, chybějící věc je jen obrys. |
| **Nápis od kraje ke kraji** (`Lettering`) | nadpisy | Každý řádek si vezme takovou šířku písma, aby zaplnil celou obrazovku. |
| **Hromada** (`Pile`, výpočet v `src/lib/pile.ts`) | síťovka, pánev, Dnes, přihlášení | Skutečné pády a opírání. Dnes reaguje na náklon telefonu. |
| **Ukousnutí** (`Bite`) | ubrání ze zásob | Množství se nastaví tažením po samolepce. |

## Barvy

Jsou v `src/looks/samolepky/look.css`. Jedno místo = jedna barva přes celou obrazovku, list je její světlá verze. Text je skoro černá fialová, v tmavém režimu se barvy ztmaví a text je světlý. Samolepky jsou ve dne i v noci stejné. Oranžový a červený štítek (`flag`) znamená stav, nikdy ozdobu.

`paint()` barví kořen stránky a prohlížeč při tom přepočítá styl úplně všeho. Volá se jen při otevření obrazovky, ne při skrolu.

## Písmo

- `Anybody` (třídy `display`, `wide`, `fit`) na nápisy a čísla. Má proměnnou šířku 50–150 %.
- `Archivo` na text.

## Obrázky jídla

Vlastní, v `public/food/<id potraviny>.svg`. Kreslí je `scripts/food-art.mjs` (`npm run food:art`), ručně se nemění. Skript zároveň zapíše skutečné rozměry kreseb do `src/lib/food-art.json`, podle nich se věci opírají. Emoji se nepoužívají. Když má výrobek fotku, přednost má fotka.

Ikonu appky a barvu úvodní obrazovky vygeneruje z `src/app/icon.svg` příkaz `npm run android:assets`.

## Pohyb

- Pružiny jsou v proměnných `--spring` a `--snap`.
- Na co se ťukne, to samo přeletí do otevřeného listu (`lift`), nezmizí a neobjeví se znovu.
- Co změní místo, tam doklouže (`useGlide`).
- List jde zavřít stažením dolů. Nevratné věci se potvrzují podržením (`HoldButton`).
- Při zapnutém omezení pohybu v systému se nic z toho nehýbe a hromada rovnou leží.

## Nedělat

Karty v kartách, stíny, přechody barev, tečky mezi údaji (`a · b`), verzálky v popiscích, šipky na tlačítkách, emoji, druhé obří číslo na stejné obrazovce.
