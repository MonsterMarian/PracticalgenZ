import type { Equipment, MealType, Recipe } from "@/lib/model";

/** Levné recepty podle ověřených zdrojů, seznam je v docs/navrh/08-recepty.md. Surovina je „id množství v gramech“, otazník znamená nepovinnou. */
function recipe(
  name: string, type: MealType, servings: number, minutes: number, equipment: Equipment[], ingredients: string, steps: string[],
): Recipe {
  return {
    name, type, servings, minutes, equipment, steps,
    ingredients: ingredients.split(", ").map((part) => {
      const [food, g] = part.split(" ");
      return { food: food.replace("?", ""), g: Number(g), ...(food.endsWith("?") ? { optional: true as const } : {}) };
    }),
  };
}

export const RECIPE_BOOK: Record<string, Recipe> = {
  "ovesna-kase": recipe("Ovesná kaše s banánem", "snidane", 1, 10, ["mikrovlnka"], "vlocky 50, mleko 350, banan 120, med? 10, sul? 0.5", [
    "Vločky zalij mlékem ve velké misce, kaše při vaření stoupá. Přidej špetku soli.",
    "Vař v mikrovlnce 5 minut na plný výkon, v polovině zamíchej.",
    "Nech 2 minuty stát, ať zhoustne. Navrch nakrájej banán a případně přidej med.",
  ]),
  "vlocky-pres-noc": recipe("Vločky přes noc", "snidane", 1, 5, [], "vlocky 60, jogurt 150, mleko 100, boruvky? 50", [
    "Vločky, jogurt a mléko smíchej ve sklenici nebo krabičce.",
    "Zavři a nech přes noc v lednici.",
    "Ráno přidej ovoce a jez studené.",
  ]),
  "bananove-livance": recipe("Banánové lívanečky", "snidane", 1, 15, ["plotynka"], "banan 120, vejce 110, vlocky 40, olej 5", [
    "Banán rozmačkej vidličkou a smíchej s vejci a vločkami.",
    "Těsto nech 5 minut stát, ať vločky změknou.",
    "Na středním ohni smaž na oleji malé lívance 2 až 3 minuty, otoč je a dopeč ještě minutu.",
  ]),
  "avokadovy-chleb": recipe("Chleba s avokádem a vejcem", "snidane", 1, 20, ["plotynka"], "chleb 100, avokado 100, vejce 55, citron? 10, sul 1, pepr 0.5", [
    "Vejce vlož do vroucí vody a vař 9 minut. Pak ho 2 minuty chlaď pod studenou vodou a oloupej.",
    "Avokádo rozmačkej se solí, pepřem a pár kapkami citronu a namaž na chleba.",
    "Navrch dej vejce na plátky.",
  ]),
  smoothie: recipe("Banánové smoothie s borůvkami", "snidane", 1, 5, ["mixer"], "banan 120, mleko 250, boruvky 80, vlocky? 20", [
    "Všechno dej do mixéru.",
    "Mixuj asi minutu dohladka a hned vypij.",
  ]),
  omeleta: recipe("Omeleta se sýrem", "hlavni", 1, 10, ["plotynka"], "vejce 165, eidam 30, olej 5, rajce? 100, sul 1", [
    "Vejce rozklepni do misky, osol a krátce prošlehej vidličkou.",
    "Olej rozehřej na středním ohni, vlij vejce a několikrát je shrň od okrajů ke středu.",
    "Dokud je povrch ještě vlhký, posyp ho strouhaným sýrem, přelož omeletu napůl a nech minutu dojít.",
    "Podávej s nakrájeným rajčetem.",
  ]),
  "cockova-polevka": recipe("Hustá čočková polévka", "hlavni", 4, 50, ["plotynka"], "cocka 250, cibule 100, mrkev 160, cesnek 8, rajcata-konzerva 400, olej 15, majoranka? 2, sul 6", [
    "Na oleji 5 minut opékej cibuli, mrkev na kostičky a česnek.",
    "Přisyp propláchnutou čočku, rajčata a 1,2 litru vody a přiveď k varu.",
    "Vař na mírném ohni 30 až 40 minut, dokud čočka nezměkne. Červená je hotová už za 15.",
    "Na konec osol a přidej majoránku.",
  ]),
  "testoviny-rajce": recipe("Těstoviny s rajčatovou omáčkou", "hlavni", 2, 30, ["plotynka"], "testoviny 200, rajcata-konzerva 400, cibule 100, cesnek 8, olej 15, eidam? 60, sul 4", [
    "Na oleji 5 minut opékej nakrájenou cibuli, pak na minutu přidej česnek.",
    "Přilij rajčata, osol a nech 15 až 20 minut probublávat, dokud omáčka nezhoustne.",
    "Mezitím uvař těstoviny v osolené vodě podle obalu.",
    "Smíchej je s omáčkou a posyp strouhaným sýrem.",
  ]),
  "testoviny-tunak": recipe("Těstoviny s tuňákem a kukuřicí", "hlavni", 2, 15, ["plotynka"], "testoviny 200, tunak 130, kukurice 140, zakysana-smetana 150, pepr 1, sul 3", [
    "Těstoviny uvař podle obalu a nech si trochu vody z vaření.",
    "Tuňáka a kukuřici slij a na mírném ohni je prohřej se smetanou, nesmí se vařit.",
    "Vmíchej těstoviny. Když je omáčka hustá, přilij vodu z vaření.",
    "Osol, opepři a jez hned, nebo druhý den studené.",
  ]),
  chilli: recipe("Chilli s rýží", "hlavni", 4, 50, ["plotynka"], "mlete 300, fazole 240, kukurice? 140, rajcata-konzerva 400, cibule 100, cesnek 8, paprika-mleta 5, chilli 2, kmin-rimsky? 4, ryze 240, olej 10, sul 6", [
    "Na oleji 5 minut opékej cibuli. Přidej česnek, papriku, chilli a římský kmín a minutu míchej, ať se koření rozvoní.",
    "Přidej maso, rozmělni ho a opékej, dokud není celé propečené.",
    "Přilij rajčata a 200 ml vody, osol, přiklop a vař 20 minut na mírném ohni.",
    "Mezitím uvař rýži podle obalu.",
    "Do chilli přidej slité fazole a kukuřici a vař ještě 10 minut.",
  ]),
  "cizrnove-kari": recipe("Cizrna na kokosu", "hlavni", 3, 35, ["plotynka"], "cizrna 240, kokosove-mleko 400, rajcata-konzerva 200, cibule 100, cesnek 8, kari 6, spenat? 100, ryze 200, olej 10, sul 4", [
    "Dej vařit rýži podle obalu.",
    "Na oleji opékej cibuli 8 minut doměkka, pak na minutu přidej česnek a kari.",
    "Přidej rajčata, kokosové mléko a slitou cizrnu a vař 15 minut, dokud omáčka nezhoustne.",
    "Na poslední minutu vmíchej špenát, osol a podávej s rýží.",
  ]),
  "smazena-ryze": recipe("Smažená rýže s vejcem", "hlavni", 2, 30, ["plotynka"], "ryze 160, vejce 110, hrasek 100, mrkev 80, sojova-omacka 20, olej 15", [
    "Uvař rýži a rozprostři ji na talíř, ať vychladne a oschne. Nejlepší je ta ze včerejška z lednice.",
    "Na oleji 3 minuty opékej mrkev na malé kostičky, přidej hrášek a ještě 2 minuty míchej.",
    "Zeleninu odsuň na kraj a vedle udělej míchaná vejce.",
    "Přidej rýži a sójovku a 3 minuty opékej na silném ohni, dokud není všechno horké.",
  ]),
  "kure-ryze": recipe("Kuře s rýží a brokolicí", "hlavni", 2, 30, ["plotynka"], "kureci-prsa 300, ryze 160, brokolice 300, sojova-omacka 20, cesnek 4, olej 10", [
    "Dej vařit rýži podle obalu. Brokolici rozeber na malé růžičky.",
    "Kuře nakrájej na kousky a opékej na oleji 8 až 10 minut, uvnitř nesmí být růžové.",
    "Přidej brokolici, česnek, sójovku a 3 lžíce vody, přiklop a duš 4 až 5 minut.",
    "Podávej s rýží.",
  ]),
  "brambory-tvaroh": recipe("Pečené brambory s tvarohem", "hlavni", 2, 50, ["trouba"], "brambory 600, tvaroh 250, jarni-cibulka 30, olej 15, sul 4", [
    "Troubu předehřej na 200 °C. Brambory i se slupkou omyj, nakrájej na měsíčky a promíchej s olejem a solí.",
    "Peč 30 až 35 minut dozlatova, v půlce otoč.",
    "Tvaroh rozmíchej s nakrájenou cibulkou a špetkou soli a podávej k bramborám.",
  ]),
  "bramborova-polevka": recipe("Bramboračka", "hlavni", 4, 50, ["plotynka"], "brambory 500, mrkev 160, celer 100, zampiony 150, cibule 100, cesnek 8, mouka 30, olej 25, majoranka 2, sul 6", [
    "Na oleji 5 minut opékej cibuli a žampiony na plátky.",
    "Zapraš moukou a míchej, dokud nezezlátne. Postupně přilij 1,2 litru studené vody a rozmíchej hrudky.",
    "Přidej brambory, mrkev a celer na kostičky, osol a vař 20 minut doměkka.",
    "Nakonec přidej prolisovaný česnek a majoránku a ještě 2 minuty povař.",
  ]),
  "pita-hummus": recipe("Pita s hummusem", "hlavni", 1, 5, [], "pita 120, hummus 80, okurka 100, rajce 100", [
    "Zeleninu nakrájej na tenké plátky.",
    "Pitu rozřízni. Jestli máš toustovač nebo pánev, předtím ji krátce opeč.",
    "Vymaž ji hummusem a naplň zeleninou.",
  ]),
  "zapeceny-toust": recipe("Toust se šunkou a sýrem", "svacina", 1, 10, ["plotynka"], "toust 50, eidam 40, sunka 30, maslo? 5, kecup? 15", [
    "Mezi dva tousty dej sýr a šunku, zvenku je tence namaž máslem.",
    "Opékej na mírném ohni pod pokličkou, 3 minuty z každé strany, až se sýr rozteče.",
    "Podávej s kečupem.",
  ]),
  "kuskus-balkan": recipe("Kuskus s balkánským sýrem", "hlavni", 2, 12, ["konvice"], "kuskus 140, balkan 80, rajce 150, okurka 150, olej-olivovy 10", [
    "Kuskus zalij v misce 225 ml vroucí vody z konvice, přiklop a nech 5 minut.",
    "Načechrej ho vidličkou a nech trochu vychladnout.",
    "Přidej nakrájenou zeleninu, rozdrobený sýr a olej.",
  ]),
  "kuskus-cizrna": recipe("Kuskus s cizrnou z konvice", "hlavni", 2, 12, ["konvice"], "kuskus 140, cizrna 240, rajce 150, citron 20, olej-olivovy 10, sul 2", [
    "Kuskus zalij v misce 225 ml vroucí vody z konvice, přiklop a nech 5 minut. Pak ho načechrej vidličkou.",
    "Cizrnu slij a propláchni.",
    "Všechno smíchej s nakrájenými rajčaty, olejem, solí a citronovou šťávou.",
  ]),
  "nudle-vejce": recipe("Vylepšené instantní nudle", "hlavni", 1, 10, ["plotynka"], "instantni-nudle 60, vejce 55, mrazena-zelenina 120", [
    "Přiveď k varu půl litru vody s půlkou sáčku koření, soli je v něm hodně. Vař v ní 3 minuty mraženou zeleninu.",
    "Přidej nudle, vedle nich rozklepni do vody vejce a nemíchej.",
    "Přiklop a vař na mírném ohni asi 4 minuty, dokud bílek neztuhne.",
  ]),
  shakshuka: recipe("Vejce v rajčatech", "hlavni", 2, 25, ["plotynka"], "vejce 220, rajcata-konzerva 400, paprika 150, cibule 100, cesnek 8, paprika-mleta 3, kmin-rimsky? 2, olej 10, chleb? 120, sul 3", [
    "Na oleji 5 minut opékej cibuli a papriku na proužky.",
    "Přidej česnek, mletou papriku a římský kmín, po chvilce rajčata. Osol a vař 10 minut.",
    "Udělej v omáčce důlky, rozklepni do nich vejce a pod pokličkou nech 6 minut ztuhnout.",
    "Jez rovnou z pánve s chlebem.",
  ]),
  "zapeceny-kvetak": recipe("Zapečený květák se sýrem", "hlavni", 3, 50, ["trouba", "plotynka"], "kvetak 700, eidam 100, vejce 110, smetana 200, sul 3, pepr 1", [
    "Troubu předehřej na 180 °C. Květák rozeber na růžičky, vař 4 minuty v osolené vodě a nech dobře okapat.",
    "Vejce rozšlehej se smetanou, pepřem, solí a půlkou strouhaného sýra.",
    "Květák dej do pekáčku, zalij směsí a posyp zbytkem sýra.",
    "Peč 25 až 30 minut, dokud vejce neztuhnou a sýr nezezlátne.",
  ]),
  "losos-brambory": recipe("Losos s bramborem z jednoho plechu", "hlavni", 2, 60, ["trouba"], "losos 250, brambory 500, brokolice 300, citron 40, olej 15, sul 3", [
    "Troubu předehřej na 200 °C. Brambory na tenké plátky promíchej na plechu s olejem a solí a peč 30 minut.",
    "Přidej růžičky brokolice a osoleného lososa a peč dalších 15 minut. Losos je hotový, když se dá vidličkou rozdělit na lupínky.",
    "Pokapej citronem.",
  ]),
  "tofu-zelenina": recipe("Tofu se zeleninou a rýží", "hlavni", 2, 30, ["plotynka"], "tofu 180, ryze 160, paprika 150, mrkev 80, sojova-omacka 25, cesnek 4, olej 15", [
    "Dej vařit rýži podle obalu.",
    "Tofu osuš utěrkou, nakrájej na kostky, opékej na oleji 6 až 8 minut dozlatova a odlož stranou.",
    "Na stejné pánvi 5 minut opékej mrkev na tenká kolečka a papriku na proužky.",
    "Přidej česnek, sójovku a tofu, minutu míchej a podávej s rýží.",
  ]),
  "fazolovy-salat": recipe("Fazolový salát bez vaření", "hlavni", 2, 10, [], "fazole 240, kukurice 140, paprika 150, cibule 50, olej-olivovy 10, citron 20, sul 2", [
    "Fazole a kukuřici slij a propláchni.",
    "Přidej nadrobno nakrájenou papriku a cibuli.",
    "Olej prošlehej s citronovou šťávou a solí a vmíchej do salátu.",
  ]),
  "pohanka-houby": recipe("Pohanka se žampiony", "hlavni", 2, 35, ["plotynka"], "pohanka 160, zampiony 250, cibule 100, zakysana-smetana 100, olej 15, sul 3", [
    "Pohanku propláchni, zalij 320 ml vody a přiveď k varu. Pak ji vař 15 minut na mírném ohni pod pokličkou, dokud vodu nevsákne.",
    "Mezitím na oleji osmahni cibuli, přidej žampiony na plátky a opékej, dokud se voda nevypaří.",
    "Vmíchej pohanku a osol. Stáhni z ohně a vmíchej smetanu.",
  ]),
  "dynova-polevka": recipe("Dýňový krém", "hlavni", 4, 40, ["plotynka", "mixer"], "dyne 800, cibule 100, cesnek 8, kokosove-mleko 200, olej 15, sul 5", [
    "Na oleji osmahni cibuli a česnek, přidej dýni na kostky.",
    "Zalij 700 ml vody a vař 20 minut doměkka.",
    "Rozmixuj, vmíchej kokosové mléko a osol.",
  ]),
  "brambora-mikrovlnka": recipe("Brambora z mikrovlnky", "hlavni", 1, 15, ["mikrovlnka"], "brambory 300, eidam 40, zakysana-smetana 50, jarni-cibulka? 15, sul 1", [
    "Bramboru omyj a několikrát propíchni vidličkou, jinak může prasknout.",
    "Peč v mikrovlnce 10 minut, v půlce otoč. Když ještě není měkká, přidávej po minutě.",
    "Nech ji chvíli přikrytou. Pak ji rozřízni, osol a naplň strouhaným sýrem, smetanou a cibulkou.",
  ]),
  "tvaroh-jahody": recipe("Tvaroh s ovocem", "svacina", 1, 5, [], "tvaroh 200, jahody 100, med? 10", [
    "Tvaroh rozmíchej se lžící vody dohladka.",
    "Přidej nakrájené ovoce a případně med.",
  ]),
  "jablko-arasidy": recipe("Jablko s arašídovým máslem", "svacina", 1, 3, [], "jablko 180, arasidove-maslo 20", [
    "Jablko nakrájej na měsíčky.",
    "Namáčej do arašídového másla.",
  ]),
};
