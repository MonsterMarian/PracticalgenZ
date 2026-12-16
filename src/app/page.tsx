"use client";

import { useEffect, useState } from "react";
import { CookingPot, Refrigerator, ScanBarcode, ShoppingBasket, Sun } from "lucide-react";
import { useApp } from "@/components/app-context";
import { BACK_EVENT } from "@/components/app-gate";
import { FridgeScreen } from "@/components/fridge-screen";
import { Onboarding } from "@/components/household";
import { ListScreen } from "@/components/list-screen";
import { ProfileScreen } from "@/components/profile-screen";
import { RecipesScreen } from "@/components/recipes-screen";
import { ScanScreen } from "@/components/scan-screen";
import { TodayScreen } from "@/components/today-screen";
import { Toast } from "@/components/ui";
import type { StockNutrient } from "@/lib/nutrition";

const TABS = [
  ["today", "Dnes", Sun], ["fridge", "Lednice", Refrigerator], ["scan", "Skenovat", ScanBarcode],
  ["list", "Nákup", ShoppingBasket], ["recipes", "Recepty", CookingPot],
] as const;
type Tab = (typeof TABS)[number][0] | "profile";

export default function Home() {
  const { state, settings } = useApp();
  const [tab, setTab] = useState<Tab>("today");
  const [fill, setFill] = useState<StockNutrient>();

  useEffect(() => {
    if (tab === "today") return;
    const back = (e: Event) => {
      e.preventDefault();
      setTab("today");
    };
    window.addEventListener(BACK_EVENT, back);
    return () => window.removeEventListener(BACK_EVENT, back);
  }, [tab]);

  const go = (next: Tab) => {
    setTab(next);
    if (next !== "recipes") setFill(undefined);
    window.scrollTo(0, 0);
  };

  if (!settings.onboarded) {
    // Na novém telefonu se nejdřív počká, jestli odpověď nepřijde ze serveru.
    return state.status === "syncing" ? <p className="grid min-h-dvh place-items-center text-muted">Načítám…</p> : <Onboarding />;
  }

  return (
    <>
      {tab === "today" ? (
        <TodayScreen
          onScan={() => go("scan")} onProfile={() => go("profile")}
          onFill={(n) => {
            setFill(n);
            go("recipes");
          }}
        />
      ) : null}
      {tab === "fridge" ? <FridgeScreen onScan={() => go("scan")} /> : null}
      {tab === "scan" ? <ScanScreen /> : null}
      {tab === "list" ? <ListScreen /> : null}
      {tab === "recipes" ? <RecipesScreen fill={fill} onFill={setFill} /> : null}
      {tab === "profile" ? <ProfileScreen onBack={() => go("today")} /> : null}
      <nav aria-label="Hlavní" className="fixed inset-x-0 bottom-0 z-10 border-t bg-background pb-[var(--safe-bottom)]">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map(([id, name, Icon]) => (
            <li key={id} className="flex-1">
              <button
                type="button" aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}
                className={`flex h-18 w-full flex-col items-center justify-center gap-1 text-xs font-medium ${tab === id ? "text-accent" : "text-muted"}`}
              >
                <Icon size={id === "scan" ? 28 : 23} /> {name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <Toast />
    </>
  );
}
