"use client";

import { useState } from "react";
import { Pile } from "@/looks/samolepky/pile";
import { Lettering } from "@/looks/samolepky/sticker";
import { Button, Field } from "@/looks/samolepky/ui";
import { authenticate, PASSWORD_MIN } from "@/lib/account";
import { floor } from "@/lib/pile";

const FOOD: [string, number][] = [["pizza", 0.11], ["mleko", 0.07], ["banan", 0.055], ["vejce", 0.065], ["eidam", 0.055], ["rajce", 0.045], ["chleb", 0.08], ["brokolice", 0.055], ["cokolada", 0.04], ["mrkev", 0.04]];

export function LoginScreen() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signup = mode === "signup";

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    setError(await authenticate(mode, String(form.get("email")), String(form.get("password"))));
    setBusy(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[34rem] flex-col">
      <div className="px-5 pt-[calc(1.5rem+var(--safe-top))]">
        <Lettering as="h1" text="Practic GenZ" tall={0.28} />
        <p className="mt-4 text-lg font-semibold leading-snug">Co máš doma, co z toho uvařit a co dokoupit.</p>
      </div>
      {/* Jídlo stojí na horní hraně formuláře. */}
      <div aria-hidden className="relative min-h-52 flex-1">
        <Pile tilts vessel={floor} className="absolute inset-0" things={FOOD.map(([icon, area]) => ({ id: icon, item: { name: icon, icon }, area, label: icon }))} />
      </div>

      <div className="leaf flex flex-col gap-4 px-5 pb-[calc(1.5rem+var(--safe-bottom))] pt-6">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="E-mail"><input name="email" type="email" autoComplete="email" autoCapitalize="none" required className="field" /></Field>
          <Field label="Heslo" hint={signup ? "Dobře si ho ulož. Zapomenuté heslo neobnovíme, e-maily neposíláme." : undefined}>
            <input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={PASSWORD_MIN} required className="field" />
          </Field>
          {signup ? (
            <label className="flex min-h-12 items-center gap-3 text-lg font-bold"><input type="checkbox" required className="tick" /> Je mi 15 nebo víc</label>
          ) : null}
          {error ? <p key={error} role="alert" className="shake font-semibold text-danger">{error}</p> : null}
          <Button type="submit" busy={busy}>{signup ? "Založit účet" : "Přihlásit se"}</Button>
        </form>
        <Button
          look="soft"
          onClick={() => {
            setMode(signup ? "signin" : "signup");
            setError(null);
          }}
        >
          {signup ? "Už účet mám" : "Založit nový účet"}
        </Button>
        <p className="text-center text-muted">Máš MicroWins nebo BetterNotes? Platí stejný účet.</p>
      </div>
    </main>
  );
}