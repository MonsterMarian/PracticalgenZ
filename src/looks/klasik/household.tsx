"use client";

import { useMemo, useState } from "react";
import { Check, Copy, House, KeyRound, Users, type LucideIcon } from "lucide-react";
import { stockChange } from "@/components/app-actions";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { COLORS, START } from "@/components/choices";
import { Tile } from "@/looks/klasik/food";
import { PictureGrid } from "@/looks/klasik/item-parts";
import { Avatar, Button, Choice, Field, Group, HoldButton, IconButton, Sheet, Toast } from "@/looks/klasik/ui";
import { thud, tick } from "@/lib/feel";
import { defaultExpiry } from "@/lib/fridge";
import { foodRef, type Ref } from "@/lib/model";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, matchRecipe } from "@/lib/recipes";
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

      {only === "join" ? null : invite ? (
        <div className="rounded-2xl bg-accent-soft p-4">
          <p className="text-[0.9375rem] font-medium">Kód pro spolubydlící</p>
          <p className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-[0.15em] select-text">{invite}<IconButton label="Zkopírovat kód" className="tracking-normal text-accent" onClick={() => void navigator.clipboard.writeText(invite).then(() => notify("Kód je zkopírovaný."), () => notify("Zkopírovat se nepovedlo, opiš ho."))}><Copy size={20} /></IconButton></p>
          <p className="mt-2 text-[0.9375rem] leading-snug">Platí 48 hodin. Kdo ho zadá, vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví neuvidí.</p>
        </div>
      ) : (
        <Button busy={busy && !code} disabled={!named} onClick={() => void run(async () => setInvite(await createInvite(nick.trim(), color)))}>Vytvořit kód pro spolubydlící</Button>
      )}

      {only === "invite" ? null : (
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
      )}
      {problem}
      {app.shared && !only ? <Button look="danger" onClick={() => setConfirm("leave")}>Odejít z domácnosti</Button> : null}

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

const STEPS = ["home", "stock", "done"] as const;
const ANSWERS: [id: "alone" | "invite" | "join", name: string, note: string, icon: LucideIcon][] = [
  ["alone", "S nikým", "Všechno je moje.", House], ["invite", "Se spolubydlícími", "Pošlu jim kód.", Users], ["join", "Už mám kód", "Přidám se k ostatním.", KeyRound],
];

/** První spuštění: s kým bydlíš, co máš doma a hned první užitek. */
export function Onboarding() {
  const app = useApp();
  const [step, setStep] = useState<(typeof STEPS)[number]>("home");
  const [answer, setAnswer] = useState<(typeof ANSWERS)[number][0]>();
  const [picked, setPicked] = useState<Ref[]>([]);
  const items = START.flatMap(([id]) => app.item(foodRef(id)) ?? []);
  const matched = useMemo(() => (step === "done" ? Object.entries(RECIPE_BOOK).map(([id, r]) => matchRecipe(id, r, app.pantry)).sort(byUsefulness) : []), [step, app.pantry]);
  const ready = matched.filter((m) => m.group === 0);
  const offer = (ready.length ? ready : matched.filter((m) => m.group === 1)).slice(0, 3);
  const go = (next: typeof step) => {
    window.scrollTo({ top: 0 });
    setStep(next);
  };
  const fill = () => {
    commit(START.flatMap(([id, g]) => {
      const item = app.item(foodRef(id));
      return item && picked.includes(item.ref) ? [stockChange(app, item, g, item.place, false, undefined, defaultExpiry(item, item.place))] : [];
    }));
    thud();
    go("done");
  };
  const head = (title: string, note?: string) => <div><h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">{title}</h1>{note ? <p className="mt-1.5 leading-snug text-muted">{note}</p> : null}</div>;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[42rem] flex-col gap-6 px-4 pb-[calc(1rem+var(--safe-bottom))] pt-[calc(1.25rem+var(--safe-top))]">
      <div role="progressbar" aria-label="Postup" aria-valuenow={STEPS.indexOf(step) + 1} aria-valuemax={STEPS.length} className="flex gap-1.5">
        {STEPS.map((s, i) => <span key={s} className={`h-1 flex-1 rounded-full transition-colors ${i <= STEPS.indexOf(step) ? "bg-accent" : "bg-rail"}`} />)}
      </div>
      {step === "home" ? (
        <>
          {head("S kým sdílíš lednici?")}
          <div role="group" aria-label="S kým sdílíš lednici" className="flex flex-col gap-2">
            {ANSWERS.map(([id, name, note, Icon]) => (
              <button
                key={id} type="button" aria-pressed={answer === id}
                onClick={() => {
                  tick();
                  setAnswer(id);
                }}
                className={`press flex min-h-18 items-center gap-4 rounded-2xl border px-4 text-left ${answer === id ? "border-accent bg-accent-soft" : "bg-card"}`}
              >
                <Icon size={22} className={answer === id ? "text-accent" : "text-muted"} />
                <span><span className="block font-semibold">{name}</span><span className="text-[0.9375rem] text-muted">{note}</span></span>
              </button>
            ))}
          </div>
          {answer === "invite" || answer === "join" ? <Household key={answer} only={answer} /> : null}
          <Button className="mt-auto" disabled={!answer} onClick={() => go("stock")}>Pokračovat</Button>
        </>
      ) : step === "stock" ? (
        <>
          {head("Co máš doma?", "Ťukni na všechno, co tam teď je. Množství odhadnu a kdykoli ho upravíš.")}
          <PictureGrid
            items={items} picked={(ref) => picked.includes(ref)}
            onPick={(ref) => {
              tick();
              setPicked((old) => (old.includes(ref) ? old.filter((r) => r !== ref) : [...old, ref]));
            }}
          />
          <div className="sticky bottom-0 -mx-4 -mb-[calc(1rem+var(--safe-bottom))] mt-auto flex border-t bg-background px-4 pb-[calc(1rem+var(--safe-bottom))] pt-3">
            {picked.length ? <Button className="flex-1" onClick={fill}>Tohle mám doma ({picked.length})</Button> : <Button look="soft" className="flex-1" onClick={() => go("done")}>Teď ne, naskenuju to</Button>}
          </div>
        </>
      ) : (
        <>
          {offer.length
            ? head(ready.length ? "Z toho už něco uvaříš" : "Skoro uvařeno", ready.length ? "Na tohle máš doma všechno." : "Na tohle chybí jen jedna nebo dvě věci.")
            : head("Hotovo", picked.length ? "Na celý recept to zatím nestačí. V Receptech uvidíš, co dokoupit." : "Naskenuj první věc a zásoby se začnou plnit.")}
          {offer.length ? (
            <Group>
              {offer.map((m) => (
                <div key={m.id} className="p-4">
                  <p className="font-semibold leading-snug">{m.recipe.name}</p>
                  <p className="text-sm text-muted">{m.recipe.minutes} min{m.missing.length ? `, chybí ${m.missing.map((x) => x.item.name.toLowerCase()).join(" a ")}` : ""}</p>
                  <div className="mt-3 flex gap-2">{m.needs.filter((x) => !x.staple).slice(0, 5).map((x) => <Tile key={x.food} item={x.item} faded={x.state === "missing"} className="size-12" />)}</div>
                </div>
              ))}
            </Group>
          ) : null}
          <p className="text-[0.9375rem] text-muted">Věk, váhu ani cíl vyplňovat nemusíš. Kdybys chtěl nebo chtěla přesnější doporučení, je to v Nastavení.</p>
          <Button className="mt-auto" onClick={() => void saveSettings(app, { onboarded: true })}>Jdeme na to</Button>
        </>
      )}
      <Toast />
    </main>
  );
}
