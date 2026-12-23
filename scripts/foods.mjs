/**
 * Sestaví src/lib/foods.json: české obecné potraviny s živinami z USDA SR Legacy (volné dílo).
 * Spuštění: node scripts/foods.mjs <složka s rozbaleným CSV z USDA>
 * Adresa zdroje: zdroje/seznam.tsv, řádek usda-sr-legacy-csv.
 *
 * Řádek: id | USDA | název | synonyma | oddělení | místo | NOVA | g/kus | trvanlivost | po otevření | příznaky | alergeny | skupina
 * Obrázek kreslí scripts/food-art.mjs pod stejným id.
 * Místo: L lednice, M mrazák, S spíž. Trvanlivost ve dnech.
 * Příznaky: v ovoce/zelenina/luštěniny, d nápoj, f tuk/ořech/semínko, c sýr, m maso a ryby, r červené maso,
 *           p zpracované maso, a alkohol, e energetický nápoj, h med (kvůli veganům), b základní zásoba, w celozrnné
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const TABLE = `
chleb|172684|Chléb konzumní|chleba žitný kmínový šumava|Pečivo|S|3||5|4||gluten|pecivo
chleb-celozrnny|172688|Chléb celozrnný|chleba celozrnný toustový|Pečivo|S|3||6|4|w|gluten|pecivo
rohlik|175031|Rohlík|rohlíky houska houstička žemle kaiserka|Pečivo|S|3|43|2|2||gluten|pecivo
bageta|172675|Bageta|francouzská bageta veka|Pečivo|S|3||2|2||gluten|pecivo
toust|174924|Toustový chléb|toast tousty světlý|Pečivo|S|4|25|8|5||gluten|pecivo
pita|172816|Pita chléb|pita arabský chléb tortilla|Pečivo|S|3|60|7|3||gluten|pecivo
croissant|174987|Croissant|kroasan loupák|Pečivo|S|4|57|4|2||gluten,milk,egg|
mleko|172205|Mléko polotučné|mléko mliko trvanlivé čerstvé|Mléčné|L|1||10|4|d|milk|mleko
mleko-plnotucne|172217|Mléko plnotučné|selské mléko|Mléčné|L|1||10|4|d|milk|mleko
jogurt|171284|Jogurt bílý|jogurt selský bílý|Mléčné|L|1|150|21|3||milk|jogurt
jogurt-recky|171304|Jogurt řecký|řecký jogurt skyr|Mléčné|L|1|140|21|3||milk|jogurt
jogurt-ovocny|171286|Jogurt ovocný|jahodový jogurt jogobella|Mléčné|L|4|150|21|2||milk|
kefir|170904|Kefír|kefír podmáslí acidofilní|Mléčné|L|1||14|3|d|milk|
cottage|172179|Cottage|cottage sýr|Mléčné|L|3|180|21|3||milk|
tvaroh|173417|Tvaroh měkký|tvaroh odtučněný|Mléčné|L|1|250|21|3||milk|
eidam|173419|Eidam|sýr eidam cihla plátkový|Mléčné|L|3||30|7|c|milk|tvrdy-syr
gouda|171241|Gouda|sýr gouda|Mléčné|L|3||30|7|c|milk|tvrdy-syr
ementaler|171251|Ementál|sýr ementál švýcarský|Mléčné|L|3||30|7|c|milk|tvrdy-syr
mozzarella|170845|Mozzarella|mozarela|Mléčné|L|3|125|21|2|c|milk|
parmazan|170848|Parmazán|parmezán grana padano|Mléčné|L|3||60|30|c|milk|
balkan|173420|Balkánský sýr|feta balkán|Mléčné|L|3||40|5|c|milk|
hermelin|172178|Hermelín|camembert brie|Mléčné|L|3|120|25|4|c|milk|
cerstvy-syr|173418|Čerstvý sýr|lučina žervé pomazánkové philadelphia|Mléčné|L|4||30|7|c|milk|
maslo|173430|Máslo|máslo|Mléčné|L|2||40|30|f|milk|
smetana|170857|Smetana na vaření|smetana 12|Mléčné|L|1||20|3||milk|smetana
smetana-slehani|170859|Smetana ke šlehání|šlehačka smetana 31 33|Mléčné|L|1||14|3||milk|smetana
zakysana-smetana|171257|Zakysaná smetana|kysaná smetana|Mléčné|L|1||21|4||milk|smetana
vejce|171287|Vejce|vajíčka vajec slepičí|Mléčné|L|1|55|25|25||egg|
kureci-prsa|171077|Kuřecí prsa|kuře kuřecí prsní řízky|Maso a uzeniny|L|1||3|1|m||kureci
kureci-stehna|173627|Kuřecí stehna|kuře stehenní řízky horní|Maso a uzeniny|L|1||3|1|m||kureci
kruti-prsa|171098|Krůtí prsa|krůta krůtí|Maso a uzeniny|L|1||3|1|m||kureci
kure-mlete|171116|Kuřecí mleté|mleté kuřecí krůtí|Maso a uzeniny|L|1||2|1|m||
veprova-plec|167845|Vepřová plec|vepřové maso kýta|Maso a uzeniny|L|1||3|1|m,r||
veprova-pecene|167818|Vepřová pečeně|vepřové kotleta krkovice|Maso a uzeniny|L|1||3|1|m,r||
veprova-panenka|168249|Vepřová panenka|vepřová svíčková|Maso a uzeniny|L|1||3|1|m,r||
hovezi|171206|Hovězí na guláš|hovězí kližka plec|Maso a uzeniny|L|1||3|1|m,r||
mlete|168372|Mleté maso|mleté vepřové míchané|Maso a uzeniny|L|1||2|1|m,r||mlete
mlete-hovezi|174036|Mleté hovězí|hovězí mleté|Maso a uzeniny|L|1||2|1|m,r||mlete
jatra|171060|Kuřecí játra|játra drůbeží|Maso a uzeniny|L|1||2|1|m||
sunka|173864|Šunka|šunka vepřová kuřecí dušená|Maso a uzeniny|L|4||14|3|m,p||sunka
slanina|168277|Slanina|anglická slanina|Maso a uzeniny|L|4||30|7|m,p||sunka
salam|172938|Salám trvanlivý|salám vysočina poličan herkules|Maso a uzeniny|L|4||30|7|m,p||
parky|172964|Párky|párky vídeňské klobása špekáček|Maso a uzeniny|L|4|50|14|3|m,p||
losos|175167|Losos|filet z lososa|Maso a uzeniny|L|1||2|1|m|fish|
treska|171955|Treska|rybí filé treska aljašská|Mražené|M|1||180|1|m|fish|
tunak|173708|Tuňák v konzervě|tuňák ve vlastní šťávě oleji|Trvanlivé|S|3|130|900|2|m|fish|
jablko|171688|Jablko|jablka|Ovoce a zelenina|L|1|180|21|2|v||
banan|173944|Banán|banány|Ovoce a zelenina|S|1|120|6|1|v||
pomeranc|169097|Pomeranč|pomeranče|Ovoce a zelenina|S|1|150|14|2|v||
mandarinka|169105|Mandarinka|mandarinky klementinky|Ovoce a zelenina|S|1|80|10|2|v||
citron|167746|Citron|citrony citronová|Ovoce a zelenina|L|1|80|21|5|v||
hruska|169118|Hruška|hrušky|Ovoce a zelenina|L|1|170|7|2|v||
broskev|169928|Broskev|broskve nektarinka|Ovoce a zelenina|L|1|150|5|2|v||
svestky|169949|Švestky|švestka slíva|Ovoce a zelenina|L|1|35|7|3|v||
jahody|167762|Jahody|jahoda|Ovoce a zelenina|L|1|15|3|2|v||bobule
boruvky|171711|Borůvky|borůvka kanadské|Ovoce a zelenina|L|1||7|4|v||bobule
maliny|167755|Maliny|malina|Ovoce a zelenina|L|1||3|2|v||bobule
hrozny|174683|Hroznové víno|hrozny|Ovoce a zelenina|L|1||7|4|v||
kiwi|168153|Kiwi|kivi|Ovoce a zelenina|L|1|75|14|2|v||
ananas|169124|Ananas|ananas|Ovoce a zelenina|S|1||6|3|v||
meloun|167765|Meloun vodní|meloun|Ovoce a zelenina|S|1||10|3|v||
avokado|171705|Avokádo|avokádo hass|Ovoce a zelenina|S|1|150|5|1|v||
brambory|170026|Brambory|brambora bramborová kaše|Ovoce a zelenina|S|1|120|30|30|||
batat|168482|Batát|batáty sladké brambory|Ovoce a zelenina|S|1|200|20|5|v||
mrkev|170393|Mrkev|mrkve karotka|Ovoce a zelenina|L|1|80|21|7|v||
cibule|170000|Cibule|cibule žlutá červená|Ovoce a zelenina|S|1|100|40|7|v||
cesnek|169230|Česnek|stroužek česneku|Ovoce a zelenina|S|1|4|60|20|v||
jarni-cibulka|170005|Jarní cibulka|cibulka|Ovoce a zelenina|L|1|15|7|5|v||
porek|169246|Pórek|pór|Ovoce a zelenina|L|1|150|10|5|v||
rajce|170457|Rajče|rajčata rajčete cherry|Ovoce a zelenina|L|1|100|7|2|v||
okurka|168409|Okurka salátová|okurka hadovka|Ovoce a zelenina|L|1|350|7|3|v||
paprika|170108|Paprika|paprika červená kapie|Ovoce a zelenina|L|1|150|8|4|v||
salat|169249|Salát|hlávkový ledový rukola|Ovoce a zelenina|L|1||5|2|v||
spenat|168462|Špenát|baby špenát|Ovoce a zelenina|L|1||4|2|v||
brokolice|170379|Brokolice|brokolice|Ovoce a zelenina|L|1|400|6|3|v||
kvetak|169986|Květák|karfiol|Ovoce a zelenina|L|1|700|7|4|v||
zeli|169975|Zelí|zelí bílé|Ovoce a zelenina|L|1||30|7|v||
kysane-zeli|169279|Kysané zelí|zelí sterilované|Ovoce a zelenina|L|3||60|10|v||
kedlubna|168424|Kedlubna|kedluben|Ovoce a zelenina|L|1|200|14|4|v||
cuketa|169291|Cuketa|cukety|Ovoce a zelenina|L|1|250|10|4|v||
lilek|169228|Lilek|baklažán|Ovoce a zelenina|L|1|300|8|3|v||
dyne|170489|Dýně|hokkaido máslová|Ovoce a zelenina|S|1||40|5|v||
zampiony|169251|Žampiony|houby žampion|Ovoce a zelenina|L|1|18|5|3|v||
redkvicky|169276|Ředkvičky|ředkev|Ovoce a zelenina|L|1|10|6|3|v||
repa|169145|Červená řepa|řepa|Ovoce a zelenina|L|1|130|21|5|v||
celer|170400|Celer|celer bulva|Ovoce a zelenina|L|1||21|7|v|celery|
fazolky|169961|Fazolky zelené|fazolové lusky|Ovoce a zelenina|L|1||5|3|v||
mrazena-zelenina|170471|Mražená zelenina|zeleninová směs|Mražené|M|1||300|180|v||
hrasek|170016|Hrášek mražený|hrášek|Mražené|M|1||300|180|v||
hranolky|169267|Hranolky mražené|hranolky|Mražené|M|4||300|90|||
pizza|170317|Pizza mražená|pizza|Mražené|M|4|330|180|2||gluten,milk|
zmrzlina|167575|Zmrzlina|vanilková nanuk|Mražené|M|4||300|60||milk|
ryze|169756|Rýže|rýže dlouhozrnná jasmínová bílá|Trvanlivé|S|1||500|300|||ryze
ryze-natural|169703|Rýže natural|hnědá rýže|Trvanlivé|S|1||300|180|w||ryze
testoviny|168927|Těstoviny|špagety penne kolínka vřetena|Trvanlivé|S|1||700|300||gluten|testoviny
testoviny-celozrnne|169738|Těstoviny celozrnné|celozrnné špagety penne|Trvanlivé|S|1||500|300|w|gluten|testoviny
kuskus|169699|Kuskus|couscous|Trvanlivé|S|1||500|200||gluten|
bulgur|170688|Bulgur|bulgur|Trvanlivé|S|1||500|200|w|gluten|
pohanka|170685|Pohanka|pohanka lámaná|Trvanlivé|S|1||400|200|w||
vlocky|173904|Ovesné vločky|vločky ovesné kaše|Trvanlivé|S|1||300|120|w|gluten|
musli|171646|Müsli a granola|musli granola|Trvanlivé|S|4||250|60||gluten,nuts|
mouka|169761|Mouka hladká|mouka pšeničná polohrubá|Trvanlivé|S|1||300|180|b|gluten|
strouhanka|174928|Strouhanka|strouhanka|Trvanlivé|S|3||180|90||gluten|
cocka|172420|Čočka|čočka hnědá červená|Trvanlivé|S|1||600|300|v||
fazole|174285|Fazole v konzervě|fazole červené bílé|Trvanlivé|S|3|240|900|3|v||
cizrna|173801|Cizrna v konzervě|cizrna|Trvanlivé|S|3|240|900|3|v||
hummus|174289|Hummus|humus cizrnová pomazánka|Mléčné|L|4||30|4|v|sesame|
tofu|172475|Tofu|tofu bílé uzené|Mléčné|L|3|180|40|3||soy|
kukurice|169214|Kukuřice v konzervě|kukuřice sladká|Trvanlivé|S|3|285|900|3|v||
rajcata-konzerva|170501|Rajčata drcená|rajčata v konzervě passata krájená loupaná|Trvanlivé|S|3|400|700|4|v||
protlak|170459|Rajčatový protlak|protlak|Trvanlivé|S|3||700|10|v||
okurky-nakladane|168558|Nakládané okurky|kyselé okurky|Trvanlivé|S|3||700|30|v||
olivy|169096|Olivy|zelené olivy|Trvanlivé|S|3||700|14|v||
olej|172336|Olej řepkový|olej slunečnicový|Trvanlivé|S|2||400|180|f,b||olej
olej-olivovy|171413|Olej olivový|extra panenský|Trvanlivé|S|2||500|180|f,v||olej
cukr|169655|Cukr|cukr krystal krupice|Trvanlivé|S|2||900|900|b||
med|169640|Med|med květový|Trvanlivé|S|2||700|700|h||
dzem|169641|Džem|marmeláda džem jahodový|Trvanlivé|S|4||500|30|||
sul|173468|Sůl|sůl soli jedlá|Trvanlivé|S|2||900|900|b||
pepr|170931|Pepř|pepř černý|Trvanlivé|S|1||700|700|b||
paprika-mleta|171329|Mletá paprika|paprika sladká koření|Trvanlivé|S|1||700|300|b||
kecup|168556|Kečup|kečup|Trvanlivé|S|4||300|40|||
horcice|172234|Hořčice|hořčice plnotučná|Trvanlivé|L|3||200|60||mustard|
majoneza|171009|Majonéza|majonéza tatarka|Trvanlivé|L|4||90|20|f|egg,mustard|
sojova-omacka|174277|Sójová omáčka|sojovka|Trvanlivé|S|3||700|180||soy,gluten|
kokosove-mleko|170173|Kokosové mléko|kokosové mléko konzerva|Trvanlivé|S|3|400|500|3|||
arasidove-maslo|172470|Arašídové máslo|burákové máslo|Trvanlivé|S|3||250|90|f|peanuts|
arasidy|173806|Arašídy|buráky|Trvanlivé|S|3||200|60|f|peanuts|
mandle|170567|Mandle|mandle|Trvanlivé|S|1||250|90|f|nuts|
vlasske-orechy|170187|Vlašské ořechy|ořechy|Trvanlivé|S|1||200|90|f|nuts|
slunecnice|170562|Slunečnicová semínka|semínka slunečnice|Trvanlivé|S|1||250|120|f||
chia|170554|Chia semínka|chia|Trvanlivé|S|1||400|200|f||
rozinky|168165|Rozinky|hrozinky sušené ovoce|Trvanlivé|S|1||300|120|||
kakao|169593|Kakao|kakao holandské|Trvanlivé|S|1||500|300|||
cokolada|167587|Mléčná čokoláda|čokoláda milka orion|Trvanlivé|S|4|100|200|60||milk,soy|cokolada
cokolada-horka|170273|Hořká čokoláda|čokoláda 70|Trvanlivé|S|3|100|300|90||soy|cokolada
susenky|174950|Sušenky|sušenky máslové bebe|Trvanlivé|S|4||150|14||gluten,milk|
chipsy|169677|Brambůrky|chipsy čipsy bohemia|Trvanlivé|S|4||120|4|||
popcorn|170246|Popcorn|kukuřice na popcorn|Trvanlivé|S|1||300|14|w||
instantni-nudle|171177|Instantní nudle|čínská polévka vifon ramen|Trvanlivé|S|4|60|200|1||gluten|
majoranka|170928|Majoránka|majoránka sušená drhnutá|Trvanlivé|S|1||700|300|b||
kmin-rimsky|170923|Římský kmín|římský kmín mletý|Trvanlivé|S|1||700|300|b||
chilli|170932|Chilli mleté|chilli koření pálivé kajenský pepř|Trvanlivé|S|1||700|300|b||
kari|170924|Kari koření|kari směs curry|Trvanlivé|S|1||700|300|b||
voda|173647|Voda|voda kohoutková pramenitá|Nápoje|S|1||365|5|d||
cola|174852|Cola|kola kofola coca pepsi limonáda|Nápoje|S|4||180|4|d||
energy|173210|Energetický nápoj|energy drink red bull monster semtex|Nápoje|S|4|250|365|1|d,e||
dzus|169098|Pomerančový džus|džus juice|Nápoje|S|1||180|4|d,v||
kava|171890|Káva černá|káva kafe espresso překapávaná|Nápoje|S|1||365|90|d||
caj|173227|Čaj černý|čaj|Nápoje|S|1||700|300|d||
pivo|168746|Pivo|pivo desítka dvanáctka ležák|Nápoje|S|3|500|180|1|d,a|gluten|
vino|173190|Víno|víno červené bílé|Nápoje|S|3|750|900|4|d,a||
sojove-mleko|175215|Sójový nápoj|sójové mléko rostlinné|Nápoje|S|4||200|4|d|soy|
`;

const NUTRIENTS = {
  1008: "kcal", 1003: "protein", 1005: "carbs", 1004: "fat", 1079: "fiber", 1051: "water", 1093: "sodium",
  2000: "sugar", 1258: "satfat", 1162: "vitC", 1114: "vitD", 1178: "b12", 1190: "folate", 1186: "folicAcid",
  1089: "iron", 1087: "calcium", 1090: "magnesium", 1092: "potassium", 1095: "zinc", 1018: "alcohol",
  1106: "vitA", 1105: "retinol", 1107: "betaCarotene", 1108: "alphaCarotene", 1120: "cryptoxanthin",
};

const dir = process.argv[2];
if (!dir) throw new Error("Chybí složka s CSV z USDA.");

const rows = TABLE.trim().split("\n").map((line) => {
  const cells = line.split("|");
  if (cells.length !== 13) throw new Error(`Řádek má ${cells.length} sloupců místo 13: ${line}`);
  return cells;
});
const wanted = new Set(rows.map((r) => r[1]));

const names = new Map();
for (const line of readFileSync(path.join(dir, "food.csv"), "utf8").split("\n")) {
  const m = /^"(\d+)","[^"]*","(.*?)","/.exec(line);
  if (m && wanted.has(m[1])) names.set(m[1], m[2]);
}
const values = new Map();
for (const line of readFileSync(path.join(dir, "food_nutrient.csv"), "utf8").split("\n")) {
  const [, food, nutrient, amount] = line.split(",").map((c) => c.replaceAll('"', ""));
  if (!wanted.has(food) || !NUTRIENTS[nutrient]) continue;
  values.set(food, { ...values.get(food), [NUTRIENTS[nutrient]]: Number(amount) });
}

const round = (x) => Number(x.toPrecision(4));
const foods = rows.map(([id, fdc, name, syn, dept, place, nova, unitG, shelf, open, flags, allergens, group]) => {
  const v = values.get(fdc);
  if (!v || !names.has(fdc)) throw new Error(`USDA ${fdc} (${id}) v datech není.`);
  if (process.argv.includes("--check")) console.log(`${id.padEnd(20)} ${names.get(fdc)}`);
  const { sodium = 0, folicAcid = 0, alcohol = 0, retinol, betaCarotene = 0, alphaCarotene = 0, cryptoxanthin = 0, ...n } = v;
  n.salt = (sodium * 2.5) / 1000;
  // Kyselinu listovou přidávají jen v USA, český folát je jen ten z jídla.
  if (n.folate !== undefined) n.folate = Math.max(0, n.folate - 1.7 * folicAcid);
  // USDA (RAE) bere karotenoidy dvakrát přísněji než EFSA (RE), ze které jsou doporučené dávky.
  if (retinol !== undefined) n.vitA = retinol + betaCarotene / 6 + (alphaCarotene + cryptoxanthin) / 12;
  const list = (s) => (s ? s.split(",") : undefined);
  return {
    id, name, syn, dept, place: { L: "lednice", M: "mrazak", S: "spiz" }[place], nova: Number(nova),
    unitG: unitG ? Number(unitG) : undefined, shelf: Number(shelf), open: Number(open),
    flags: list(flags), allergens: list(allergens), group: group || undefined, fdc: Number(fdc),
    alcohol: alcohol ? round(alcohol) : undefined,
    n: Object.fromEntries(Object.entries(n).map(([k, x]) => [k, round(x)])),
  };
});
if (new Set(foods.map((f) => f.id)).size !== foods.length) throw new Error("Dvě potraviny mají stejné id.");

writeFileSync("src/lib/foods.json", `[\n${foods.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`);
console.log(`${foods.length} potravin`);
const all = Object.values(NUTRIENTS).filter((k) => !["sodium", "folicAcid", "alcohol", "retinol", "betaCarotene", "alphaCarotene", "cryptoxanthin"].includes(k));
for (const f of foods) {
  const missing = all.filter((k) => f.n[k] === undefined);
  if (missing.length) console.log(`  bez hodnoty: ${f.id}: ${missing.join(", ")}`);
}
