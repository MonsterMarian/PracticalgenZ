"use client";

import { useState } from "react";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { Button, Choice, Field, notify, Sheet } from "@/components/ui";
import { commit, createInvite, joinHousehold, leaveHousehold, removeMember, syncNow } from "@/lib/store";

const COLORS = ["#e11d48", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777"];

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
  return { busy, run, problem: error ? <p role="alert" className="text-sm font-medium text-danger">{error}</p> : null };
}

export function Household({ only }: { only?: "invite" | "join" }) {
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
    <div className="flex flex-col gap-4">
      {app.shared ? (
        <ul>
          {app.state.members.map((m) => (
            <li key={m.id} className="flex min-h-11 items-center gap-3">
              <span aria-hidden className="size-3 rounded-full" style={{ background: m.color }} />
              <span className="flex-1">{m.nick}{m.id === app.uid ? " (ty)" : ""}</span>
              {m.id === app.uid ? null : <button type="button" onClick={() => setConfirm(m)} className="min-h-11 px-2 text-sm underline">Odebrat</button>}
            </li>
          ))}
        </ul>
      ) : null}

      <Field label="Tvoje přezdívka" hint="Uvidí ji jen spolubydlící.">
        <input className="field bg-background" maxLength={30} value={nick} onChange={(e) => setNick(e.target.value)} />
      </Field>
      <div role="group" aria-label="Tvoje barva" className="flex flex-wrap gap-1">
        {COLORS.map((c, i) => (
          <button key={c} type="button" aria-label={`Barva ${i + 1}`} aria-pressed={c === color} onClick={() => setColor(c)} className="grid size-11 place-items-center">
            <span className={`size-7 rounded-full ${c === color ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`} style={{ background: c }} />
          </button>
        ))}
      </div>

      {only === "join" ? null : (
        <>
          <Button disabled={busy || !named} onClick={() => void run(async () => setInvite(await createInvite(nick.trim(), color)))}>
            {busy ? "Moment…" : "Pozvat spolubydlící"}
          </Button>
          {invite ? (
            <div className="rounded-2xl border p-4 text-center">
              <p className="font-mono text-4xl font-bold tracking-[0.2em]">{invite}</p>
              <p className="mt-2 text-sm text-muted">Platí 48 hodin. Kdo ho zadá, je hned v domácnosti a vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví nevidí nikdo.</p>
            </div>
          ) : null}
        </>
      )}

      {only === "invite" ? null : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await joinHousehold(code, nick.trim(), color, take);
              commit(newsChange({ ...app, shared: true }, `${nick.trim()} teď bydlí s vámi.`));
              notify("Jsi v domácnosti.");
              setCode("");
            });
          }}
        >
          <Field label="Mám kód od někoho">
            <input className="field bg-background font-mono uppercase tracking-widest" maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          {code ? (
            <Choice
              label="Moje zásoby" value={take ? "take" : "leave"} onChange={(v) => setTake(v === "take")}
              options={app.shared ? [["take", "Vzít svoje zásoby s sebou"]] : [["take", "Vzít zásoby s sebou"], ["leave", "Nechat je být (smažou se)"]]}
            />
          ) : null}
          <Button type="submit" look="soft" className="bg-background" disabled={busy || code.trim().length !== 6 || !named}>Připojit se</Button>
        </form>
      )}
      {problem}
      {app.shared && !only ? <Button look="danger" className="bg-background" onClick={() => setConfirm("leave")}>Odejít z domácnosti</Button> : null}

      {confirm ? (
        <Sheet title={confirm === "leave" ? "Odejít z domácnosti?" : `Odebrat: ${confirm.nick}?`} onClose={() => setConfirm(undefined)}>
          <p>
            {confirm === "leave"
              ? "Věci označené jako Moje jdou s tebou, společné zůstanou tady."
              : "Svoje věci si vezme s sebou, společné zůstanou tady. Ostatní to uvidí v novinkách."}
          </p>
          {problem}
          <Button
            look="danger" disabled={busy}
            onClick={() => void run(async () => {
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
            {busy ? "Moment…" : confirm === "leave" ? "Odejít" : "Odebrat"}
          </Button>
        </Sheet>
      ) : null}
    </div>
  );
}

/** První spuštění: jediná otázka, která mění, jak appka funguje. Zbytek je v Profilu. */
export function Onboarding() {
  const app = useApp();
  const [answer, setAnswer] = useState<"alone" | "invite" | "join">();
  return (
    <main className="page flex min-h-dvh flex-col justify-center gap-5">
      <h1 className="text-3xl font-bold">Bydlíš s někým, s kým chceš sdílet lednici?</h1>
      <Choice
        label="Sdílení lednice" value={answer} onChange={setAnswer}
        options={[["alone", "Ne, jedu sólo"], ["invite", "Ano, pozvu je"], ["join", "Ano, mám kód"]]}
      />
      {answer === "invite" || answer === "join" ? <div className="rounded-2xl bg-card p-4"><Household only={answer} /></div> : null}
      <Button disabled={!answer} onClick={() => void saveSettings(app, { onboarded: true })}>Pokračovat</Button>
      <p className="text-sm text-muted">Věk, váhu ani cíl vyplňovat nemusíš. Když budeš chtít přesnější doporučení, najdeš to v Profilu.</p>
    </main>
  );
}
