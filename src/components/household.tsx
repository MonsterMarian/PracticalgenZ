"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { stockChange } from "@/components/add-flow";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { PictureGrid } from "@/components/item-parts";
import { Barcode, Picture } from "@/components/shelf";
import { Button, Choice, Field, HoldButton, notify, Sheet, Toast } from "@/components/ui";
import { thud, tick } from "@/lib/feel";
import { defaultExpiry } from "@/lib/fridge";
import { foodRef, type Ref } from "@/lib/model";
import { RECIPE_BOOK } from "@/lib/recipe-book";
import { byUsefulness, matchRecipe } from "@/lib/recipes";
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
  return { busy, run, problem: error ? <p role="alert" className="shake font-semibold text-danger">{error}</p> : null };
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

      {only === "join" ? null : invite ? (
        <div className="rounded-md bg-accent px-4 py-5 text-center text-accent-foreground">
          <p className="font-semibold">Kód pro spolubydlící</p>
          <p className="display mt-2 select-text text-6xl font-black leading-none tracking-[0.08em]">{invite}</p>
          <p className="mt-3 text-[0.9375rem] leading-snug">Platí 48 hodin. Kdo ho zadá, vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví neuvidí.</p>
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

/** Co mívá doma skoro každý, a kolik gramů se toho běžně kupuje. */
const START: [string, number][] = [
  ["mleko", 1000], ["vejce", 550], ["chleb", 500], ["maslo", 250], ["eidam", 200], ["jogurt", 150], ["sunka", 100], ["kureci-prsa", 500],
  ["testoviny", 500], ["ryze", 500], ["brambory", 1000], ["cibule", 500], ["cesnek", 60], ["rajce", 400], ["okurka", 300], ["paprika", 300],
  ["mrkev", 500], ["banan", 600], ["jablko", 750], ["tunak", 150], ["cocka", 500], ["rajcata-konzerva", 400], ["vlocky", 500], ["mrazena-zelenina", 400],
];

/** První spuštění: s kým bydlíš, co máš doma a hned první užitek. */
export function Onboarding() {
  const app = useApp();
  const [step, setStep] = useState<"home" | "stock" | "done">("home");
  const [answer, setAnswer] = useState<"alone" | "invite" | "join">();
  const [picked, setPicked] = useState<Ref[]>([]);
  const items = START.flatMap(([id]) => app.item(foodRef(id)) ?? []);
  const matched = useMemo(() => (step === "done" ? Object.entries(RECIPE_BOOK).map(([id, r]) => matchRecipe(id, r, app.pantry)).sort(byUsefulness) : []), [step, app.pantry]);
  const ready = matched.filter((m) => m.group === 0);
  const offer = ready.length ? ready : matched.filter((m) => m.group === 1);
  const fill = () => {
    commit(START.flatMap(([id, g]) => {
      const item = app.item(foodRef(id));
      return item && picked.includes(item.ref) ? [stockChange(app, item, g, item.place, false, undefined, defaultExpiry(item, item.place))] : [];
    }));
    thud();
    setStep("done");
  };
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[40rem] flex-col gap-6 px-5 pb-[calc(1.25rem+var(--safe-bottom))] pt-[calc(1.5rem+var(--safe-top))]">
      <Barcode intro share={step === "home" ? 0.3 : step === "stock" ? 0.65 : 1} label={step === "home" ? "Krok 1 ze 3" : step === "stock" ? "Krok 2 ze 3" : "Hotovo"} className="h-9" />

      {step === "home" ? (
        <>
          <h1 className="display text-[clamp(2.75rem,13vw,4rem)] leading-[0.92] text-balance">S kým sdílíš lednici?</h1>
          <div role="group" aria-label="S kým sdílíš lednici" className="flex flex-col gap-3">
            {([["alone", "S nikým", "Všechno je moje."], ["invite", "Se spolubydlícími", "Pošlu jim kód."], ["join", "Už mám kód", "Přidám se k ostatním."]] as const).map(([id, name, note]) => (
              <button
                key={id} type="button" aria-pressed={answer === id}
                onClick={() => {
                  tick();
                  setAnswer(id);
                }}
                className={`press flex min-h-18 flex-col justify-center rounded-2xl px-5 text-left ${answer === id ? "bg-foreground text-background" : "bg-card"}`}
              >
                <span className="text-lg font-bold">{name}</span><span className={answer === id ? "" : "text-muted"}>{note}</span>
              </button>
            ))}
          </div>
          {answer === "invite" || answer === "join" ? <div className="card p-5"><Household key={answer} only={answer} /></div> : null}
          <Button className="mt-auto" disabled={!answer} onClick={() => setStep("stock")}>Pokračovat</Button>
        </>
      ) : step === "stock" ? (
        <>
          <div>
            <h1 className="display text-[clamp(2.75rem,13vw,4rem)] leading-[0.92]">Co máš doma?</h1>
            <p className="mt-3 text-muted">Klepni na všechno, co tam teď je. Množství odhadnu a kdykoli ho upravíš.</p>
          </div>
          <PictureGrid
            items={items} badge={(ref) => (picked.includes(ref) ? <Check size={18} strokeWidth={4} aria-label="Mám" /> : null)}
            onPick={(ref) => {
              tick();
              setPicked(picked.includes(ref) ? picked.filter((r) => r !== ref) : [...picked, ref]);
            }}
          />
          <div className="sticky bottom-0 mt-auto flex gap-3 bg-background pb-[calc(1.25rem+var(--safe-bottom))] pt-3 -mb-[calc(1.25rem+var(--safe-bottom))]">
            {picked.length ? <Button className="flex-1" onClick={fill}>Dát do lednice ({picked.length})</Button> : <Button look="soft" className="flex-1" onClick={() => setStep("done")}>Teď ne, naskenuju to</Button>}
          </div>
        </>
      ) : (
        <>
          <h1 className="display text-[clamp(2.75rem,13vw,4rem)] leading-[0.92] text-balance">
            {ready.length ? "Z toho už něco uvaříš" : offer.length ? "Skoro uvařeno" : "Máš hotovo"}
          </h1>
          {picked.length ? (
            <ul aria-hidden className="-mx-5 flex flex-wrap items-end justify-center gap-x-1 border-b-8 border-foreground px-4">
              {items.filter((i) => picked.includes(i.ref)).slice(0, 8).map((i, n) => (
                <li key={i.ref} className="animate-[drop-in_0.5s_var(--snap)_backwards]" style={{ animationDelay: `${n * 70}ms` }}><Picture item={i} className="size-20" /></li>
              ))}
            </ul>
          ) : null}
          {offer.length ? (
            <div>
              <p className="flex items-end gap-3">
                <span className="display text-[7rem] font-black leading-[0.75]">{offer.length}</span>
                <span className="pb-0.5 text-lg font-semibold leading-tight">{offer.length === 1 ? "recept" : offer.length < 5 ? "recepty" : "receptů"}<br />{ready.length ? "zvládneš bez nákupu" : "chce už jen jednu nebo dvě věci"}</span>
              </p>
              <p className="mt-5 text-lg">Třeba {offer.slice(0, 3).map((m) => m.recipe.name.toLowerCase()).join(", ")}.</p>
            </div>
          ) : (
            <p className="text-lg">{picked.length ? "Na celý recept to zatím nestačí. V Receptech uvidíš, co dokoupit." : "Naskenuj první věc a lednice se začne plnit."}</p>
          )}
          <p className="text-muted">Věk, váhu ani cíl vyplňovat nemusíš. Kdybys chtěl nebo chtěla přesnější doporučení, je to v Profilu.</p>
          <Button className="mt-auto" onClick={() => void saveSettings(app, { onboarded: true })}>Jdeme na to</Button>
        </>
      )}
      <Toast />
    </main>
  );
}