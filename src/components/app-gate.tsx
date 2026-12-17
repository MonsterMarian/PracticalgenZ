"use client";

import { useEffect, useSyncExternalStore } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { AppProvider } from "@/components/app-context";
import { getUser, subscribeUser } from "@/lib/account";
import { startAutoUpdate } from "@/lib/live-update";
import { startStore, useStore } from "@/lib/store";

/** Zpět v Androidu zavře nejdřív otevřený list, pak se vrátí na Dnes a až potom appku opustí. */
export const BACK_EVENT = "practicalgenz:back";

/** Bez účtu se dál nejde, stejně jako v MicroWins. */
export function AppGate({ login, children }: { login: React.ReactNode; children: React.ReactNode }) {
  // `undefined` = statický export, kde se ještě neví, kdo je přihlášený.
  const user = useSyncExternalStore(subscribeUser, getUser, () => undefined);
  const state = useStore();

  useEffect(startStore, []);
  // Otevřený list je rozdělaná práce, aktualizace počká.
  useEffect(() => startAutoUpdate(() => document.querySelector("dialog[open]") !== null), []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = App.addListener("backButton", () => {
      const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
      if (dialog) dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
      else if (window.dispatchEvent(new Event(BACK_EVENT, { cancelable: true }))) void App.exitApp();
    });
    return () => void handle.then((h) => h.remove());
  }, []);

  if (user === undefined) return null;
  if (!user) return login;
  return state ? <AppProvider key={state.uid} state={state}>{children}</AppProvider> : null;
}
