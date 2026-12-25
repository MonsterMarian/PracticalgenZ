"use client";

import { useState } from "react";
import { ChevronRight, CookingPot, Download, HeartHandshake, Info, LogOut, Pill, Trash2, User, Users, type LucideIcon } from "lucide-react";
import { exportFile } from "@/components/app-actions";
import { saveHouse, saveSettings, useApp } from "@/components/app-context";
import { GOALS, STATES, SYNC } from "@/components/choices";
import { LookSwitch } from "@/components/look-switch";
import { APP_VERSION } from "@/lib/live-update";
import { Household } from "@/looks/klasik/household";
import { ShopSelect } from "@/looks/klasik/item-parts";
import { Avatar, Button, Choice, Field, Group, HoldButton, NumberField, Segments, Sheet, Switch, Toggles } from "@/looks/klasik/ui";
import { getUser } from "@/lib/account";
import { addDays, dayOf, formatDiaryDay } from "@/lib/days";
import { FOODS } from "@/lib/foods";
import { ALLERGENS, change, EQUIPMENT, newKey, type Allergen, type Equipment, type Health, type Nutrients } from "@/lib/model";
import { lossBlocked, pressureNote, STOCK_NUTRIENTS, STOCKS } from "@/lib/nutrition";
import { commit, deleteEverything, signOutHere, syncNow } from "@/lib/store";
import { notify } from "@/lib/toast";

type Panel = "home" | "body" | "supplements" | "kitchen" | "help" | "about" | "delete";

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const { settings, house, state } = app;
  const [panel, setPanel] = useState<Panel>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const me = state.members.find((m) => m.id === app.uid);
  const email = getUser()?.email ?? "";
  const close = () => setPanel(undefined);
  const supplements = Object.values(state.supplement).filter((s) => !s.to || s.to >= dayOf(app.now)).length;

  return (
    <Sheet full title="Nastavení" onClose={onClose}>
      <div className="flex items-center gap-4">
        <Avatar name={me?.nick || email || "?"} color={me?.color} className="size-14 text-2xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{me?.nick || email}</p>
          {me?.nick ? <p className="truncate text-sm text-muted">{email}</p> : null}
          <p className="text-sm text-muted">{SYNC[state.status]}</p>
        </div>
      </div>
      {state.full ? <p role="alert" className="font-medium text-danger">Telefon nemá místo, poslední změny se neuložily. Uvolni ho nebo si data vyexportuj.</p> : null}
      {state.status === "ok" ? null : <Button look="soft" onClick={() => void syncNow().catch(() => undefined)}>Zkusit synchronizaci hned</Button>}

      <section>
        <h3 className="mb-2 px-1 font-semibold">Vzhled</h3>
        <div className="card p-3"><LookSwitch /></div>
        <p className="mt-2 px-1 text-sm text-muted">Zkušební přepínač: porovnej tři verze. Data mají společná.</p>
      </section>

      <Group title="O tobě">
        <Row icon={Users} title="Domácnost" note={app.shared ? state.members.map((m) => m.nick).join(", ") : "Jedeš sólo, pozvi spolubydlící"} onClick={() => setPanel("home")} />
        <Row icon={User} title="Tělo a cíl" note={state.health.profile ? GOALS.find(([g]) => g === app.targets.goal)?.[1] : "Nevyplněno, počítám s průměrem"} onClick={() => setPanel("body")} />
        <Row icon={Pill} title="Doplňky stravy" note={supplements ? `Bereš ${supplements}` : "Žádné"} onClick={() => setPanel("supplements")} />
        <Row icon={CookingPot} title="Kuchyň a obchod" note={settings.shop ? `Nakupuješ hlavně: ${settings.shop}` : "Vybavení, základní zásoby, obchod"} onClick={() => setPanel("kitchen")} />
      </Group>
      <Group title="Co nechceš vidět">
        <Switch label="Skrýt kalorie" hint="Zůstanou bílkoviny a zásoby živin." checked={Boolean(settings.hideKcal)} onChange={(hideKcal) => void saveSettings(app, { hideKcal })} />
        <Switch label="Skrýt hodnocení kvality" hint="Varování na alergeny zůstanou." checked={Boolean(settings.hideQuality)} onChange={(hideQuality) => void saveSettings(app, { hideQuality })} />
      </Group>
      <Group title="Data a účet">
        <Row icon={HeartHandshake} title="Když je jídlo starost" note="Kde ti pomůžou zdarma a anonymně" onClick={() => setPanel("help")} />
        <Row icon={Info} title="O datech" note="Odkud jsou výrobky, živiny a dávky" onClick={() => setPanel("about")} />
        <Row icon={Download} title="Stáhnout moje data" onClick={() => void exportFile().catch(() => notify("Export se nepovedl."))} />
        <Row icon={LogOut} title="Odhlásit se" onClick={() => void signOutHere()} />
        <Row icon={Trash2} title="Smazat moje data" danger onClick={() => setPanel("delete")} />
      </Group>
      {APP_VERSION ? <p className="text-center text-sm text-muted">Verze {APP_VERSION}, aktualizuje se sama</p> : null}

      {panel === "home" ? <Sheet title="Domácnost" onClose={close}><Household /></Sheet> : null}
      {panel === "body" ? <Sheet title="Tělo a cíl" onClose={close}><Body /></Sheet> : null}
      {panel === "supplements" ? <Sheet title="Doplňky stravy" onClose={close}><Supplements /></Sheet> : null}
      {panel === "kitchen" ? (
        <Sheet title="Kuchyň a obchod" onClose={close}>
          <ShopSelect label="Kde nakupuješ nejčastěji" value={settings.shop} onChange={(shop) => void saveSettings(app, { shop })} />
          {app.shared ? <div><p className="mb-2 font-medium">Nové věci v lednici jsou</p><Segments label="Nové věci v lednici jsou" options={[["shared", "Společné"], ["mine", "Moje"]]} value={house.own} onChange={(own) => void saveHouse(app, { own })} /></div> : null}
          <div><p className="mb-2 font-medium">Na čem můžeš vařit</p><Toggles label="Vybavení" options={Object.entries(EQUIPMENT) as [Equipment, string][]} value={house.equipment} onChange={(equipment) => void saveHouse(app, { equipment })} /></div>
          <div>
            <p className="mb-2 font-medium">Tohle máš doma vždycky</p>
            <Toggles label="Základní zásoby" options={FOODS.filter((f) => f.flags?.includes("b") || house.staples.includes(f.id)).map((f) => [f.id, f.name] as const)} value={house.staples} onChange={(staples) => void saveHouse(app, { staples })} />
          </div>
        </Sheet>
      ) : null}
      {panel === "help" ? (
        <Sheet title="Když je jídlo starost" onClose={close}>
          <p>Jestli tě jídlo, váha nebo počítání kalorií trápí, nejsi v tom sám ani sama. Pomůžou ti zdarma a anonymně.</p>
          <a className={LINK} href="tel:116111">Zavolat Linku bezpečí, 116 111 (do 26 let)</a>
          <a className={LINK} href="https://www.anabell.cz/" target="_blank" rel="noreferrer">Anabell, poruchy příjmu potravy</a>
        </Sheet>
      ) : null}
      {panel === "about" ? (
        <Sheet title="O datech" onClose={close}>
          <p>
            Výrobky pocházejí z databáze <a className="font-medium underline underline-offset-4" href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Food Facts</a> (licence ODbL), živiny obecných potravin z USDA FoodData Central
            a doporučené dávky od EFSA. Všechno jsou to odhady pro běžné jídlo, ne lékařská rada.
          </p>
        </Sheet>
      ) : null}
      {panel === "delete" ? (
        <Sheet title="Smazat moje data?" onClose={close}>
          <p>Smaže se jídelníček, profil, nastavení a tvoje zásoby. Společné věci zůstanou spolubydlícím. <strong className="font-semibold">Vrátit to nejde.</strong></p>
          <p className="text-[0.9375rem] text-muted">Účet zůstane, patří i MicroWins a BetterNotes.</p>
          {problem ? <p role="alert" className="shake font-medium text-danger">{problem}</p> : null}
          <HoldButton
            busy={busy}
            onConfirm={() => {
              setBusy(true);
              setProblem(undefined);
              deleteEverything().then(close).catch((e: Error) => setProblem(e.message)).finally(() => setBusy(false));
            }}
          >
            Smazat všechno
          </HoldButton>
        </Sheet>
      ) : null}
    </Sheet>
  );
}

const LINK = "press flex min-h-12 items-center justify-center rounded-xl bg-control px-5 text-center font-semibold leading-tight";

function Row({ icon: Icon, title, note, danger, onClick }: { icon: LucideIcon; title: string; note?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`row flex min-h-14 w-full items-center gap-3.5 px-4 py-2.5 text-left ${danger ? "text-danger" : ""}`}>
      <Icon size={20} className={danger ? "" : "text-muted"} />
      <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{title}</span>{note ? <span className="block truncate text-sm text-muted">{note}</span> : null}</span>
      <ChevronRight size={19} aria-hidden className="shrink-0 text-muted" />
    </button>
  );
}

function Body() {
  const app = useApp();
  const h = app.state.health.profile as Health | undefined;
  const year = new Date(app.now).getFullYear();
  if (!h) {
    return (
      <>
        <p>Věk, výška, váha, alergie nebo tlak zpřesní doporučení. Všechno je nepovinné.</p>
        <p className="text-[0.9375rem] text-muted">Jsou to citlivé údaje. Vidíš je jen ty, spolubydlící ne, a kdykoli je můžeš smazat.</p>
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
          <select className="field" value={h.sex ?? ""} onChange={(e) => save({ sex: (e.target.value || undefined) as Health["sex"] })}>
            <option value="">Neuvádět</option><option value="f">Žena</option><option value="m">Muž</option>
          </select>
        </Field>
        <NumberField label="Výška" unit="cm" value={h.height} onChange={(height) => save({ height })} />
        <NumberField label="Váha" unit="kg" value={h.weight} onChange={(weight) => save({ weight })} />
      </div>
      <Field label="Pohyb">
        <select className="field" value={h.activity ?? 1.6} onChange={(e) => save({ activity: Number(e.target.value) as Health["activity"] })}>
          <option value={1.4}>Většinu dne sedím</option><option value={1.6}>Trochu se hýbu</option><option value={1.8}>Hodně se hýbu</option><option value={2}>Těžká práce nebo denní trénink</option>
        </select>
      </Field>
      <div className="flex flex-col gap-2">
        <p className="font-medium">Cíl</p>
        <Choice label="Cíl" options={blocked ? GOALS.filter(([g]) => g !== "hubnout") : GOALS} value={targets.goal} onChange={(goal) => save({ goal })} />
        {blocked ? <p className="text-sm text-muted">Hubnout: {blocked}</p> : null}
        {targets.goal === "hubnout" ? <Choice label="Tempo" options={[[0.25, "Pomalu"], [0.5, "Nejvýš půl kila týdně"]]} value={h.pace ?? 0.5} onChange={(pace) => save({ pace: pace as Health["pace"] })} /> : null}
        {app.settings.hideKcal ? null : (
          <p className="text-[0.9375rem] text-muted">{targets.kcal ? `Vychází to na ${Math.round(targets.kcal)} kcal` : "Energie bez cíle"} a {Math.round(targets.daily.protein)} g bílkovin denně.</p>
        )}
      </div>
      <div><p className="mb-2 font-medium">Co o tobě platí</p><Toggles label="Co o tobě platí" options={STATES} value={h.states ?? []} onChange={(states) => save({ states })} /></div>
      {h.states?.some((s) => s === "tehotna" || s === "kojici" || s === "cukrovka") ? <p className="font-medium">Doporučení tady jsou obecná, řiď se hlavně lékařem.</p> : null}
      <div><p className="mb-2 font-medium">Alergie, celiakie nebo nesnášenlivost</p><Toggles label="Alergeny" options={Object.entries(ALLERGENS) as [Allergen, string][]} value={h.allergens ?? []} onChange={(allergens) => save({ allergens })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Tlak horní" value={h.systolic} onChange={(systolic) => save({ systolic })} />
        <NumberField label="Tlak dolní" value={h.diastolic} onChange={(diastolic) => save({ diastolic })} />
      </div>
      {pressure ? <p role={pressure.doctorOnly ? "alert" : undefined} className={`font-medium ${pressure.doctorOnly ? "text-danger" : "text-warn"}`}>{pressure.text}</p> : null}
      <Button look="danger" onClick={() => notify("Zdravotní údaje jsou smazané, souhlas je odvolaný.", commit([change("health", "profile", null)]))}>Smazat tyhle údaje a odvolat souhlas</Button>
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
  const ready = Boolean(name.trim()) && Object.values(n).some(Boolean);
  const save = (daily: boolean) => {
    const filled = Object.fromEntries(Object.entries(n).filter(([, v]) => v)) as Nutrients;
    commit([change("supplement", newKey(), { name: name.trim(), n: filled, from: current, ...(daily ? {} : { to: current }) })]);
    setAdding(false);
    setName("");
    setN({});
  };
  return (
    <>
      {active.length ? (
        <Group>
          {active.map(([id, s]) => (
            <div key={id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <span className="flex-1 font-medium leading-snug">{s.name} <span className="block text-sm font-normal text-muted">{s.to ? "jen dnes" : `denně od ${formatDiaryDay(s.from, app.now)}`}</span></span>
              {/* Co už se započítalo, zůstává v historii, jen se přestane opakovat. */}
              <button type="button" className="-mr-2 min-h-11 rounded-lg px-2 text-[0.9375rem] font-medium text-danger" onClick={() => notify(`${s.name}: už se nepočítá.`, commit([change("supplement", id, s.from === current ? null : { ...s, to: addDays(current, -1) })]))}>Už neberu</button>
            </div>
          ))}
        </Group>
      ) : <p className="text-muted">Vitamíny a doplňky, které bereš, započítám do zásob v těle.</p>}
      <Button look="soft" onClick={() => setAdding(true)}>Přidat doplněk</Button>
      {adding ? (
        <Sheet
          title="Doplněk stravy" hint="Opiš z obalu, kolik je v jedné denní dávce. 1 µg vitamínu D je 40 IU." onClose={() => setAdding(false)}
          footer={
            <>
              <Button look="soft" className="flex-1" disabled={!ready} onClick={() => save(false)}>Jen dnes</Button>
              <Button className="flex-1" disabled={!ready} onClick={() => save(true)}>Beru denně</Button>
            </>
          }
        >
          <Field label="Název"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Třeba vitamín D" /></Field>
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
