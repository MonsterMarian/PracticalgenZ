"use client";

import { useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { stockChange } from "@/components/add-flow";
import { newsChange, saveSettings, useApp } from "@/components/app-context";
import { PictureGrid } from "@/components/item-parts";
import { Bag, Pan } from "@/components/pile";
import { Lettering } from "@/components/sticker";
import { Avatar, Button, Choice, Field, HoldButton, notify, Sheet, Toast } from "@/components/ui";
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

      {only === "join" ? null : invite ? (
        <div className="night -mx-5 px-5 py-6">
          <p className="mb-3 font-semibold">Kód pro spolubydlící</p>
          <div className="select-text"><Lettering text={invite} tall={0.3} /></div>
          <p className="mt-4 leading-snug">Platí 48 hodin. Kdo ho zadá, vidí lednici, seznam a ceny. Tvoje jídlo, váhu ani zdraví neuvidí.</p>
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
  const launches = useRef(new Map<string, DOMRect>());
  const items = START.flatMap(([id]) => app.item(foodRef(id)) ?? []);
  const matched = useMemo(() => (step === "done" ? Object.entries(RECIPE_BOOK).map(([id, r]) => matchRecipe(id, r, app.pantry)).sort(byUsefulness) : []), [step, app.pantry]);
  const ready = matched.filter((m) => m.group === 0);
  const offer = ready.length ? ready : matched.filter((m) => m.group === 1);
  const [best] = offer;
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
  const toggle = (ref: Ref, from?: HTMLElement) => {
    tick();
    if (from) launches.current.set(ref, (from.firstElementChild ?? from).getBoundingClientRect());
    setPicked(picked.includes(ref) ? picked.filter((r) => r !== ref) : [...picked, ref]);
  };
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[34rem] flex-col gap-6 px-5 pb-[calc(1.25rem+var(--safe-bottom))] pt-[calc(1.5rem+var(--safe-top))]">
      {step === "home" ? (
        <>
          <Lettering as="h1" text="S kým sdílíš lednici?" tall={0.3} />
          <div role="group" aria-label="S kým sdílíš lednici" className="flex flex-col gap-2">
            {([["alone", "S nikým", "Všechno je moje."], ["invite", "Se spolubydlícími", "Pošlu jim kód."], ["join", "Už mám kód", "Přidám se k ostatním."]] as const).map(([id, name, note]) => (
              <button
                key={id} type="button" aria-pressed={answer === id}
                onClick={() => {
                  tick();
                  setAnswer(id);
                }}
                className={`press flex min-h-19 flex-col justify-center rounded-full px-8 text-left leading-tight ${answer === id ? "bg-ink text-surface" : "bg-control"}`}
              >
                <span className="text-xl font-bold">{name}</span><span>{note}</span>
              </button>
            ))}
          </div>
          {answer === "invite" || answer === "join" ? <Household key={answer} only={answer} /> : null}
          <Button className="mt-auto" disabled={!answer} onClick={() => go("stock")}>Pokračovat</Button>
        </>
      ) : step === "stock" ? (
        <>
          <div>
            <Lettering as="h1" text="Co máš doma?" tall={0.3} />
            <p className="mt-4 text-lg leading-snug">Ťukni na všechno, co tam teď je. Množství odhadnu a kdykoli ho upravíš.</p>
          </div>
          <PictureGrid items={items} taken={(ref) => picked.includes(ref)} onPick={toggle} />
          <div className="sticky bottom-0 -mx-5 -mb-[calc(1.25rem+var(--safe-bottom))] mt-auto bg-surface px-5 pb-[calc(1.25rem+var(--safe-bottom))] pt-18">
            <Bag height={132} launches={launches} things={items.filter((i) => picked.includes(i.ref)).map((i) => ({ id: i.ref, item: i, label: `Nemám: ${i.name}`, onClick: () => toggle(i.ref) }))} />
            <div className="mt-4 flex">
              {picked.length ? <Button className="flex-1" onClick={fill}>Tohle mám doma ({picked.length})</Button> : <Button look="soft" className="flex-1" onClick={() => go("done")}>Teď ne, naskenuju to</Button>}
            </div>
          </div>
        </>
      ) : (
        <>
          <p className="text-lg font-bold">{ready.length ? "Z toho už něco uvaříš" : best ? "Skoro uvařeno" : "Hotovo"}</p>
          {best ? (
            <>
              <div className="flex justify-center overflow-x-clip"><Pan ware="pan" things={best.needs.filter((x) => !x.staple).slice(0, 8).map((x) => ({ id: x.food, item: x.item, blank: x.state === "missing" }))} className="w-full max-w-80" /></div>
              <Lettering as="h1" text={best.recipe.name} tall={0.3} most={2} />
              <p className="text-lg leading-snug">
                {offer.length > 1 ? `A k tomu ${offer.length - 1} ${offer.length < 6 ? "další" : "dalších"}. ` : ""}
                {ready.length ? "Všechno na to máš doma." : `Chybí jen ${best.missing.map((x) => x.item.name.toLowerCase()).join(" a ")}.`}
              </p>
            </>
          ) : (
            <>
              <Lettering as="h1" text="Máš hotovo" tall={0.3} />
              <p className="text-lg leading-snug">{picked.length ? "Na celý recept to zatím nestačí. V části Uvařit uvidíš, co dokoupit." : "Naskenuj první věc a zásoby se začnou plnit."}</p>
            </>
          )}
          <p>Věk, váhu ani cíl vyplňovat nemusíš. Kdybys chtěl nebo chtěla přesnější doporučení, je to v Profilu.</p>
          <Button className="mt-auto" onClick={() => void saveSettings(app, { onboarded: true })}>Jdeme na to</Button>
        </>
      )}
      <Toast />
    </main>
  );
}