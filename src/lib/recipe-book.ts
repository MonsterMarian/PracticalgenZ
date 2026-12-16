import type { Equipment, MealType, Recipe } from "@/lib/model";

/** Vlastní levné recepty. Surovina je „id množství v gramech“, otazník znamená nepovinnou. */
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
  "ovesna-kase": recipe("Ovesná kaše s banánem", "snidane", 1, 6, ["mikrovlnka"], "vlocky 60, mleko 250, banan 120, med? 10", [
    "Vločky zalij mlékem ve větší misce, kaše při vaření stoupá.",
    "Dej na 2 minuty do mikrovlnky, zamíchej a přidej ještě minutu.",
    "Navrch nakrájej banán a případně přidej med.",
  ]),
  "vlocky-pres-noc": recipe("Vločky přes noc", "snidane", 1, 5, [], "vlocky 60, jogurt 150, mleko 100, boruvky? 50", [
    "Vločky, jogurt a mléko smíchej ve sklenici nebo krabičce.",
    "Zavři a nech přes noc v lednici.",
    "Ráno přidej ovoce a jez studené.",
  ]),
  "bananove-livance": recipe("Banánové lívanečky", "snidane", 1, 15, ["plotynka"], "banan 120, vejce 110, vlocky 40, olej 5", [
    "Banán rozmačkej vidličkou a smíchej s vejci a vločkami.",
    "Těsto nech 5 minut stát, ať vločky změknou.",
    "Na oleji smaž malé lívance, z každé strany asi 2 minuty.",
  ]),
  "avokadovy-chleb": recipe("Chleba s avokádem a vejcem", "snidane", 1, 12, ["plotynka"], "chleb 100, avokado 100, vejce 55, sul 1, pepr 0.5", [
    "Vejce vař 9 minut od varu a zchlaď ho pod studenou vodou.",
    "Avokádo rozmačkej se solí a pepřem a namaž na chleba.",
    "Navrch dej vejce na plátky.",
  ]),
  smoothie: recipe("Banánové smoothie s borůvkami", "snidane", 1, 5, ["mixer"], "banan 120, mleko 250, boruvky 80, vlocky? 20", [
    "Všechno dej do mixéru.",
    "Mixuj asi minutu dohladka a hned vypij.",
  ]),
  omeleta: recipe("Omeleta se sýrem", "hlavni", 1, 10, ["plotynka"], "vejce 165, eidam 30, olej 5, rajce? 100, sul 1", [
    "Vejce rozšlehej se solí.",
    "Na rozpáleném oleji je nech na mírném ohni skoro ztuhnout.",
    "Posyp strouhaným sýrem, přelož napůl a dopeč ještě minutu.",
  ]),
  "cockova-polevka": recipe("Hustá čočková polévka", "hlavni", 4, 40, ["plotynka"], "cocka 250, cibule 100, mrkev 160, cesnek 8, rajcata-konzerva 400, olej 15, sul 6", [
    "Na oleji osmahni cibuli, přidej mrkev na kostičky a česnek.",
    "Přisyp propláchnutou čočku, rajčata a 1,2 litru vody.",
    "Vař asi 30 minut, dokud čočka nezměkne. Sůl přidej až na konec.",
  ]),
  "testoviny-rajce": recipe("Těstoviny s rajčatovou omáčkou", "hlavni", 2, 20, ["plotynka"], "testoviny 200, rajcata-konzerva 400, cibule 100, cesnek 8, olej 15, eidam? 60, sul 4", [
    "Dej vařit těstoviny podle obalu.",
    "Na oleji osmahni cibuli, ke konci přidej česnek.",
    "Přilij rajčata, osol a nech 10 minut probublávat.",
    "Smíchej s těstovinami a posyp sýrem.",
  ]),
  "testoviny-tunak": recipe("Těstoviny s tuňákem a kukuřicí", "hlavni", 2, 15, ["plotynka"], "testoviny 200, tunak 130, kukurice 140, zakysana-smetana 150, pepr 1, sul 3", [
    "Uvař těstoviny a nech si trochu vody z vaření.",
    "Vmíchej tuňáka, kukuřici a smetanu. Když je omáčka hustá, přilij vodu z vaření.",
    "Osol, opepři a jez hned, nebo druhý den studené.",
  ]),
  chilli: recipe("Chilli s rýží", "hlavni", 4, 40, ["plotynka"], "mlete 300, fazole 240, kukurice? 140, rajcata-konzerva 400, cibule 100, cesnek 8, paprika-mleta 5, ryze 240, olej 10, sul 6", [
    "Na oleji osmahni cibuli, přidej maso a opékej, dokud není celé propečené.",
    "Přidej česnek a papriku, po chvilce rajčata, fazole a kukuřici.",
    "Vař 20 minut na mírném ohni a osol.",
    "Mezitím uvař rýži.",
  ]),
  "cizrnove-kari": recipe("Cizrna na kokosu", "hlavni", 3, 30, ["plotynka"], "cizrna 240, kokosove-mleko 400, rajcata-konzerva 200, cibule 100, cesnek 8, spenat? 100, ryze 200, olej 10, sul 4", [
    "Dej vařit rýži.",
    "Na oleji osmahni cibuli a česnek, přidej rajčata a cizrnu.",
    "Přilij kokosové mléko a vař 15 minut. Jestli máš kari koření, přidej lžičku.",
    "Na poslední minutu vmíchej špenát a osol.",
  ]),
  "smazena-ryze": recipe("Smažená rýže s vejcem", "hlavni", 2, 25, ["plotynka"], "ryze 160, vejce 110, hrasek 100, mrkev 80, sojova-omacka 20, olej 15", [
    "Uvař rýži. Nejlepší je ta ze včerejška z lednice.",
    "Na oleji opeč mrkev na kostičky, přidej hrášek.",
    "Zeleninu odsuň na kraj a vedle udělej míchaná vejce.",
    "Přidej rýži a sójovku a 3 minuty opékej na silném ohni.",
  ]),
  "kure-ryze": recipe("Kuře s rýží a brokolicí", "hlavni", 2, 30, ["plotynka"], "kureci-prsa 300, ryze 160, brokolice 300, sojova-omacka 20, cesnek 4, olej 10", [
    "Dej vařit rýži. Brokolici rozeber na růžičky.",
    "Kuře nakrájej na kousky a opékej na oleji 8 až 10 minut, uvnitř nesmí být růžové.",
    "Přidej brokolici, česnek, sójovku a trochu vody, přiklop a duš 5 minut.",
  ]),
  "brambory-tvaroh": recipe("Pečené brambory s tvarohem", "hlavni", 2, 45, ["trouba"], "brambory 600, tvaroh 250, jarni-cibulka 30, olej 15, sul 4", [
    "Brambory i se slupkou omyj, nakrájej na měsíčky a promíchej s olejem a solí.",
    "Peč 35 minut na 200 °C, v půlce otoč.",
    "Tvaroh rozmíchej s cibulkou a špetkou soli a podávej k bramborám.",
  ]),
  "bramborova-polevka": recipe("Bramboračka", "hlavni", 4, 40, ["plotynka"], "brambory 500, mrkev 160, celer 100, zampiony? 100, cibule 100, cesnek 8, mouka 20, olej 15, sul 6", [
    "Na oleji osmahni cibuli, zapraš moukou a minutu míchej.",
    "Postupně přilij 1,2 litru vody, přidej zeleninu a brambory na kostičky.",
    "Vař 25 minut doměkka. Na konec přidej česnek a sůl, případně majoránku.",
  ]),
  "pita-hummus": recipe("Pita s hummusem", "hlavni", 1, 5, [], "pita 120, hummus 80, okurka 100, rajce 100", [
    "Zeleninu nakrájej na tenké plátky.",
    "Pitu rozřízni, vymaž hummusem a naplň zeleninou.",
  ]),
  "zapeceny-toust": recipe("Toust se šunkou a sýrem", "svacina", 1, 10, ["plotynka"], "toust 50, eidam 40, sunka 30, kecup? 15", [
    "Mezi dva tousty dej sýr a šunku.",
    "Opékej nasucho na pánvi pod pokličkou, 3 minuty z každé strany, až se sýr rozteče.",
  ]),
  "kuskus-balkan": recipe("Kuskus s balkánským sýrem", "hlavni", 2, 12, ["konvice"], "kuskus 140, balkan 80, rajce 150, okurka 150, olej-olivovy 10", [
    "Kuskus zalij v misce stejným objemem vroucí vody z konvice, přiklop a nech 5 minut.",
    "Načechrej ho vidličkou a nech trochu vychladnout.",
    "Přidej nakrájenou zeleninu, sýr a olej.",
  ]),
  "kuskus-cizrna": recipe("Kuskus s cizrnou z konvice", "hlavni", 2, 12, ["konvice"], "kuskus 140, cizrna 240, rajce 150, citron 20, olej-olivovy 10, sul 2", [
    "Kuskus zalij v misce stejným objemem vroucí vody z konvice, přiklop a nech 5 minut.",
    "Cizrnu slij a propláchni.",
    "Všechno smíchej s rajčaty, olejem, solí a citronovou šťávou.",
  ]),
  "nudle-vejce": recipe("Vylepšené instantní nudle", "hlavni", 1, 8, ["plotynka"], "instantni-nudle 60, vejce 55, mrazena-zelenina 120", [
    "Ve vroucí vodě vař 3 minuty mraženou zeleninu.",
    "Přidej nudle a vejce a vař další 4 minuty, dokud bílek neztuhne.",
    "Použij jen půlku sáčku s kořením, soli je v něm hodně.",
  ]),
  shakshuka: recipe("Vejce v rajčatech", "hlavni", 2, 25, ["plotynka"], "vejce 220, rajcata-konzerva 400, paprika 150, cibule 100, cesnek 8, paprika-mleta 3, olej 10, chleb? 120, sul 3", [
    "Na oleji osmahni cibuli a papriku.",
    "Přidej česnek, mletou papriku a rajčata, osol a vař 10 minut.",
    "Udělej v omáčce důlky, rozklepni do nich vejce a pod pokličkou nech 6 minut ztuhnout.",
  ]),
  "zapeceny-kvetak": recipe("Zapečený květák se sýrem", "hlavni", 3, 45, ["trouba"], "kvetak 700, eidam 100, vejce 110, smetana 200, sul 3, pepr 1", [
    "Květák rozeber na růžičky a dej do pekáčku.",
    "Vejce rozšlehej se smetanou, solí a pepřem a květák tím zalij.",
    "Posyp sýrem a peč 35 minut na 190 °C.",
  ]),
  "losos-brambory": recipe("Losos s bramborem z jednoho plechu", "hlavni", 2, 45, ["trouba"], "losos 250, brambory 500, brokolice 300, citron 40, olej 15, sul 3", [
    "Brambory na plátky promíchej s olejem a solí a peč 20 minut na 200 °C.",
    "Přidej brokolici a lososa a peč dalších 15 minut.",
    "Pokapej citronem.",
  ]),
  "tofu-zelenina": recipe("Tofu se zeleninou a rýží", "hlavni", 2, 25, ["plotynka"], "tofu 180, ryze 160, paprika 150, mrkev 80, sojova-omacka 25, cesnek 4, olej 15", [
    "Dej vařit rýži.",
    "Tofu na kostky opeč na oleji dozlatova a odlož stranou.",
    "Na stejné pánvi 5 minut opékej zeleninu, přidej česnek, sójovku a vrať tofu.",
  ]),
  "fazolovy-salat": recipe("Fazolový salát bez vaření", "hlavni", 2, 10, [], "fazole 240, kukurice 140, paprika 150, cibule 50, olej-olivovy 10, citron? 20, sul 2", [
    "Fazole a kukuřici slij a propláchni.",
    "Přidej nakrájenou papriku a cibuli, olej, sůl a citron.",
    "Nejlepší je, když se to půl hodiny odleží.",
  ]),
  "pohanka-houby": recipe("Pohanka se žampiony", "hlavni", 2, 25, ["plotynka"], "pohanka 160, zampiony 250, cibule 100, zakysana-smetana 100, olej 15, sul 3", [
    "Pohanku zalij dvojnásobkem vody, přiveď k varu, vypni a nech 15 minut pod pokličkou.",
    "Na oleji osmahni cibuli a přidej žampiony, opékej, dokud se voda nevypaří.",
    "Smíchej s pohankou, osol a přidej lžíci smetany.",
  ]),
  "dynova-polevka": recipe("Dýňový krém", "hlavni", 4, 40, ["plotynka", "mixer"], "dyne 800, cibule 100, cesnek 8, kokosove-mleko 200, olej 15, sul 5", [
    "Na oleji osmahni cibuli a česnek, přidej dýni na kostky.",
    "Zalij 700 ml vody a vař 20 minut doměkka.",
    "Rozmixuj, vmíchej kokosové mléko a osol.",
  ]),
  "brambora-mikrovlnka": recipe("Brambora z mikrovlnky", "hlavni", 1, 14, ["mikrovlnka"], "brambory 300, eidam 40, zakysana-smetana 50, jarni-cibulka? 15, sul 1", [
    "Bramboru omyj a několikrát propíchni vidličkou, jinak může prasknout.",
    "Peč v mikrovlnce 8 až 10 minut, v půlce otoč.",
    "Rozřízni, naplň sýrem, smetanou a cibulkou.",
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
