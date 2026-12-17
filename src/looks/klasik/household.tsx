"use client";

import { useState } from "react";
import { Check, Copy, ScanLine } from "lucide-react";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { COLORS } from "@/components/choices";
import { Picture } from "@/looks/klasik/food";
import { Frame, ScanScreen } from "@/looks/klasik/scan-screen";
import { Avatar, Button, Choice, Field, Group, HoldButton, IconButton, Sheet, Toast } from "@/looks/klasik/ui";
import { thud } from "@/lib/feel";
import { foodRef } from "@/lib/model";
import { commit, createInvite, joinHousehold, leaveHousehold, removeMember, syncNow } from "@/lib/store";
import { notify } from "@/lib/toast";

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
  return { busy, run, problem: error ? <p role="alert" className="shake text-[0.9375rem] font-medium text-danger">{error}</p> : null };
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
        <Group>
          {app.state.members.map((m) => (
            <div key={m.id} className="flex min-h-14 items-center gap-3 px-4 py-2 font-medium">
              <Avatar name={m.nick} color={m.color} className="size-9 text-base" />
              <span className="flex-1">{m.nick}{m.id === app.uid ? " (ty)" : ""}</span>
              {m.id === app.uid ? null : <button type="button" onClick={() => setConfirm(m)} className="-mr-2 min-h-11 rounded-lg px-2 text-[0.9375rem] font-medium text-danger">Odebrat</button>}
            </div>
          ))}
        </Group>
      ) : null}

      <Field label="Tvoje přezdívka" hint="Uvidí ji jen spolubydlící.">
        <input className="field" maxLength={30} value={nick} onChange={(e) => setNick(e.target.value)} />
      </Field>
      <div role="group" aria-label="Tvoje barva" className="-mx-1 grid grid-cols-8">
        {COLORS.map((c, i) => (
          <button key={c} type="button" aria-label={`Barva ${i + 1}`} aria-pressed={c === color} onClick={() => setColor(c)} className="press grid min-h-11 place-items-center">
            <span className="grid aspect-square w-4/5 max-w-8 place-items-center rounded-full text-white" style={{ background: c }}>{c === color ? <Check size={18} strokeWidth={3} /> : null}</span>
          </button>
        ))}
      </div>

      {invite ? (
        <div className="rounded-2xl bg-accent-soft p-4">
          <p className="text-[0.9375rem] font-medium">Kód pro spolubydlící</p>
          <p className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-[0.15em] select-text">{invite}<IconButton label="Zkopírovat kód" className="tracking-normal text-accent" onClick={() => void navigator.clipboard.writeText(invite).then(() => notify("Kód je zkopírovaný."), () => notify("Zkopírovat se nepovedlo, opiš ho."))}><Copy size={20} /></IconButton></p>
          <p className="mt-2 text-[0.9375rem] leading-snug">Platí 48 hodin. Kdo ho zadá, vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví neuvidí.</p>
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
          <input className="field h-14 text-center text-2xl font-semibold uppercase tracking-[0.2em]" maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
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

const SHELF = ["mleko", "vejce", "jogurt"];
const STEPS: [title: string, note: string][] = [
  ["Naskenuj lednici", "Fotku, složení i hodnoty si najdu podle čárového kódu."],
  ["Řekni, co jíš", "Třeba „tři vejce a osminu másla“. Spočítám to a uberu z lednice."],
  ["Uvidíš, jestli máš dost", "Bílkoviny, vláknina, vitamíny a minerály, dnes i dlouhodobě."],
];

/** První spuštění má jediný úkol: dostat do appky, co je doma. */
export function Onboarding() {
  const app = useApp();
  const [scanning, setScanning] = useState(false);
  const [sharing, setSharing] = useState(false);
  const finish = () => void saveSettings(app, { onboarded: true });
  if (scanning) return <ScanScreen first onClose={finish} />;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[42rem] flex-col gap-6 px-4 pb-[calc(1rem+var(--safe-bottom))] pt-[calc(1.25rem+var(--safe-top))]">
      <div aria-hidden className="relative mx-auto my-2 aspect-[3/2] w-full max-w-64 text-edge">
        <Frame />
        <div className="absolute inset-x-8 inset-y-10 flex items-end justify-center gap-3">
          {SHELF.flatMap((id) => app.item(foodRef(id)) ?? []).map((item) => <Picture key={item.ref} item={item} className="h-full flex-1" />)}
        </div>
        <span className="absolute inset-x-6 top-[calc(50%-2.75rem)] h-0.5 animate-[klasik-beam_1.8s_ease-in-out_infinite] rounded-full bg-accent" />
      </div>
      <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">Nejdřív naskenuj, co máš doma</h1>
      <ol className="flex flex-col gap-5">
        {STEPS.map(([title, note], i) => (
          <li key={title} className="flex gap-4">
            <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full font-semibold ${i ? "bg-control text-muted" : "bg-accent text-accent-foreground"}`}>{i + 1}</span>
            <p className="leading-snug"><span className="font-semibold">{title}</span><span className="mt-0.5 block text-[0.9375rem] text-muted">{note}</span></p>
          </li>
        ))}
      </ol>
      <div className="mt-auto flex flex-col gap-2">
        <Button onClick={() => setScanning(true)}><ScanLine size={20} /> Začít skenovat</Button>
        <Button look="soft" onClick={finish}>Teď ne</Button>
        <button type="button" onClick={() => setSharing(true)} className="press min-h-12 rounded-lg text-[0.9375rem] font-medium text-accent">Bydlíš s někým? Sdílejte lednici</button>
      </div>
      {sharing ? <Sheet title="Společná lednice" onClose={() => setSharing(false)}><Household /></Sheet> : null}
      <Toast />
    </main>
  );
}
