"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { COLORS } from "@/components/choices";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { Bag } from "@/looks/samolepky/pile";
import { ScanScreen } from "@/looks/samolepky/scan-screen";
import { Lettering } from "@/looks/samolepky/sticker";
import { Avatar, Button, Choice, Field, HoldButton, Sheet, Toast } from "@/looks/samolepky/ui";
import { notify } from "@/lib/toast";
import { thud } from "@/lib/feel";
import { foodRef } from "@/lib/model";
import { commit, createInvite, joinHousehold, leaveHousehold, removeMember, syncNow } from "@/lib/store";

/** Akce na serveru: zamkne tlačítka a ukáže chybu, když se nepovede. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run, problem: error ? <p role="alert" className="shake font-semibold text-danger">{error}</p> : null };
}

export function Household() {
  const app = useApp();
  const me = app.state.members.find((m) => m.id === app.uid);
  const [nick, setNick] = useState(me?.nick ?? "");
  const [color, setColor] = useState(me?.color ?? COLORS[0]);
  const [code, setCode] = useState("");
  const [invite, setInvite] = useState<string>();
  const [take, setTake] = useState(true);
  const [confirm, setConfirm] = useState<{ id: string; nick: string } | "leave">();
  const { busy, run, problem } = useAction();
  const named = nick.trim().length > 0;

  return (
    <div className="flex flex-col gap-5">
      {app.shared ? (
        <ul>
          {app.state.members.map((m) => (
            <li key={m.id} className="flex min-h-16 items-center gap-4 text-lg font-bold">
              <Avatar name={m.nick} color={m.color} />
              <span className="flex-1">{m.nick}{m.id === app.uid ? " (ty)" : ""}</span>
              {m.id === app.uid ? null : <button type="button" onClick={() => setConfirm(m)} className="min-h-12 px-2 text-base underline decoration-2 underline-offset-4">Odebrat</button>}
            </li>
          ))}
        </ul>
      ) : null}

      <Field label="Tvoje přezdívka" hint="Uvidí ji jen spolubydlící.">
        <input className="field" maxLength={30} value={nick} onChange={(e) => setNick(e.target.value)} />
      </Field>
      <div role="group" aria-label="Tvoje barva" className="-mx-1 grid grid-cols-8">
        {COLORS.map((c, i) => (
          <button key={c} type="button" aria-label={`Barva ${i + 1}`} aria-pressed={c === color} onClick={() => setColor(c)} className="press grid min-h-12 place-items-center">
            <span className="grid size-9 place-items-center rounded-full text-white" style={{ background: c }}>{c === color ? <Check size={20} strokeWidth={3.5} /> : null}</span>
          </button>
        ))}
      </div>

      {invite ? (
        <div className="night -mx-5 px-5 py-6">
          <p className="mb-3 font-semibold">Kód pro spolubydlící</p>
          <div className="select-text"><Lettering text={invite} tall={0.3} /></div>
          <p className="mt-4 leading-snug">Platí 48 hodin. Kdo ho zadá, vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví neuvidí.</p>
        </div>
      ) : (
        <Button busy={busy && !code} disabled={!named} onClick={() => void run(async () => setInvite(await createInvite(nick.trim(), color)))}>Vytvořit kód pro spolubydlící</Button>
      )}

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await joinHousehold(code, nick.trim(), color, take);
            commit(newsChange({ ...app, shared: true }, `${nick.trim()} teď bydlí s vámi.`));
            thud();
            notify("Jsi v domácnosti.");
            setCode("");
          });
        }}
      >
        <Field label="Mám kód od někoho">
          <input className="field display h-20 text-center text-4xl uppercase tracking-[0.15em]" maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        {code ? (
          <Choice
            label="Moje zásoby" value={take ? "take" : "leave"} onChange={(v) => setTake(v === "take")}
            options={app.shared ? [["take", "Vzít svoje zásoby s sebou"]] : [["take", "Vzít zásoby s sebou"], ["leave", "Nechat je být (smažou se)"]]}
          />
        ) : null}
        <Button type="submit" look="soft" busy={busy && Boolean(code)} disabled={code.trim().length !== 6 || !named}>Připojit se</Button>
      </form>
      {problem}
      {app.shared ? <Button look="danger" onClick={() => setConfirm("leave")}>Odejít z domácnosti</Button> : null}

      {confirm ? (
        <Sheet title={confirm === "leave" ? "Odejít z domácnosti?" : `Odebrat: ${confirm.nick}?`} onClose={() => setConfirm(undefined)}>
          <p>
            {confirm === "leave"
              ? "Věci označené jako Moje jdou s tebou, společné zůstanou tady."
              : "Svoje věci si vezme s sebou, společné zůstanou tady. Ostatní to uvidí v novinkách."}
          </p>
          {problem}
          <HoldButton
            busy={busy}
            onConfirm={() => void run(async () => {
              if (confirm === "leave") {
                commit(newsChange(app, `${me?.nick ?? "Někdo"} už tu nebydlí.`));
                await leaveHousehold();
              } else {
                await removeMember(confirm.id);
                commit(newsChange(app, `${me?.nick ?? "Někdo"} odebral(a) z domácnosti: ${confirm.nick}.`));
                await syncNow();
              }
              setConfirm(undefined);
            })}
          >
            {confirm === "leave" ? "Odejít" : "Odebrat"}
          </HoldButton>
        </Sheet>
      ) : null}
    </div>
  );
}

const FIRST = ["mleko", "vejce", "chleb", "jogurt", "banan", "eidam"];
const STEPS: [title: string, note: string][] = [
  ["Naskenuj lednici", "Fotku i složení si najdu podle kódu."],
  ["Řekni, co jíš", "Třeba „tři vejce a osminu másla“. Spočítám to a uberu z lednice."],
  ["Uvidíš, jestli máš dost", "Vitamíny, minerály i bílkoviny."],
];

/** První spuštění má jediný úkol: dostat do appky, co je doma. */
export function Onboarding() {
  const app = useApp();
  const [scanning, setScanning] = useState(false);
  const [sharing, setSharing] = useState(false);
  const finish = () => void saveSettings(app, { onboarded: true });
  if (scanning) return <ScanScreen color="home" first onClose={finish} />;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[34rem] flex-col gap-5 px-5 pb-[calc(1.25rem+var(--safe-bottom))] pt-[calc(1.5rem+var(--safe-top))]">
      <Lettering as="h1" text="Nejdřív naskenuj, co máš doma" tall={0.2} />
      <div aria-hidden inert className="pt-12"><Bag height={110} things={FIRST.flatMap((id) => app.item(foodRef(id)) ?? []).map((item) => ({ id: item.ref, item, label: item.name }))} /></div>
      <ol className="flex flex-col gap-4">
        {STEPS.map(([title, note], i) => (
          <li key={title} className="flex gap-4">
            <span aria-hidden className={`display grid size-11 shrink-0 place-items-center rounded-full text-2xl ${i ? "bg-control" : "bg-ink text-surface"}`}>{i + 1}</span>
            <p className="leading-snug"><span className="text-lg font-bold">{title}</span><span className="block">{note}</span></p>
          </li>
        ))}
      </ol>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button className="col-span-2" onClick={() => setScanning(true)}>Začít skenovat</Button>
        <Button small look="soft" onClick={finish}>Teď ne</Button>
        <Button small look="soft" className="whitespace-nowrap" onClick={() => setSharing(true)}>Sdílet lednici</Button>
      </div>
      {sharing ? <Sheet title="Společná lednice" onClose={() => setSharing(false)}><Household /></Sheet> : null}
      <Toast />
    </main>
  );
}
