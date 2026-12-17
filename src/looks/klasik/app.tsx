"use client";

import { useEffect, useState } from "react";
import { Bell, ChartNoAxesColumn, ChefHat, Refrigerator, ScanLine, Settings, ShoppingCart, type LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-context";
import { AppGate, BACK_EVENT } from "@/components/app-gate";
import { FridgeScreen, NewsSheet } from "@/looks/klasik/fridge-screen";
import { Onboarding } from "@/looks/klasik/household";
import { ListScreen } from "@/looks/klasik/list-screen";
import { LoginScreen } from "@/looks/klasik/login-screen";
import { RecipesScreen, type Wish } from "@/looks/klasik/recipes-screen";
import { ScanScreen } from "@/looks/klasik/scan-screen";
import { SettingsSheet } from "@/looks/klasik/settings";
import { TodayScreen } from "@/looks/klasik/today-screen";
import { IconButton, Toast } from "@/looks/klasik/ui";
import { tick } from "@/lib/feel";

const TABS: [id: string, name: string, icon: LucideIcon][] = [
  ["today", "Přehled", ChartNoAxesColumn],
  ["fridge", "Lednice", Refrigerator],
  ["list", "Nákup", ShoppingCart],
  ["recipes", "Recepty", ChefHat],
];
const START = "today";

/** Zelené Z jako „/_“ v P/_ayer a S/_ave. */
export const Wordmark = () => <span aria-label="Practic GenZ">Practic Gen<span className="text-accent">Z</span></span>;

export default function App() {
  return <AppGate login={<LoginScreen />}><Home /></AppGate>;
}

function Home() {
  const { state, settings, shared } = useApp();
  const [tab, setTab] = useState(START);
  const [over, setOver] = useState<"scan" | "settings" | "news">();
  const [wish, setWish] = useState<Wish>();
  const scanning = over === "scan";

  useEffect(() => {
    if (tab === START && !scanning) return;
    const back = (e: Event) => {
      e.preventDefault();
      if (scanning) setOver(undefined);
      else setTab(START);
    };
    window.addEventListener(BACK_EVENT, back);
    return () => window.removeEventListener(BACK_EVENT, back);
  }, [tab, scanning]);

  const go = (next: string) => {
    setTab(next);
    setWish(undefined);
    window.scrollTo(0, 0);
  };
  const cook = (next: Wish) => {
    go("recipes");
    setWish(next);
  };

  if (!settings.onboarded) {
    // Na novém telefonu se nejdřív počká, jestli odpověď nepřijde ze serveru.
    return state.status === "syncing" ? <p className="grid min-h-dvh place-items-center"><img src="/icon.svg" alt="Načítám…" className="size-20" /></p> : <Onboarding />;
  }
  if (scanning) return <ScanScreen onClose={() => setOver(undefined)} />;

  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background pt-[var(--safe-top)]">
        <div className="mx-auto flex h-[var(--bar)] max-w-[42rem] items-center pl-4 pr-1.5">
          <p className="flex flex-1 items-center gap-2.5 text-lg font-semibold tracking-tight"><img src="/icon.svg" alt="" className="size-8 rounded-lg" /><Wordmark /></p>
          <IconButton label="Skenovat" className="text-muted" onClick={() => setOver("scan")}><ScanLine size={21} /></IconButton>
          {shared || Object.keys(state.news).length ? <IconButton label="Novinky v domácnosti" className="text-muted" onClick={() => setOver("news")}><Bell size={21} /></IconButton> : null}
          <IconButton label="Nastavení" className="text-muted" onClick={() => setOver("settings")}><Settings size={21} /></IconButton>
        </div>
      </header>

      {tab === "fridge" ? <FridgeScreen onScan={() => setOver("scan")} onCook={cook} /> : null}
      {tab === "list" ? <ListScreen /> : null}
      {tab === "recipes" ? <RecipesScreen wish={wish} onWish={setWish} /> : null}
      {tab === "today" ? <TodayScreen onCook={cook} onScan={() => setOver("scan")} /> : null}

      <nav aria-label="Hlavní" className="fixed inset-x-0 bottom-0 z-20 border-t bg-background pb-[var(--safe-bottom)]">
        <ul className="mx-auto flex h-[var(--nav)] max-w-[42rem]">
          {TABS.map(([id, name, Icon]) => {
            const on = tab === id;
            return (
              <li key={id} className="flex-1">
                <button
                  type="button" aria-current={on ? "page" : undefined}
                  onClick={() => {
                    tick();
                    go(id);
                  }}
                  className={`flex size-full flex-col items-center justify-center gap-0.5 text-xs font-medium leading-none transition-colors ${on ? "" : "text-muted"}`}
                >
                  <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 ${on ? "bg-accent-soft text-accent" : ""}`}><Icon size={21} /></span>
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <Toast />
      {over === "settings" ? <SettingsSheet onClose={() => setOver(undefined)} /> : null}
      {over === "news" ? <NewsSheet onClose={() => setOver(undefined)} /> : null}
    </>
  );
}
