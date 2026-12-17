"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/app-context";
import { AppGate, BACK_EVENT } from "@/components/app-gate";
import { FridgeScreen } from "@/looks/regal/fridge-screen";
import { Onboarding } from "@/looks/regal/household";
import { ListScreen } from "@/looks/regal/list-screen";
import { LoginScreen } from "@/looks/regal/login-screen";
import { ProfileScreen } from "@/looks/regal/profile-screen";
import { RecipesScreen } from "@/looks/regal/recipes-screen";
import { ScanScreen } from "@/looks/regal/scan-screen";
import { TodayScreen } from "@/looks/regal/today-screen";
import { Toast } from "@/looks/regal/ui";
import { tick } from "@/lib/feel";
import type { StockNutrient } from "@/lib/nutrition";

/** Obrys a vnitřní čáry ikony. U vybrané záložky se obrys vyplní. */
const TABS = [
  ["today", "Dnes", "M4 4.500 6.200 3l2 1.500L10.100 3 12 4.500 13.900 3l1.900 1.500L17.800 3 20 4.500v15L17.800 21l-2-1.500L13.900 21 12 19.500 10.100 21l-1.900-1.500L6.200 21 4 19.500Z", "M8 9.500h8M8 14h5"],
  ["fridge", "Lednice", "M8 2.500h8A2.500 2.500 0 0 1 18.500 5v14a2.500 2.500 0 0 1-2.500 2.500H8A2.500 2.500 0 0 1 5.500 19V5A2.500 2.500 0 0 1 8 2.500Z", "M5.500 10h13M9 5.500v1.800M9 13v3.500"],
  ["scan", "Skenovat", "", "M4 5v14M8 5v14M11.500 5v14M16 5v14M20 5v14"],
  ["list", "Nákup", "M3 9.500h18l-1.800 9.200a2.500 2.500 0 0 1-2.400 1.800H7.200a2.500 2.500 0 0 1-2.400-1.800ZM7.500 9.500 10.500 3.500M16.500 9.500l-3-6", "M9.500 13.500v3.500M14.500 13.500v3.500"],
  ["recipes", "Recepty", "M4.500 10h15v7a3.500 3.500 0 0 1-3.500 3.500H8A3.500 3.500 0 0 1 4.500 17ZM2.500 13h2M19.500 13h2M8.500 6.500c-1-1.200 1-1.800 0-3M12 6.500c-1-1.200 1-1.800 0-3M15.500 6.500c-1-1.200 1-1.800 0-3", ""],
] as const;
type Tab = (typeof TABS)[number][0] | "profile";

export default function App() {
  return <AppGate login={<LoginScreen />}><Home /></AppGate>;
}

function Home() {
  const { state, settings } = useApp();
  const [tab, setTab] = useState<Tab>("today");
  const [from, setFrom] = useState<Tab>("today");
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
    if (next !== tab) setFrom(tab);
    setTab(next);
    if (next !== "recipes") setFill(undefined);
    window.scrollTo(0, 0);
  };

  if (!settings.onboarded) {
    // Na novém telefonu se nejdřív počká, jestli odpověď nepřijde ze serveru.
    return state.status === "syncing" ? <p className="grid min-h-dvh place-items-center"><img src="/icon.svg" alt="Načítám…" className="size-24" /></p> : <Onboarding />;
  }
  if (tab === "scan") return <ScanScreen onClose={() => go(from)} />;

  const at = TABS.findIndex(([id]) => id === tab);
  return (
    <>
      {tab === "today" ? (
        <TodayScreen
          onProfile={() => go("profile")} onFridge={() => go("fridge")} onScan={() => go("scan")}
          onFill={(n) => {
            go("recipes");
            setFill(n);
          }}
        />
      ) : null}
      {tab === "fridge" ? <FridgeScreen onScan={() => go("scan")} /> : null}
      {tab === "list" ? <ListScreen /> : null}
      {tab === "recipes" ? <RecipesScreen fill={fill} onFill={setFill} /> : null}
      {tab === "profile" ? <ProfileScreen onBack={() => go("today")} /> : null}
      <nav aria-label="Hlavní" className="fixed inset-x-0 bottom-0 z-10 bg-card pb-[var(--safe-bottom)] shadow-[0_-1px_0_var(--border)]">
        <ul className="relative mx-auto flex h-[var(--nav)] max-w-[40rem]">
          {at >= 0 ? (
            <li aria-hidden className="absolute inset-y-0 left-0 flex w-1/5 justify-center transition-transform duration-500 ease-spring" style={{ transform: `translateX(${at * 100}%)` }}>
              <span className="h-1 w-9 rounded-b-full bg-foreground" />
            </li>
          ) : null}
          {TABS.map(([id, name, body, lines]) => {
            const on = tab === id;
            const scan = id === "scan";
            return (
              <li key={id} className="flex-1">
                <button
                  type="button" aria-current={on ? "page" : undefined} aria-label={scan ? name : undefined}
                  onClick={() => {
                    tick();
                    go(id);
                  }}
                  className={`press flex size-full flex-col items-center justify-center gap-1 text-[0.8125rem] font-bold leading-none ${on || scan ? "" : "text-muted"}`}
                >
                  <span className={scan ? "-mt-7 grid size-17 place-items-center rounded-[1.375rem] bg-accent text-accent-foreground shadow-[inset_0_-4px_0_rgb(20_32_28/0.2),0_0_0_5px_var(--card)]" : ""}>
                    <svg viewBox="0 0 24 24" width={scan ? 34 : 26} height={scan ? 34 : 26} aria-hidden fill="none" stroke="currentColor" strokeWidth={scan ? 2.75 : 2} strokeLinecap={scan ? "butt" : "round"} strokeLinejoin="round">
                      {body ? <path d={body} fill={on ? "currentColor" : "none"} /> : null}
                      <path d={lines} stroke={on && body ? "var(--card)" : "currentColor"} />
                    </svg>
                  </span>
                  {scan ? null : name}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <Toast />
    </>
  );
}