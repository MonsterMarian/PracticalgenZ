"use client";

import { useState } from "react";
import { authenticate, PASSWORD_MIN } from "@/lib/account";

const INPUT = "h-12 w-full rounded-xl border bg-card px-4 text-base";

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
    <main className="page flex min-h-dvh flex-col justify-center gap-8">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Practic GenZ</h1>
        <p className="mt-3 text-lg text-muted">Co máš doma, co z toho uvařit a co dokoupit.</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          E-mail
          <input name="email" type="email" autoComplete="email" autoCapitalize="none" required className={INPUT} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Heslo
          <input
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={PASSWORD_MIN}
            required
            className={INPUT}
          />
        </label>
        {signup ? (
          <>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" required className="size-5 accent-accent" />
              Je mi 15 nebo víc
            </label>
            <p className="text-sm text-muted">Heslo si dobře ulož. Zapomenuté si sám ani sama neobnovíš, e-maily neposíláme.</p>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="h-12 rounded-xl bg-accent font-semibold text-accent-foreground disabled:opacity-60"
        >
          {busy ? "Moment…" : signup ? "Založit účet" : "Přihlásit se"}
        </button>
      </form>

      <div className="text-sm text-muted">
        <p>Máš MicroWins nebo BetterNotes? Platí stejný účet.</p>
        <button
          type="button"
          onClick={() => {
            setMode(signup ? "signin" : "signup");
            setError(null);
          }}
          className="min-h-11 font-medium text-foreground underline underline-offset-4"
        >
          {signup ? "Už účet mám" : "Založit nový účet"}
        </button>
      </div>
    </main>
  );
}
