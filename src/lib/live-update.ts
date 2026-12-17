import { Capacitor, WebView } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";

/**
 * Živé aktualizace z GitHubu, stejný postup jako v MicroWins, BetterNotes, mpL a SlaveMobil.
 *
 * Web appky jsou soubory v telefonu. Nový balík (`npm run ota:bundle` a push na main) se stáhne na pozadí
 * a nasadí se při dalším startu nebo po návratu z delší pauzy. Nativní část vymění jen nové APK.
 */
const CURRENT_KEY = "practicgenz:ota:current";
const PENDING_KEY = "practicgenz:ota:pending";
const BOOTING_KEY = "practicgenz:ota:booting";
const BAD_KEY = "practicgenz:ota:bad";

/** API má vždy čerstvý stav. Raw drží soubor pět minut v mezipaměti, zato nemá limit dotazů. */
const MANIFEST_URL = "https://api.github.com/repos/MonsterMarian/PracticalgenZ/contents/ota/latest.json?ref=main";
const MANIFEST_FALLBACK = "https://raw.githubusercontent.com/MonsterMarian/PracticalgenZ/main/ota/latest.json";

const CHECK_EVERY_MS = 5 * 60_000;
/** Kratší odchod je focení výrobku nebo výběr souboru, po něm uživatel pokračuje v rozdělané věci. */
const AWAY_MS = 60_000;

interface BundleFile { path: string; content: string; encoding?: "base64" }
interface Manifest { version: string; bundle: string }

/** Verze webu, který právě běží. Zapeče ji do něj scripts/release.mjs. */
export const APP_VERSION = process.env.NEXT_PUBLIC_BUNDLE_VERSION;

/** Verze jsou časy UTC `RRRR.MM.DD.HH.MM` s nulami (scripts/release.mjs), takže stačí porovnat text. */
export function isOlderBundle(version: string, than: string | null | undefined): boolean {
  return !!than && version < than;
}

/**
 * Běží v <head> dřív než appka: rozbitý balík by ji nespustil a telefon by zůstal na bílé obrazovce.
 * Když appka do deseti vteřin na očích nenaběhne, vrátí se verze z APK a rozbitý balík se už nestáhne.
 * Počítají se jen vteřiny na očích, protože na pozadí Android stránku uspí i s časovači.
 */
export const RESCUE_SCRIPT = `try{(function(){
var bad=localStorage.getItem("${BOOTING_KEY}"),left=10;
if(!bad)return;
var timer=setInterval(function(){
if(window.__otaBooted)return clearInterval(timer);
if(document.hidden||--left>0)return;
clearInterval(timer);
var web=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.WebView;
if(!web)return;
localStorage.setItem("${BAD_KEY}",bad);
localStorage.removeItem("${BOOTING_KEY}");
localStorage.removeItem("${CURRENT_KEY}");
localStorage.removeItem("${PENDING_KEY}");
web.setServerAssetPath({path:"public"});
web.persistServerBasePath();
setTimeout(function(){location.reload()},400);
},1000);
})()}catch(e){}`;

/** Appka se vykreslila, takže nasazený balík umí nastartovat a RESCUE_SCRIPT nemá co zachraňovat. */
function markBootSucceeded(): void {
  localStorage.removeItem(BOOTING_KEY);
  (window as unknown as { __otaBooted?: boolean }).__otaBooted = true;
}

/** Nativní volání, které se nevrátí, by nasazení potichu zaseklo. */
function withTimeout<T>(work: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} se neozvalo do 6 s`)), 6000)),
  ]);
}

/** Cesta k balíku, jak ji chce nativní most. Spadne, když v něm chybí index.html. */
async function bundleDir(version: string): Promise<string> {
  const path = `bundles/${version}`;
  await withTimeout(Filesystem.stat({ path: `${path}/index.html`, directory: Directory.Data }), "Filesystem.stat");
  const { uri } = await withTimeout(Filesystem.getUri({ path, directory: Directory.Data }), "Filesystem.getUri");
  return uri.replace(/^file:\/\//, "");
}

/** Každý balík má megabajty. Volá se, až když appka prokazatelně běží z `keep`. */
async function removeOldBundles(keep: string): Promise<void> {
  const { files } = await Filesystem.readdir({ path: "bundles", directory: Directory.Data });
  for (const { name } of files) {
    if (name === keep || name === localStorage.getItem(PENDING_KEY)) continue;
    await Filesystem.rmdir({ path: `bundles/${name}`, directory: Directory.Data, recursive: true });
  }
}

/** Nasadí stažený balík. Vrací `true`, když se stránka právě překresluje. */
async function applyPendingUpdate(): Promise<boolean> {
  // I bez čekajícího balíku se ověří nasazený: nativní uložení cesty se nemusí povést
  // a appka by se po restartu tiše vrátila k verzi z APK.
  const target = localStorage.getItem(PENDING_KEY) ?? localStorage.getItem(CURRENT_KEY);
  if (!target) return false;

  // Nové APK nese novější web než dřív stažený balík, ten by appku vrátil o verzi zpátky.
  if (isOlderBundle(target, APP_VERSION)) {
    localStorage.removeItem(CURRENT_KEY);
    localStorage.removeItem(PENDING_KEY);
    return false;
  }

  const dir = await bundleDir(target);
  const active = await withTimeout(WebView.getServerBasePath(), "WebView.getServerBasePath");
  localStorage.setItem(CURRENT_KEY, target);
  localStorage.removeItem(PENDING_KEY);
  if (active.path === dir) {
    await removeOldBundles(target).catch((e) => console.error("Úklid starých balíků selhal:", e));
    return false;
  }

  localStorage.setItem(BOOTING_KEY, target);
  // Nečeká se na odpověď: Capacitor stránku překreslí dřív, než ji stihne doručit.
  void WebView.setServerBasePath({ path: dir });
  void WebView.persistServerBasePath();
  setTimeout(() => window.location.reload(), 400);
  return true;
}

async function fetchManifest(url: string): Promise<Manifest> {
  // Žádné vlastní hlavičky: vynutily by si dotaz OPTIONS, který raw odmítá (403) a API nepovolí.
  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Manifest: HTTP ${res.status}`);
  const body = await res.json();
  // API posílá soubor zabalený v base64.
  return body.encoding === "base64" ? JSON.parse(atob(body.content.replace(/\s/g, ""))) : body;
}

/** Stáhne novější balík, pokud na GitHubu je. */
async function checkForUpdate(): Promise<void> {
  const manifest = await fetchManifest(MANIFEST_URL).catch(() => fetchManifest(MANIFEST_FALLBACK));
  const { version, bundle } = manifest;
  if (!version || !bundle) throw new Error("Manifest nemá version nebo bundle.");

  const known = [APP_VERSION, localStorage.getItem(PENDING_KEY), localStorage.getItem(BAD_KEY)];
  if (known.includes(version) || isOlderBundle(version, APP_VERSION)) return;

  const res = await fetch(bundle, { cache: "no-store" });
  if (!res.ok) throw new Error(`Balík: HTTP ${res.status}`);
  const files: BundleFile[] = await res.json();
  if (!files.some((file) => file.path === "index.html")) throw new Error("Balík neobsahuje index.html.");

  // Nedostahovaný balík stejné verze se jen přepíše. Platí až zápisem PENDING_KEY na konci.
  for (const file of files) {
    await Filesystem.writeFile({
      path: `bundles/${version}/${file.path}`,
      data: file.content,
      directory: Directory.Data,
      // Bez `encoding` bere Capacitor obsah jako base64, přesně to potřebují písma.
      ...(file.encoding === "base64" ? {} : { encoding: Encoding.UTF8 }),
      recursive: true,
    });
  }
  localStorage.setItem(PENDING_KEY, version);
}

/** Aktualizuje se sama, bez tlačítka. `isBusy` odloží nasazení, když má uživatel něco rozdělané. Vrací úklid. */
export function startAutoUpdate(isBusy: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  markBootSucceeded();

  let lastCheck = 0;
  let hiddenAt = document.hidden ? Date.now() : 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const check = () => {
    lastCheck = Date.now();
    checkForUpdate().catch((e) => console.error("Aktualizace se nestáhla:", e));
  };
  const apply = () => applyPendingUpdate().catch((e) => {
    console.error("Aktualizace se nenasadila:", e);
    return false;
  });
  const applyWhenAway = async () => {
    const away = hiddenAt > 0 && Date.now() - hiddenAt >= AWAY_MS;
    return away && localStorage.getItem(PENDING_KEY) !== null && !isBusy() && apply();
  };

  const onVisibility = async () => {
    clearTimeout(timer);
    if (document.hidden) {
      hiddenAt = Date.now();
      timer = setTimeout(() => void applyWhenAway(), AWAY_MS);
      return;
    }
    // Uspané appce časovač na pozadí nedoběhl, proto se nasazuje i při návratu.
    if (await applyWhenAway()) return;
    hiddenAt = 0;
    if (Date.now() - lastCheck > CHECK_EVERY_MS) check();
  };

  void apply().then((reloading) => {
    if (!reloading) check();
  });
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
