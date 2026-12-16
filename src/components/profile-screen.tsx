"use client";

import { useState } from "react";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Capacitor } from "@capacitor/core";
import { ArrowLeft } from "lucide-react";
import { saveHouse, saveSettings, useApp } from "@/components/app-context";
import { Household } from "@/components/household";
import { ShopSelect } from "@/components/item-parts";
import { Button, Choice, Field, notify, NumberField, Section, Sheet, Toggles } from "@/components/ui";
import { getUser } from "@/lib/account";
import { addDays, dayOf, formatDay, today } from "@/lib/days";
import { FOODS } from "@/lib/foods";
import {
  ALLERGENS, change, EQUIPMENT, newKey, type Allergen, type Equipment, type Goal, type Health, type Nutrients, type State as BodyState,
} from "@/lib/model";
import { lossBlocked, pressureNote, STOCK_NUTRIENTS, STOCKS } from "@/lib/nutrition";
import { commit, deleteEverything, exportAll, signOutHere, syncNow, type SyncStatus } from "@/lib/store";

const SYNC: Record<SyncStatus, string> = {
  ok: "Všechno je uložené i na serveru.",
  syncing: "Synchronizuju…",
  offline: "Jsi offline. Data jsou v telefonu a odešlou se, až budeš online.",
  setup: "Databáze pro tuhle appku ještě není připravená, data jsou zatím jen v telefonu.",
  error: "Synchronizace se nepovedla, zkusím to znovu. Data jsou v telefonu.",
};

const GOALS: [Goal, string][] = [["udrzet", "Udržet váhu"], ["hubnout", "Hubnout"], ["nabrat", "Nabrat"], ["svaly", "Nabrat svaly"], ["zdrave", "Jen jíst zdravě"]];
const STATES: [BodyState, string][] = [
  ["vegetarian", "Vegetariánství"], ["vegan", "Veganství"], ["sport", "Pravidelně sportuju"], ["tehotna", "Těhotenství"],
  ["kojici", "Kojení"], ["cukrovka", "Cukrovka"], ["laktoza", "Nesnáším laktózu"],
];

export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { settings, house, state } = app;
  const [confirm, setConfirm] = useState<"delete" | "health">();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  return (
    <main className="page flex flex-col gap-4">
      <header className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="Zpět" className="-ml-3 grid size-11 place-items-center"><ArrowLeft size={22} /></button>
        <h1 className="text-3xl font-bold">Profil</h1>
      </header>
      <div>
        <p className="font-medium">{getUser()?.email}</p>
        <p className="text-sm text-muted">{SYNC[state.status]}</p>
        {state.full ? <p role="alert" className="text-sm font-medium text-danger">Telefon nemá místo, poslední změny se neuložily. Uvolni ho nebo si data vyexportuj.</p> : null}
        {state.status === "ok" ? null : <button type="button" className="min-h-11 text-sm underline" onClick={() => void syncNow().catch(() => undefined)}>Zkusit hned</button>}
      </div>

      <Section title="Domácnost" open={app.shared}><Household /></Section>
      <Section title="Tělo a cíl"><Body onForget={() => setConfirm("health")} /></Section>
      <Section title="Doplňky stravy"><Supplements /></Section>
      <Section title="Kuchyň">
        {app.shared ? <div><p className="mb-2 text-sm font-medium">Nové věci v lednici jsou</p><Choice label="Nové věci v lednici jsou" options={[["shared", "Společné"], ["mine", "Moje"]]} value={house.own} onChange={(own) => void saveHouse(app, { own })} /></div> : null}
        <div><p className="mb-2 text-sm font-medium">Na čem můžeš vařit</p><Toggles label="Vybavení" options={Object.entries(EQUIPMENT) as [Equipment, string][]} value={house.equipment} onChange={(equipment) => void saveHouse(app, { equipment })} /></div>
        <div>
          <p className="mb-2 text-sm font-medium">Tohle máš doma vždycky</p>
          <Toggles label="Základní zásoby" options={FOODS.filter((f) => f.flags?.includes("b") || house.staples.includes(f.id)).map((f) => [f.id, f.name] as const)} value={house.staples} onChange={(staples) => void saveHouse(app, { staples })} />
        </div>
        <ShopSelect label="Kde nakupuješ nejčastěji" value={settings.shop} onChange={(shop) => void saveSettings(app, { shop })} />
      </Section>
      <Section title="Zobrazení">
        <Check label="Skrýt kalorie" hint="Zůstanou jen zásoby živin." checked={Boolean(settings.hideKcal)} onChange={(hideKcal) => void saveSettings(app, { hideKcal })} />
        <Check label="Skrýt hodnocení kvality" hint="Varování na alergeny zůstanou." checked={Boolean(settings.hideQuality)} onChange={(hideQuality) => void saveSettings(app, { hideQuality })} />
      </Section>
      <Section title="Když je jídlo starost">
        <p className="text-sm">Jestli tě jídlo, váha nebo počítání kalorií trápí, nejsi v tom sám ani sama. Pomůžou ti zdarma a anonymně.</p>
        <a className="min-h-11 py-2 font-medium underline" href="https://www.anabell.cz/" target="_blank" rel="noreferrer">Anabell, poruchy příjmu potravy</a>
        <a className="min-h-11 py-2 font-medium underline" href="tel:116111">Linka bezpečí do 26 let: 116 111</a>
      </Section>
      <Section title="Data a účet">
        <Button look="soft" className="bg-background" onClick={() => void exportFile().catch(() => notify("Export se nepovedl."))}>Stáhnout moje data</Button>
        <Button look="soft" className="bg-background" onClick={() => void signOutHere()}>Odhlásit se</Button>
        <Button look="danger" className="bg-background" onClick={() => setConfirm("delete")}>Smazat moje data</Button>
      </Section>
      <Section title="O datech">
        <p className="text-sm text-muted">
          Výrobky pocházejí z databáze <a className="underline" href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Food Facts</a> (licence ODbL), živiny obecných potravin z USDA FoodData Central
          a doporučené dávky od EFSA. Všechno jsou to odhady pro běžné jídlo, ne lékařská rada.
        </p>
      </Section>

      {confirm ? (
        <Sheet title={confirm === "delete" ? "Smazat moje data?" : "Smazat zdravotní údaje?"} onClose={() => setConfirm(undefined)}>
          <p>
            {confirm === "delete"
              ? "Smaže se jídelníček, profil, nastavení a tvoje zásoby. Společné věci zůstanou spolubydlícím. Vrátit to nejde. Účet zůstane, patří i MicroWins a BetterNotes."
              : "Smaže se všechno z části Tělo a cíl a souhlas se odvolá. Doporučení se vrátí na průměr."}
          </p>
          {problem ? <p role="alert" className="text-sm font-medium text-danger">{problem}</p> : null}
          <Button
            look="danger" disabled={busy}
            onClick={() => {
              if (confirm === "health") {
                notify("Zdravotní údaje jsou smazané.", commit([change("health", "profile", null)]));
                setConfirm(undefined);
                return;
              }
              setBusy(true);
              setProblem(undefined);
              deleteEverything()
                .then(() => setConfirm(undefined))
                .catch((e: Error) => setProblem(e.message))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? "Mažu…" : "Smazat"}
          </Button>
        </Sheet>
      ) : null}
    </main>
  );
}

function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-accent" />
      <span><span className="block font-medium">{label}</span>{hint ? <span className="text-sm text-muted">{hint}</span> : null}</span>
    </label>
  );
}

async function exportFile(): Promise<void> {
  const name = `practic-genz-${today()}.json`;
  const data = exportAll();
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
    return;
  }
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

function Body({ onForget }: { onForget: () => void }) {
  const app = useApp();
  const h = app.state.health.profile as Health | undefined;
  const year = new Date(app.now).getFullYear();
  if (!h) {
    return (
      <>
        <p className="text-sm">Věk, výška, váha, alergie nebo tlak zpřesní doporučení. Všechno je nepovinné.</p>
        <p className="text-sm text-muted">Jsou to citlivé údaje. Vidíš je jen ty, spolubydlící ne, a kdykoli je můžeš smazat.</p>
        <Button onClick={() => commit([change("health", "profile", { consent: new Date().toISOString() })])}>Souhlasím s uložením a chci je vyplnit</Button>
      </>
    );
  }
  const save = (patch: Partial<Health>) => void commit([change("health", "profile", { ...h, ...patch })]);
  const blocked = lossBlocked(h, year);
  const pressure = pressureNote(h);
  const { targets } = app;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Rok narození" value={h.birthYear} onChange={(v) => save({ birthYear: v && v > 1900 && v <= year ? v : undefined })} />
        <Field label="Pohlaví" hint="Kvůli potřebě živin.">
          <select className="field bg-background" value={h.sex ?? ""} onChange={(e) => save({ sex: (e.target.value || undefined) as Health["sex"] })}>
            <option value="">Neuvádět</option><option value="f">Žena</option><option value="m">Muž</option>
          </select>
        </Field>
        <NumberField label="Výška" unit="cm" value={h.height} onChange={(height) => save({ height })} />
        <NumberField label="Váha" unit="kg" value={h.weight} onChange={(weight) => save({ weight })} />
      </div>
      <Field label="Pohyb">
        <select className="field bg-background" value={h.activity ?? 1.6} onChange={(e) => save({ activity: Number(e.target.value) as Health["activity"] })}>
          <option value={1.4}>Většinu dne sedím</option><option value={1.6}>Trochu se hýbu</option><option value={1.8}>Hodně se hýbu</option><option value={2}>Těžká práce nebo denní trénink</option>
        </select>
      </Field>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Cíl</p>
        <Choice label="Cíl" options={blocked ? GOALS.filter(([g]) => g !== "hubnout") : GOALS} value={targets.goal} onChange={(goal) => save({ goal })} />
        {blocked ? <p className="text-sm text-muted">Hubnout: {blocked}</p> : null}
        {targets.goal === "hubnout" ? <Choice label="Tempo" options={[[0.25, "Pomalu"], [0.5, "Nejvýš půl kila týdně"]]} value={h.pace ?? 0.5} onChange={(pace) => save({ pace: pace as Health["pace"] })} /> : null}
        {app.settings.hideKcal ? null : (
          <p className="text-sm text-muted">{targets.kcal ? `Vychází to na ${Math.round(targets.kcal)} kcal` : "Energie bez cíle"} a {Math.round(targets.daily.protein)} g bílkovin denně.</p>
        )}
      </div>
      <div><p className="mb-2 text-sm font-medium">Co o tobě platí</p><Toggles label="Co o tobě platí" options={STATES} value={h.states ?? []} onChange={(states) => save({ states })} /></div>
      {h.states?.some((s) => s === "tehotna" || s === "kojici" || s === "cukrovka") ? <p className="text-sm font-medium">Doporučení tady jsou obecná, řiď se hlavně lékařem.</p> : null}
      <div><p className="mb-2 text-sm font-medium">Alergie, celiakie nebo nesnášenlivost</p><Toggles label="Alergeny" options={Object.entries(ALLERGENS) as [Allergen, string][]} value={h.allergens ?? []} onChange={(allergens) => save({ allergens })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Tlak horní" value={h.systolic} onChange={(systolic) => save({ systolic })} />
        <NumberField label="Tlak dolní" value={h.diastolic} onChange={(diastolic) => save({ diastolic })} />
      </div>
      {pressure ? <p role={pressure.doctorOnly ? "alert" : undefined} className={`text-sm font-medium ${pressure.doctorOnly ? "text-danger" : "text-warn"}`}>{pressure.text}</p> : null}
      <button type="button" onClick={onForget} className="min-h-11 text-left text-sm text-danger underline">Smazat tyhle údaje a odvolat souhlas</button>
    </>
  );
}

function Supplements() {
  const app = useApp();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [n, setN] = useState<Nutrients>({});
  const current = dayOf(app.now);
  const active = Object.entries(app.state.supplement).filter(([, s]) => !s.to || s.to >= current);
  const save = (daily: boolean) => {
    const filled = Object.fromEntries(Object.entries(n).filter(([, v]) => v)) as Nutrients;
    commit([change("supplement", newKey(), { name: name.trim(), n: filled, from: current, ...(daily ? {} : { to: current }) })]);
    setAdding(false);
    setName("");
    setN({});
  };
  return (
    <>
      {active.map(([id, s]) => (
        <div key={id} className="flex min-h-11 items-center gap-3">
          <span className="flex-1">{s.name} <span className="text-sm text-muted">{s.to ? "jen dnes" : `denně od ${formatDay(s.from, app.now)}`}</span></span>
          {/* Co už se započítalo, zůstává v historii, jen se přestane opakovat. */}
          <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => notify(`${s.name}: už se nepočítá.`, commit([change("supplement", id, s.from === current ? null : { ...s, to: addDays(current, -1) })]))}>Už neberu</button>
        </div>
      ))}
      <Button look="soft" className="bg-background" onClick={() => setAdding(true)}>Přidat doplněk</Button>
      {adding ? (
        <Sheet
          title="Doplněk stravy" onClose={() => setAdding(false)}
          footer={
            <>
              <Button look="soft" className="flex-1" disabled={!name.trim() || !Object.values(n).some(Boolean)} onClick={() => save(false)}>Jen dnes</Button>
              <Button className="flex-1" disabled={!name.trim() || !Object.values(n).some(Boolean)} onClick={() => save(true)}>Beru denně</Button>
            </>
          }
        >
          <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Třeba vitamín D" /></Field>
          <p className="text-sm text-muted">Opiš z obalu, kolik je v jedné denní dávce. 1 µg vitamínu D je 40 IU.</p>
          <div className="grid grid-cols-2 gap-3">
            {STOCK_NUTRIENTS.filter((k) => k !== "water").map((k) => (
              <NumberField key={k} label={STOCKS[k].name} unit={STOCKS[k].unit} value={n[k]} onChange={(v) => setN({ ...n, [k]: v })} />
            ))}
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
