# 01 — Účty a domácnost

## Účet
- **Registrace a přihlášení e-mailem a heslem** přes sdílený Supabase projekt (MW, BN) **[U]**. Bez potvrzovacího e-mailu a bez Google loginu, viz [09](09-data-a-synchronizace.md).
- **Jeden účet funguje i v MW a BN.** Uživatel, který už účet má, se jen přihlásí.
- **Appka sama nikoho neodhlásí** a funguje i offline. Vzor je `MicroWins/src/lib/account.ts` **[A]**.
- **Zapomenuté heslo:** sám si ho uživatel neobnoví, protože se neposílají e-maily. Obrazovka přihlášení to řekne předem **[A]**.
- **Přezdívka a barva** jsou to jediné, co o člověku vidí ostatní členové domácnosti.
- **Minimální věk 15 let** (věk pro souhlas se zpracováním údajů v ČR). Při registraci se zaškrtává „je mi 15+“ **[A]**.

## Domácnost
**„Upozornění“ v této části** znamená v MVP záznam v **přehledu novinek v appce**. Push notifikace přijdou po MVP, viz [99](99-otevrene-otazky.md), otázka 4.

Každý uživatel je **vždy právě v jedné domácnosti** **[A]**. Kdo nikoho nepozve, má domácnost o jednom členu a appka ho slovem „domácnost“ vůbec neobtěžuje.

### První spuštění
1. Registrace nebo přihlášení.
2. **„Nejdřív naskenuj, co máš doma“:** tři kroky (naskenuj, řekni, co jíš, uvidíš, jestli máš dost) a tlačítko rovnou do skeneru v režimu **Mám doma** ([04](04-skenovani.md)). „Teď ne“ pustí dál.
   - Sdílení lednice (pozvat, zadat kód) je odkaz dole, nepřekáží. Bez něj vznikne domácnost o jednom členu.
   - Dokud není nic doma nebo nic zapsaného, drží první dva kroky na přehledu.
3. Nastavení domácnosti **„Co je v lednici“**: *Všechno společné* / *Každý své*. Určuje jen výchozí hodnotu přepínače Společné/Moje u nových zásob.
4. Krátký profil (všechno nepovinné), viz [07](07-vyziva.md).

### Pozvánka
- **Kód:** 6 znaků bez snadno zaměnitelných znaků (0/O, 1/I) a k tomu QR kód. Platí 48 hodin a použít ho může víc lidí **[A]**.
- Kód vygeneruje kterýkoli člen. Nový kód ten starý zneplatní.
- **Kdo kód zadá, je hned členem** (bez schvalování). Ostatní členové dostanou upozornění „Do domácnosti se připojil X“ **[A]**.
- **Strop 8 členů** (kolej, sdílený byt) **[A]**.

### Připojení člověka, který už má data
Uživatel má vlastní domácnost s lednicí a připojuje se k jiné. Appka se zeptá:
- **Vzít moje zásoby s sebou** → zásoby se přesunou do nové domácnosti jako „Moje“;
- **Nechat je být** → stará domácnost zanikne i se zásobami.

Záznamy jídla, bary a profil jsou osobní a zůstávají vždy.

### Odchod z domácnosti
- Zásoby „Moje“ odcházejícího **odejdou s ním** do nové domácnosti o jednom členu. Společné zásoby zůstanou.
- Položky na seznamu, které přidal, zůstanou.
- Odchází-li poslední člen, domácnost se smaže i se společnými zásobami.
- **Odebrání člena:** může ho odebrat kterýkoli člen. Ostatní to uvidí v historii („X odebral Y“), aby to nebylo potichu **[A]**. Rozdělení zásob je stejné jako při odchodu.

### Co vidí ostatní členové
| Data | Vidí ostatní? |
|---|---|
| přezdívka, barva | ano |
| zásoby a kdo je přidal, příznak Moje/Společné | ano |
| nákupní seznam, kdo co přidal a koupil | ano |
| historie pohybů v lednici (kdo co ubral a kolik) | **[?] viz otázka 1** |
| záznamy jídla, bary, cíl, váha, zdraví, krevní testy | **nikdy** |
| ceny, které zadal | ano, v rámci domácnosti (mezi všemi uživateli viz [06](06-ceny.md)) |

### „Moje“ zásoby v praxi
- **Cizí „Moje“ zásobu jde sníst, ale ne potichu.** Appka se zeptá „Tohle patří X. Opravdu?“ a X dostane upozornění **[A]**. Appka tím neřeší, kdo smí co jíst; jen to nesmí proběhnout bez povšimnutí.
- **Recepty** počítají jen se Společnými a vlastními „Moje“ zásobami, viz [08](08-recepty.md).
- **Majitel může „Moje“ kdykoli přepnout na Společné** (a obráceně), třeba „vem si klidně“.

## Smazání účtu
Smaže se:
- profil, zdravotní údaje, záznamy jídla, váha, krevní testy;
- jeho „Moje“ zásoby.

Zůstane:
- společné zásoby;
- výrobky, které přidal do sdílené databáze, a ceny (anonymizované, bez vazby na účet).

Před smazáním appka nabídne **export všech dat do souboru** (GDPR).

## Okrajové případy
| Situace | Chování |
|---|---|
| Připojení k domácnosti bez internetu | nejde, appka řekne „připoj se k internetu“; zbytek appky funguje dál |
| Neplatný nebo prošlý kód | „Kód neplatí, požádej o nový“ |
| Dva lidé současně opouští domácnost | každý odchod je samostatná akce, poslední zbývající smaže domácnost až po potvrzení |
| Domácnost je plná | „Domácnost má maximum 8 lidí“ |
| Člověk je přihlášený na dvou telefonech | obě zařízení se synchronizují (stejně jako MW) |
