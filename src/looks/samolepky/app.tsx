"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/app-context";
import { AppGate, BACK_EVENT } from "@/components/app-gate";
import { FridgeScreen } from "@/looks/samolepky/fridge-screen";
import { Onboarding } from "@/looks/samolepky/household";
import { ListScreen } from "@/looks/samolepky/list-screen";
import { LoginScreen } from "@/looks/samolepky/login-screen";
import { ProfileScreen } from "@/looks/samolepky/profile-screen";
import { RecipesScreen, type Wish } from "@/looks/samolepky/recipes-screen";
import { ScanScreen } from "@/looks/samolepky/scan-screen";
import { TodayScreen } from "@/looks/samolepky/today-screen";
import { Toast } from "@/looks/samolepky/ui";
import { colorAt, COLORS, paint, still, tick } from "@/lib/feel";
import { watchClosely } from "@/lib/store";

type Over = "scan" | "profile";

/** Cesta jídla zleva doprava, recepty až na konci. Pořadí odpovídá barvám v lib/feel.ts. */
const STOPS = ["Koupit", "Doma", "Dnes", "Uvařit"];
const BUY = 0;
const DAY = 2;
const COOK = 3;

const go = (path: HTMLElement | null, stop: number) => path?.scrollTo({ left: stop * path.clientWidth, behavior: still() ? "instant" : "smooth" });

/** Tlačítko Zpět v Androidu. Bez `back` appku opustí. */
function useBack(back: (() => void) | undefined): void {
  useEffect(() => {
    if (!back) return;
    const listen = (e: Event) => {
      e.preventDefault();
      back();
    };
    window.addEventListener(BACK_EVENT, listen);
    return () => window.removeEventListener(BACK_EVENT, listen);
  }, [back]);
}

export default function App() {
  return <AppGate login={<LoginScreen />}><Home /></AppGate>;
}

function Home() {
  const { state, settings } = useApp();
  const [at, setAt] = useState(DAY);
  const [over, setOver] = useState<Over>();
  const close = () => setOver(undefined);
  useBack(over ? close : undefined);

  if (!settings.onboarded) {
    // Na novém telefonu se nejdřív počká, jestli odpověď nepřijde ze serveru.
    return state.status === "syncing" ? <p className="grid min-h-dvh place-items-center"><img src="/icon.svg" alt="Načítám…" className="size-28" /></p> : <Onboarding />;
  }
  if (over === "scan") return <ScanScreen color={COLORS[at]} onClose={close} />;
  if (over === "profile") return <ProfileScreen onBack={close} />;
  return <Path at={at} onStop={setAt} onOpen={setOver} />;
}

function Path({ at, onStop, onOpen }: { at: number; onStop: (stop: number) => void; onOpen: (over: Over) => void }) {
  const [wish, setWish] = useState<Wish>();
  const [start] = useState(at);
  const path = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  useBack(at === DAY ? undefined : () => go(path.current, DAY));

  useLayoutEffect(() => {
    paint(COLORS[start]);
    if (path.current) path.current.scrollLeft = start * path.current.clientWidth;
  }, [start]);
  useEffect(() => (at === BUY ? watchClosely() : undefined), [at]);

  // Přejezd mění jen lištu dole, obsah míst na něm nezávisí.
  const places = useMemo(() => {
    const cook = (next: Wish) => {
      setWish(next);
      go(path.current, COOK);
    };
    return [
      <ListScreen key="buy" />,
      <FridgeScreen key="home" onScan={() => onOpen("scan")} onProfile={() => onOpen("profile")} onCook={cook} />,
      <TodayScreen key="day" onCook={cook} onScan={() => onOpen("scan")} />,
      <RecipesScreen key="cook" wish={wish} onWish={setWish} />,
    ];
  }, [wish, onOpen]);
  return (
    <>
      <div
        ref={path} className="path"
        onScroll={(e) => {
          const { currentTarget: el } = e;
          if (e.target !== el) return;
          const exact = Math.min(STOPS.length - 1, Math.max(0, el.scrollLeft / el.clientWidth));
          const color = colorAt(exact);
          el.style.background = color;
          nav.current?.style.setProperty("--field", color);
          nav.current?.style.setProperty("--at", String(exact));
          const stop = Math.round(exact);
          if (stop === at) return;
          tick();
          onStop(stop);
        }}
      >
        {places.map((place, i) => (
          <section key={place.key} aria-label={STOPS[i]} inert={i !== at} className="place" style={{ "--field": `var(--${COLORS[i]})` } as React.CSSProperties}>{place}</section>
        ))}
      </div>
      <nav ref={nav} aria-label="Hlavní" className="fixed inset-x-0 bottom-[calc(0.875rem+var(--safe-bottom))] z-10 mx-auto flex max-w-[34rem] gap-3 px-4 before:fixed before:inset-x-0 before:bottom-0 before:h-(--safe-bottom) before:bg-field" style={{ "--at": start } as React.CSSProperties}>
        <ul className="relative flex h-[min(4rem,18vw)] flex-1 rounded-full bg-ink p-1.5 text-field shadow-[0_0_0_5px_var(--field)]">
          <li aria-hidden className="stop-mark" />
          {STOPS.map((name, i) => (
            <li key={name} className="stop display" style={{ "--i": i } as React.CSSProperties} aria-current={i === at ? "page" : undefined}>
              <button type="button" aria-current={i === at ? "page" : undefined} onClick={() => go(path.current, i)} className="grid size-full place-items-center rounded-full">{name}</button>
            </li>
          ))}
        </ul>
        <button type="button" aria-label="Skenovat" onClick={() => onOpen("scan")} className="press grid size-[min(4rem,18vw)] shrink-0 place-items-center rounded-full bg-paper text-paper-ink shadow-[0_0_0_5px_var(--field)]">
          <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden stroke="currentColor"><path d="M4 4.500v15M11 4.500v15M20 4.500v15" strokeWidth="3" /><path d="M7.500 4.500v15M14.500 4.500v15M17 4.500v15" strokeWidth="1.500" /></svg>
        </button>
      </nav>
      <Toast />
    </>
  );
}