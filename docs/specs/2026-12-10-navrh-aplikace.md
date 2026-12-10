# Practic GenZ — návrh aplikace (fáze 0)

Datum: 2026-12-10 · Stav: návrh ke schválení

Značky v textu:
- **[rozhodl uživatel]** — přímo z rozhovoru, neměnit bez něj.
- **[návrh agenta]** — rozhodnutí agenta; uživatel ho může změnit.
- **[ověřit ve fázi 1]** — fakt nebo zdroj, který ještě nikdo neověřil.

---

## 1. Proč a pro koho

Mladí lidé s malým rozpočtem (studenti, první práce) potřebují:
- vědět, co mají doma, a uvařit z toho, ať nic nevyhazují;
- rychle nakoupit podle seznamu, ve kterém se dá věc najít očima;
- jíst rozumně, aniž by museli rozumět výživě.

Aplikace propojuje všechno jednou smyčkou:

```
sken / fotka / účtenka ─▶ lednice ─▶ sním (celé nebo část) ─▶ bary výživy
                             │
                             ├─▶ recepty z toho, co mám ─▶ uvařeno ─▶ odečte z lednice (+ bary, když sním)
                             └─▶ došlo ─▶ nákupní seznam ─▶ koupeno ─▶ lednice
```

Základní jednotka všeho je **položka v lednici: co to je a kolik zbývá**.
Snědení části (např. 0,5) odečte z lednice a stejné množství přičte do barů.

## 2. Cíle, ne-cíle, anti-cíle

**Cíle**
- Přidat jídlo do lednice nebo „sním“ do 5 sekund od naskenování.
- Bary, kterým rozumí každý: zelené pásmo = dobře.
- Recepty, které jdou uvařit hned (nebo s 1–2 dokoupenými věcmi), s filtrem na cenu.
- Žádný údaj o zdraví není povinný. Bez nich appka počítá se standardními hodnotami **[rozhodl uživatel]**.

**Ne-cíle (teď ne)**
- iOS **[rozhodl uživatel]**.
- Jiné jazyky a trhy než Česko **[rozhodl uživatel]**.
- Propojení s hodinkami. Přijde v budoucnu, zatím se zadává ručně **[rozhodl uživatel]**.
- Monetizace. Projekt je osobní a provoz má být zdarma **[rozhodl uživatel]**.

**Anti-cíle (selhání, i kdyby všechno fungovalo)**
- Appka působí jako lékař: dává diagnózy nebo „předepisuje“.
- Odhad tváří jako přesné číslo, hlavně u vitamínů a u fotek jídla.
- Zadávání je tak otravné, že ho lidi po týdnu vzdají.
- Zdravotní údaje jednoho člena domácnosti uvidí ostatní.

## 3. Omezení

- **Platforma:** jen Android, telefon uživatele. Bez iOS a bez Mac emulátoru **[rozhodl uživatel]**.
- **Jazyk:** čeština, české obchody a výrobky **[rozhodl uživatel]**.
- **Kdo staví:** AI agenti (Claude a další AI), uživatel řídí. Kód proto musí být psaný tak, aby se v něm agent rychle zorientoval: jednoduchá struktura a testy u logiky.
- **Náklady:** provoz zdarma. AI pro fotky a účtenky (kterou službu a jak ji platit) vyřeší uživatel později **[rozhodl uživatel]**. Návrh proto drží AI volání za jedním rozhraním, aby šla služba vyměnit.
- **Právo:**
  - Zdravotní údaje jsou citlivá data podle GDPR (čl. 9): výslovný souhlas, šifrování, smazání na požádání.
  - Appka nesmí poskytovat lékařské rady, jinak hrozí, že spadne pod zdravotnické prostředky (MDR). Všude se proto mluví o „odhadu“ a „wellness“.
  - Licence datových zdrojů viz kap. 8.

## 4. Funkce 1 — Skener, lednice a recepty

### 4.1 Přidání jídla (tři vstupy)
1. **Čárový kód (EAN).** Výrobek se dohledá v Open Food Facts. Když tam chybí, uživatel vyfotí tabulku nutričních hodnot (AI ji přečte) nebo ji opíše ručně. Takový výrobek se pak uloží, aby ho příště nemusel zadávat znovu.
2. **Fotka jídla bez obalu** (talíř, ovoce). AI pozná jídlo a odhadne porci, uživatel to potvrdí nebo opraví. Výsledek je vždy označený jako odhad.
3. **Fotka účtenky.** AI z ní přečte položky a ceny a přidá je do lednice najednou **[rozhodl uživatel: ceny z fotek uživatele]**. Položky, které nepozná, uživatel spáruje ručně (sken nebo hledání).

### 4.2 Co s tím (po každém přidání)
Uživatel volí: **Do lednice** / **Sním teď** / **Část sním, zbytek do lednice**.
- Množství se zadává jako zlomek balení (0,5), gramy, nebo kusy.
- Velikost balení se bere z databáze, jinak ji zadá uživatel.
- Před potvrzením „sním“ appka ukáže náhled, o kolik se bary posunou: průhledné prodloužení baru.

### 4.3 Lednice
- Mřížka s fotkami výrobků. U každé položky je zbývající množství a volitelně datum spotřeby.
- Ruční úpravy: snědeno, vyhozeno, oprava množství.
- Když položka dojde, appka nabídne přidat ji na nákupní seznam.

### 4.4 Domácnost (sdílení)
- Více uživatelů se připojí do jedné domácnosti přes pozvánku nebo kód **[rozhodl uživatel]**.
- Lednice a nákupní seznam jsou sdílené. Bary, profil a zdravotní údaje jsou vždy soukromé.
- Každá položka má příznak **Společné / Moje**. Výchozí hodnotu nastaví domácnost („u nás je všechno společné“ nebo „každý své“). Kdo si chce brát jen své, nastaví „každý své“ a funguje to, jako by měl vlastní lednici **[návrh agenta, podle odpovědi uživatele]**.
- Recepty počítají se Společným a Mým. Cizí „Moje“ položky nepoužívají **[návrh agenta]**.

### 4.5 Recepty
- **Zdroje:** databáze receptů i receptů generovaných AI **[rozhodl uživatel]**. Recepty od AI se označí a jejich výživa se dopočítá stejně jako u ostatních.
- **Řazení:**
  1. mám všechno,
  2. chybí 1–2 věci (ty jdou jedním ťuknutím na seznam),
  3. ostatní.
  
  V rámci skupin mají přednost suroviny, kterým brzy končí spotřeba.
- **Filtry:**
  - **cena porce** **[rozhodl uživatel]**,
  - čas přípravy,
  - dieta a alergie z profilu,
  - „co doplní můj nejslabší bar“ (např. málo železa → recepty bohaté na železo) **[návrh agenta]**.
- **Uvařeno:** suroviny se odečtou z lednice a vzniklé porce lze sníst (bary) nebo uložit do lednice jako hotové jídlo.
- **Zdroj databáze receptů** zatím není vybraný **[ověřit ve fázi 1]**. Když se nenajde volně použitelná česká databáze, MVP začne s vlastní sadou ~50 levných receptů. Ty se jednou vygenerují pomocí AI, ručně zkontrolují a uloží jako data **[návrh agenta]**.

## 5. Funkce 2 — Nákupní seznam z obrázků

- Mřížka dlaždic s **fotkou konkrétního výrobku** **[rozhodl uživatel]**. Když fotka chybí, zobrazí se obecná ikona kategorie. Dlaždice jsou seskupené podle oddělení v obchodě.
- **Fotky** pochází z Open Food Facts nebo z fotky uživatele při skenování **[návrh agenta]**.
- **Přidávání:**
  - hledání,
  - „Často kupuju“ **[rozhodl uživatel]**: automaticky z historie nákupů plus položky ručně připnuté nahoru,
  - z receptu (chybějící suroviny),
  - z lednice („došlo“).
- **V obchodě:** ťuk = koupeno. Naskenování doma nebo fotka účtenky položku odškrtne a přesune do lednice.
- **Odhad ceny seznamu** podle posledních známých cen **[návrh agenta]**.

### 5.1 Ceny
- **Zdroje:** fotky účtenek uživatelů. Kde cena chybí, zůstane u výrobku pole pro ruční zadání **[rozhodl uživatel]**.
- **Ukládá se:** výrobek (EAN), obchod, cena a datum. Platí poslední známá cena, případně průměr za 30 dní.
- **Sdílení cen:** ceny se sdílí v rámci domácnosti. Jestli je sdílet mezi všemi uživateli appky (anonymně, kvůli rychlejšímu zaplnění), zůstává otevřené **[otevřená otázka, viz kap. 11]**.

## 6. Funkce 3 — Výživa (hlavní funkce)

### 6.1 Co se měří
- **Energie a makra:** energie, bílkoviny, sacharidy, cukry, tuky, nasycené tuky, vláknina, voda.
- **Vitamíny:** A, C, D, E, K, B1, B2, B3, B5, B6, B7, B9 (folát), B12.
- **Minerály:** vápník, železo, hořčík, draslík, sodík/sůl, zinek, selen, jód, fosfor.
- **Volitelně:** omega-3, kofein, alkohol.

**Odkud vitamíny:** na obalech povinně jsou jen energie, tuky, nasycené tuky, sacharidy, cukry, bílkoviny a sůl. Proto se každý výrobek spáruje s **obecnou potravinou** ve výživové databázi (šunka → „šunka vepřová, vařená“). Chybějící živiny se dopočítají z ní, a hodnoty z obalu mají vždy přednost.
- Párování navrhne appka (z kategorie a názvu, případně AI) a uživatel ho může změnit.
- Každá hodnota nese příznak **přesné (z obalu) / odhad**. Bar, ve kterém je hodně odhadů, to ukazuje (např. šrafováním).

### 6.2 Typy barů a sweet spot
| Typ | Živiny | Zelené pásmo |
|---|---|---|
| **Dosáhni** | vitamíny, minerály, vláknina, voda | od doporučené dávky po horní bezpečnou mez |
| **Trefa** | energie, bílkoviny | úzké pásmo kolem cíle |
| **Nepřekroč** | sůl, cukry, nasycené tuky, alkohol | od 0 po limit |

- **Doporučené dávky a horní meze** se berou z oficiálních referenčních hodnot (EFSA nebo DACH, které používá i ČR) podle věku, pohlaví a stavu (těhotenství, kojení) **[ověřit ve fázi 1, který zdroj]**.
- **Hlavní obrazovka:** všechny bary na jedné obrazovce, nejslabší nahoře. Ťuknutím na bar uživatel uvidí, co ho nejvíc plnilo, a recepty, které ho doplní.

### 6.3 Model zásob v těle (bary přecházejí do dalšího dne)
**[rozhodl uživatel: bary nezačínají každý den od nuly; model schválen]**

Bar ukazuje **odhad zásoby v těle**, ne denní součet. Pro každou živinu *n* se počítá:

```
Z_n(t + Δt) = Z_n(t) · e^(−Δt / τ_n) + k_n · příjem_n
```

| Symbol | Význam |
|---|---|
| `Z_n` | zásoba živiny n |
| `τ_n` | časová konstanta, jak dlouho tělo živinu drží |
| `k_n` | osobní koeficient, výchozí 1,0 (kap. 6.5) |
| `příjem_n` | množství živiny ve snědeném jídle |

- **Kde je 100 %.** Kdo jí každý den přesně doporučenou dávku `D_n`, ustálí se na zásobě `Z*_n = D_n / (1 − e^(−1/τ_n))` (τ ve dnech). Bar ukazuje `Z_n / Z*_n`, takže 100 % znamená ustálený stav při doporučeném příjmu.
- **Hranice pásem** se odvodí stejně z dolní a horní referenční hodnoty.
- **Výpočet** probíhá při každém otevření appky a při každém jídle. Nic nemusí běžet na pozadí.

**Skupiny τ** (přibližné výchozí hodnoty, přesné doplnit z literatury) **[ověřit ve fázi 1]**:

| Skupina | τ (řádově) | Živiny |
|---|---|---|
| Krátká | hodiny až ~1 den | voda, sodík, bílkoviny |
| Střední | dny až týdny | vitamín C, většina B vitamínů, draslík, hořčík, zinek |
| Dlouhá | týdny až měsíce | A, D, E, K, B12, folát, železo, jód, vápník |

**Energie je výjimka.** Přebytek energie se ukládá jako váha, ne jako zásoba. Energie má proto:
- **denní bar** (trefa) a
- **týdenní rozpočet**: když přestřelíš sobotu, appka ukáže, kolik ubrat ve zbytku týdne **[návrh agenta]**.

Makra „nepřekroč“ (cukry, sůl, nasycené tuky, alkohol) se počítají jako denní součet. U nich nejde o zásobu, ale o denní dávku **[návrh agenta]**.

### 6.4 Profil a cíl
Všechny údaje jsou nepovinné **[rozhodl uživatel]**. Co chybí, nahradí standard pro dospělého.

| Údaj | K čemu |
|---|---|
| věk, pohlaví, výška, váha | doporučené dávky, výdej energie (vzorec Mifflin-St Jeor) |
| aktivita (sedavá až velmi aktivní) | výdej energie |
| cíl: zhubnout / udržet / nabrat / nabrat svaly / jen jíst zdravě | cíl energie a bílkovin, rychlost změny váhy |
| krevní tlak (ruční zadání) | při vysokém tlaku nižší limit soli, vyšší cíl draslíku |
| stav: těhotenství, kojení, vegan, vegetarián, sport | posun dávek (folát, železo, B12, bílkoviny) |
| alergie, celiakie, laktóza, cukrovka | filtr receptů, varování u výrobků |

Zdravotní stavy jen posouvají sweet spoty a filtrují. Appka **nikdy** nediagnostikuje a u stavů, jako je vysoký tlak nebo cukrovka, připomene konzultaci s lékařem.

### 6.5 Učení z dat (osobní přizpůsobení)
1. **Váha (nepovinné, ideálně 1× týdně).**
   - Z trendu váhy (vyhlazeného) a zaznamenaného příjmu appka dopočítá **skutečný výdej energie** a upraví cíl energie.
   - Tohle je měřitelná podoba toho, „kolik kdo spálí“.
   - Platí jen při rozumně poctivém zapisování. Když jsou v záznamech díry, appka učení pozastaví a řekne proč **[návrh agenta]**.
2. **Krevní testy (nepovinné).**
   - Uživatel zadá výsledek (např. vitamín D, feritin, B12) a datum.
   - Appka porovná výsledek s modelovanou zásobou a upraví osobní koeficient `k_n` té živiny (např. horší vstřebávání → menší `k_n`) **[rozhodl uživatel: ano, pokud to model posune]**.
   - Převod výsledku z krve na „zásobu“ je přibližný. Úprava `k_n` má proto omezený rozsah (např. 0,5–1,5) a je u ní vysvětlení.
3. **Hodinky:** v budoucnu (Health Connect): kroky, váha, tlak, výdej energie.

## 7. Obrazovky (první návrh)
1. **Dnes:** bary výživy, nejslabší nahoře, a velké tlačítko **Skenovat**.
2. **Skener:** kamera s přepínačem kód / jídlo / účtenka, pak volba „lednice / sním / část“.
3. **Lednice:** mřížka fotek, filtr Moje/Společné, řazení podle spotřeby.
4. **Recepty:** seznam podle dostupnosti, filtry, detail s tlačítkem „uvařeno“.
5. **Nákup:** mřížka dlaždic podle oddělení, nahoře „Často kupuju“.
6. **Profil:** nepovinné údaje, cíl, váha, krevní testy, domácnost, souhlas se zpracováním zdravotních údajů.

Konkrétní podobu obrazovek řeší fáze 2.

## 8. Data a technologie
- **Databáze a přihlášení:** stejný Supabase projekt jako MicroWins (MW) a BetterNotes (BN), `mgxbvayypbrrbdzurgcj`, region Frankfurt **[rozhodl uživatel]**.
  - **Přihlášení** e-mailem a heslem, bez potvrzovacího e-mailu (v projektu je *Confirm email* vypnuté). Jeden účet tak funguje ve všech třech appkách.
  - **Google přihlášení není:** na Androidu by vyžadovalo nativní deep link. Platí stejné rozhodnutí jako v MW (`MicroWins/DATABAZE.md`, kap. 5).
  - **Daň za to:** zapomenuté heslo si uživatel sám neobnoví (obnova chodí mailem) a adresa se neověřuje.
  - **Vzor přihlášení:** `MicroWins/src/lib/account.ts`. Appka sama nikoho neodhlásí, heslo se v zařízení neukládá a funguje i offline.
  - **Tabulky s vlastní předponou** (např. `genz_`), aby se nepotkaly s tabulkami MW (`records`, `profiles`), BN (`notes_outbox`) a SlaveMobil (`tabulky`, `udalosti`, `prikazy`). Sdílenou tabulku `profiles` nepřepisovat.
  - **RLS (pravidla, kdo vidí který řádek):**
    - osobní data: `user_id = auth.uid()`,
    - lednice a nákupní seznam: člen domácnosti (přes tabulku členství),
    - zdravotní údaje: oddělená tabulka, vždy jen vlastník.
  - **Limity bezplatného tarifu sdílí všechny appky** (500 MB databáze, 1 GB úložiště souborů). Fotky účtenek a výrobků proto zmenšovat a účtenky po přečtení mazat **[návrh agenta]**.
  - **Veřejný klíč** (`sb_publishable_…`) smí do repa, tajný (`sb_secret_…`) nikdy.
- **Aplikace:** stejný základ jako MW a BN, tedy Next.js (statický export) + Capacitor + živé aktualizace (OTA) přes GitHub **[návrh agenta: převzít osvědčené]**.
  - Proč: skripty na sestavení, podepsání APK a OTA, synchronizace offline napřed (`MicroWins/src/lib/sync*.ts`) a přihlášení už existují a jsou otestované.
- **Čtení čárových kódů:** nativní plugin Capacitoru s ML Kit, přímo v telefonu, zdarma a offline. Je to nativní část, takže musí být v APK od první verze (OTA ji nedoručí).
- **Párování na výživovou databázi:** USDA je anglicky, takže obecné potraviny potřebují český název. Začne se s ručně přeloženou sadou několika stovek nejčastějších potravin **[návrh agenta]**.
- **Výrobky:** Open Food Facts (EAN, nutriční hodnoty, fotky).
  - Licence: data ODbL, fotky CC BY-SA. Je potřeba uvést zdroj **[ověřit ve fázi 1]**.
  - Nové výrobky od uživatelů lze volitelně poslat zpět do Open Food Facts.
- **Vitamíny a minerály:** USDA FoodData Central (volné dílo) a/nebo česká nutriční databáze (licenci ověřit) **[ověřit ve fázi 1]**.
- **Referenční dávky:** EFSA nebo DACH **[ověřit ve fázi 1]**.
- **AI (fotky jídla, účtenky, tabulky z obalů, generované recepty):** jedno rozhraní uvnitř appky, konkrétní služba se vybere později. Provoz zdarma řeší uživatel **[rozhodl uživatel]**.
- **Offline:** sken a zápis „sním“ musí fungovat bez signálu (obchod, menza) a synchronizovat se, až bude připojení. Použije se stejný vzor jako v MW: data v telefonu, deník změn, novější změna vyhrává **[návrh agenta]**.

## 9. Rozsah MVP (fáze 3) **[návrh agenta]**
**V MVP:**
1. Účet a domácnost (pozvánka, Společné/Moje).
2. Sken EAN → lednice / sním / část; ruční zadání chybějícího výrobku.
3. Bary: energie, makra a ~10 klíčových mikroživin (vitamíny C, D, B12, folát, železo, vápník, hořčík, draslík, sodík, vláknina) s modelem zásob.
4. Profil (všechno nepovinné) a cíl.
5. Obrázkový nákupní seznam s „Často kupuju“ a ručními cenami.
6. Recepty z databáze s řazením podle dostupnosti a filtrem ceny.

**Po MVP:**
- fotka jídla, fotka účtenky, AI recepty, všechny živiny,
- učení z váhy, krevní testy, hodinky,
- sdílení cen mezi všemi uživateli.

Proč takhle: MVP uzavře celou smyčku bez placené AI, takže jde zadarmo hned otestovat na sobě a na spolubydlících.

## 10. Fáze projektu
| Fáze | Obsah | Výstup |
|---|---|---|
| 0 Plánování | tento dokument | schválený návrh |
| 1 Konkurence a zdroje | Yuka, Cronometer, MacroFactor, MyFitnessPal, Kalorické tabulky, Bring!, Supercook, KitchenPal/NoWaste; recenze s 1★; ověřit datové zdroje, licence a τ hodnoty | co převzít (nápady a UX, ne kód, grafiku ani texty), vybrané zdroje |
| 2 Návrh UX | obrazovky, klikací prototyp, test s pár studenty | ověřený návrh obrazovek |
| 3 MVP | kap. 9 | appka na telefonu |
| 4 Beta | používání v reálné domácnosti | opravy, priority |
| 5 Vydání | Google Play | |
| X Rozšíření | kap. 9 „po MVP“, hodinky, akce v obchodech | |

## 11. Otevřené otázky
- Sdílet ceny z účtenek mezi všemi uživateli appky (anonymně), nebo jen v domácnosti?
- Konkrétní zdroj databáze receptů (české recepty, licence) **[fáze 1]**.
- Konkrétní AI služba a způsob, jak zůstat zdarma **[řeší uživatel později]**.

## 12. Co je na programátorovi
- Struktura kódu, datový model, knihovny pro UI a grafy.
- Algoritmus párování výrobku na obecnou potravinu (pravidla, případně AI).
- Přesný vzorec vyhlazení váhy a výpočtu výdeje energie, pokud splní kap. 6.5.
- Vzhled barů a šrafování odhadů, pokud zůstane „zelené pásmo = dobře“.
- Logika modelu zásob (kap. 6.3) a výpočtu doporučených dávek musí mít automatické testy.
