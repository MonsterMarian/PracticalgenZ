"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { COLORS } from "@/components/choices";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { ScanScreen } from "@/looks/regal/scan-screen";
import { Picture } from "@/looks/regal/shelf";
import { Button, Choice, Field, HoldButton, Sheet, Toast } from "@/looks/regal/ui";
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
            <li key={m.id} className="flex min-h-14 items-center gap-3 font-semibold">
              <span aria-hidden className="display grid size-10 place-items-center rounded-xl text-xl leading-none text-white" style={{ background: m.color }}>{m.nick.slice(0, 1).toUpperCase()}</span>
              <span className="flex-1">{m.nick}{m.id === app.uid ? " (ty)" : ""}</span>
              {m.id === app.uid ? null : <button type="button" onClick={() => setConfirm(m)} className="min-h-11 px-2 underline underline-offset-4">Odebrat</button>}
            </li>
          ))}
        </ul>
      ) : null}

      <Field label="Tvoje přezdívka" hint="Uvidí ji jen spolubydlící.">
        <input className="field" maxLength={30} value={nick} onChange={(e) => setNick(e.target.value)} />
      </Field>
      <div role="group" aria-label="Tvoje barva" className="-mx-1 grid grid-cols-8">
        {COLORS.map((c, i) => (
          <button key={c} type="button" aria-label={`Barva ${i + 1}`} aria-pressed={c === color} onClick={() => setColor(c)} className="press grid min-h-11 place-items-center">
            <span className="grid size-8 place-items-center rounded-[0.625rem] text-white" style={{ background: c }}>{c === color ? <Check size={20} strokeWidth={3.5} /> : null}</span>
          </button>
        ))}
      </div>

      {invite ? (
        <div className="rounded-md bg-accent px-4 py-5 text-center text-accent-foreground">
          <p className="font-semibold">Kód pro spolubydlící</p>
          <p className="display mt-2 select-text text-6xl font-black leading-none tracking-[0.08em]">{invite}</p>
          <p className="mt-3 text-[0.9375rem] leading-snug">Platí 48 hodin. Kdo ho zadá, vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví neuvidí.</p>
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
          <input className="field display h-18 text-center text-4xl uppercase tracking-[0.15em]" maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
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

const SHELF = ["mleko", "vejce", "chleb", "jogurt"];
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
    <main className="mx-auto flex min-h-dvh w-full max-w-[40rem] flex-col gap-6 px-5 pb-[calc(1.25rem+var(--safe-bottom))] pt-[calc(1.5rem+var(--safe-top))]">
      <h1 className="display text-[clamp(2.75rem,13vw,4rem)] leading-[0.92] text-balance">Nejdřív naskenuj, co máš doma</h1>
      <div aria-hidden className="relative -mx-5">
        <ul className="flex items-end justify-center gap-x-2 border-b-8 border-foreground px-4">
          {SHELF.flatMap((id) => app.item(foodRef(id)) ?? []).map((item, i) => (
            <li key={item.ref} className="animate-[regal-drop-in_0.5s_var(--snap)_backwards]" style={{ animationDelay: `${i * 90}ms` }}><Picture item={item} className="size-[min(5rem,20vw)]" /></li>
          ))}
        </ul>
        <span className="absolute inset-x-0 top-0 h-0.5 animate-[regal-beam_2.4s_ease-in-out_infinite] bg-[#ff4b36]" />
      </div>
      <ol className="flex flex-col gap-4">
        {STEPS.map(([title, note], i) => (
          <li key={title} className="flex gap-4">
            <span aria-hidden className={`display grid h-11 w-9 shrink-0 place-items-center rounded-[0.3125rem] text-3xl leading-none ${i ? "bg-card" : "bg-accent text-accent-foreground"}`}>{i + 1}</span>
            <p className="leading-snug"><span className="font-bold">{title}</span><span className="block text-[0.9375rem] text-muted">{note}</span></p>
          </li>
        ))}
      </ol>
      <div className="mt-auto flex flex-col gap-2">
        <Button onClick={() => setScanning(true)}>Začít skenovat</Button>
        <Button look="soft" onClick={finish}>Teď ne</Button>
        <button type="button" onClick={() => setSharing(true)} className="press min-h-12 font-semibold underline decoration-2 underline-offset-4">Bydlíš s někým? Sdílejte lednici</button>
      </div>
      {sharing ? <Sheet title="Společná lednice" onClose={() => setSharing(false)}><Household /></Sheet> : null}
      <Toast />
    </main>
  );
}
