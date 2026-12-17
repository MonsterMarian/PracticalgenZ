"use client";

import { useState } from "react";
import { Wordmark } from "@/looks/klasik/app";
import { Button, Field } from "@/looks/klasik/ui";
import { authenticate, PASSWORD_MIN } from "@/lib/account";

const MODES = [["signin", "Přihlášení"], ["signup", "Založit nový účet"]] as const;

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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-7 px-5 pb-[calc(1.5rem+var(--safe-bottom))] pt-[calc(1.5rem+var(--safe-top))]">
      <div className="flex flex-col items-center text-center">
        <img src="/icon.svg" alt="" className="size-20 rounded-[1.25rem]" />
        <h1 className="mt-4 text-3xl font-bold tracking-tight"><Wordmark /></h1>
        <p className="mt-1.5 text-balance text-muted">Co máš doma, co z toho uvařit a co dokoupit.</p>
      </div>
      <div className="card p-5">
        <div className="-mx-5 -mt-2 mb-5 flex border-b px-5">
          {MODES.map(([id, name]) => (
            <button
              key={id} type="button" aria-pressed={mode === id}
              className={`-mb-px min-h-12 flex-1 border-b-2 text-[0.9375rem] transition-colors ${mode === id ? "border-accent font-semibold" : "border-transparent text-muted"}`}
              onClick={() => {
                setMode(id);
                setError(null);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="E-mail"><input name="email" type="email" autoComplete="email" autoCapitalize="none" required className="field" /></Field>
          <Field label="Heslo" hint={signup ? "Dobře si ho ulož. Zapomenuté heslo neobnovíme, e-maily neposíláme." : undefined}>
            <input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={PASSWORD_MIN} required className="field" />
          </Field>
          {signup ? <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" required className="tick" /> Je mi 15 nebo víc</label> : null}
          {error ? <p key={error} role="alert" className="shake text-[0.9375rem] font-medium text-danger">{error}</p> : null}
          <Button type="submit" busy={busy}>{signup ? "Založit účet" : "Přihlásit se"}</Button>
        </form>
      </div>
      <p className="text-center text-sm text-muted">Máš MicroWins nebo BetterNotes? Platí stejný účet.</p>
    </main>
  );
}
