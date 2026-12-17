import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const APK = "2026.12.17.10.00";
const NEW = "2026.12.17.12.00";
const BUNDLE = [
  { path: "index.html", content: "<html>" },
  { path: "pismo.woff2", content: "AAEC", encoding: "base64" },
];

/** Telefon v paměti: soubory appky, odkud se servíruje web a co je na GitHubu. */
const phone = vi.hoisted(() => ({ files: new Map<string, string | undefined>(), path: "public", saved: "" }));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  WebView: {
    getServerBasePath: async () => ({ path: phone.path }),
    setServerBasePath: async ({ path }: { path: string }) => void (phone.path = path),
    setServerAssetPath: async ({ path }: { path: string }) => void (phone.path = path),
    persistServerBasePath: async () => void (phone.saved = phone.path),
  },
}));
vi.mock("@capacitor/filesystem", () => ({
  Directory: { Data: "DATA" },
  Encoding: { UTF8: "utf8" },
  Filesystem: {
    stat: async ({ path }: { path: string }) => {
      if (!phone.files.has(path)) throw new Error("chybí");
    },
    getUri: async ({ path }: { path: string }) => ({ uri: `file:///data/${path}` }),
    readdir: async () => ({ files: [...new Set([...phone.files.keys()].map((p) => p.split("/")[1]))].map((name) => ({ name })) }),
    rmdir: async ({ path }: { path: string }) => {
      for (const file of phone.files.keys()) if (file.startsWith(`${path}/`)) phone.files.delete(file);
    },
    writeFile: async ({ path, encoding }: { path: string; encoding?: string }) => void phone.files.set(path, encoding),
  },
}));

let storage: Map<string, string>;
let listener: () => void;
let reload: ReturnType<typeof vi.fn>;
let fetched: string[];
let onGitHub: string;
let apiWorks: boolean;

/** Nové načtení stránky webem verze `web`. Vrací modul i `window`, ve kterém běží. */
async function load(web: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BUNDLE_VERSION", web);
  vi.stubGlobal("window", { location: { reload }, Capacitor: { Plugins: { WebView: (await import("@capacitor/core")).WebView } } });
  return import("./live-update");
}
async function start(web: string, isBusy = () => false) {
  (await load(web)).startAutoUpdate(isBusy);
  await vi.advanceTimersByTimeAsync(500);
}
async function leaveFor(ms: number) {
  (document as { hidden: boolean }).hidden = true;
  listener();
  // Android uspí i časovače, proto se čas jen posune.
  vi.setSystemTime(Date.now() + ms);
  (document as { hidden: boolean }).hidden = false;
  listener();
  await vi.advanceTimersByTimeAsync(500);
}

beforeEach(() => {
  vi.useFakeTimers();
  storage = new Map();
  phone.files.clear();
  phone.path = "public";
  fetched = [];
  onGitHub = NEW;
  apiWorks = true;
  reload = vi.fn();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  });
  vi.stubGlobal("location", { reload });
  vi.stubGlobal("document", { hidden: false, addEventListener: (_: string, fn: () => void) => void (listener = fn), removeEventListener: vi.fn() });
  vi.stubGlobal("fetch", async (url: string) => {
    fetched.push(url);
    const manifest = JSON.stringify({ version: onGitHub, bundle: `https://raw.example/bundle-${onGitHub}.json` });
    if (url.startsWith("https://api.github.com/")) return new Response(JSON.stringify({ encoding: "base64", content: btoa(manifest) }), { status: apiWorks ? 200 : 403 });
    return new Response(url.includes("latest.json") ? manifest : JSON.stringify(BUNDLE));
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("aktualizace z GitHubu", () => {
  it("stáhne nový balík a při dalším startu z něj appku spustí", async () => {
    await start(APK);
    expect(phone.files).toEqual(new Map([[`bundles/${NEW}/index.html`, "utf8"], [`bundles/${NEW}/pismo.woff2`, undefined]]));
    expect(phone.path).toBe("public");

    await start(APK);
    expect(phone.path).toBe(`/data/bundles/${NEW}`);
    expect(phone.saved).toBe(phone.path);
    expect(reload).toHaveBeenCalledOnce();

    phone.files.set("bundles/2026.12.16.10.00/index.html", "utf8");
    fetched = [];
    await start(NEW);
    expect(reload).toHaveBeenCalledOnce();
    expect([...phone.files.keys()].every((path) => path.startsWith(`bundles/${NEW}/`))).toBe(true);
    expect(fetched).toHaveLength(1);
  });

  it("nasadí se po návratu z delší pauzy, ale nevezme rozdělanou práci", async () => {
    let busy = true;
    await start(APK, () => busy);
    await leaveFor(5 * 60_000);
    expect(phone.path).toBe("public");
    busy = false;
    await leaveFor(20_000);
    expect(phone.path).toBe("public");
    await leaveFor(2 * 60_000);
    expect(phone.path).toBe(`/data/bundles/${NEW}`);
  });

  it("když GitHub API odmítne dotaz, zeptá se raw", async () => {
    apiWorks = false;
    await start(APK);
    expect(phone.files.size).toBe(2);
  });

  it("nikdy se nevrací ke starší verzi", async () => {
    onGitHub = "2026.12.17.09.00";
    await start(APK);
    expect(phone.files.size).toBe(0);

    // Nové APK přes appku, která běžela ze staženého balíku.
    phone.files.set(`bundles/${onGitHub}/index.html`, "utf8");
    storage.set("practicgenz:ota:current", onGitHub);
    await start(APK);
    expect(phone.path).toBe("public");
  });
});

describe("balík, který appku nespustí", () => {
  async function boot() {
    phone.path = `/data/bundles/${NEW}`;
    storage.set("practicgenz:ota:booting", NEW).set("practicgenz:ota:current", NEW);
    const { RESCUE_SCRIPT } = await load(NEW);
    new Function(RESCUE_SCRIPT)();
  }

  it("po deseti vteřinách se vrátí verze z APK a balík se znovu nestáhne", async () => {
    await boot();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(phone.path).toBe("public");
    expect(phone.saved).toBe("public");
    expect(reload).toHaveBeenCalledOnce();

    await start(APK);
    expect(phone.files.size).toBe(0);
    onGitHub = "2026.12.17.13.00";
    await start(APK);
    expect(phone.files.size).toBe(2);
  });

  it("čas na pozadí se nepočítá a rozběhnutou appku nechá být", async () => {
    await boot();
    (document as { hidden: boolean }).hidden = true;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(phone.path).toBe(`/data/bundles/${NEW}`);
    (document as { hidden: boolean }).hidden = false;
    (await import("./live-update")).startAutoUpdate(() => false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(phone.path).toBe(`/data/bundles/${NEW}`);
    expect(storage.has("practicgenz:ota:booting")).toBe(false);
  });
});
