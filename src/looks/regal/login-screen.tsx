"use client";

import { useState } from "react";
import { Picture } from "@/looks/regal/shelf";
import { Button, Field } from "@/looks/regal/ui";
import { authenticate, PASSWORD_MIN } from "@/lib/account";

const SHELF = ["mleko", "vejce", "banan", "chleb", "eidam"];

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
    <main className="mx-auto flex min-h-dvh w-full max-w-[40rem] flex-col">
      <div className="bg-accent px-5 pt-[calc(2.25rem+var(--safe-top))] text-accent-foreground">
        <h1 className="display text-[clamp(3.5rem,19vw,6rem)] font-black leading-[0.82]">Practic<br />GenZ</h1>
        <p className="mt-4 max-w-72 text-lg font-medium leading-snug">Co máš doma, co z toho uvařit a co dokoupit.</p>
        <ul aria-hidden className="-mx-2 mt-6 flex items-end justify-between">
          {SHELF.map((icon) => <li key={icon}><Picture item={{ name: icon, icon }} className="size-[clamp(3.5rem,18vw,6rem)]" /></li>)}
        </ul>
        <div className="-mx-5 h-3 bg-accent-foreground" />
      </div>

      <div className="flex flex-col gap-5 px-5 pb-[calc(2rem+var(--safe-bottom))] pt-7">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="E-mail"><input name="email" type="email" autoComplete="email" autoCapitalize="none" required className="field" /></Field>
          <Field label="Heslo" hint={signup ? "Dobře si ho ulož. Zapomenuté heslo neobnovíme, e-maily neposíláme." : undefined}>
            <input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={PASSWORD_MIN} required className="field" />
          </Field>
          {signup ? (
            <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" required className="tick" /> Je mi 15 nebo víc</label>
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
        <p className="text-center text-[0.9375rem] text-muted">Máš MicroWins nebo BetterNotes? Platí stejný účet.</p>
      </div>
    </main>
  );
}