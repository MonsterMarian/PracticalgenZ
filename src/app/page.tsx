"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/app-context";
import { BACK_EVENT } from "@/components/app-gate";
import { FridgeScreen } from "@/components/fridge-screen";
import { Onboarding } from "@/components/household";
import { ListScreen } from "@/components/list-screen";
import { ProfileScreen } from "@/components/profile-screen";
import { RecipesScreen, type Wish } from "@/components/recipes-screen";
import { ScanScreen } from "@/components/scan-screen";
import { TodayScreen } from "@/components/today-screen";
import { Toast } from "@/components/ui";
import { colorAt, COLORS, paint, still, tick } from "@/lib/feel";
import { watchClosely } from "@/lib/store";

type Over = "scan" | "profile";

/** Cesta jídla zleva doprava. Pořadí odpovídá barvám v lib/feel.ts. */
const STOPS = ["Koupit", "Doma", "Uvařit", "Dnes"];
const BUY = 0;
const HOME = 1;
const COOK = 2;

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

export default function Home() {
  const { state, settings } = useApp();
  const [at, setAt] = useState(HOME);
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
  useBack(at === HOME ? undefined : () => go(path.current, HOME));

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
      <RecipesScreen key="cook" wish={wish} onWish={setWish} />,
      <TodayScreen key="day" onCook={cook} />,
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
      <nav ref={nav} aria-label="Hlavní" className="fixed inset-x-0 bottom-[calc(0.875rem+var(--safe-bottom))] z-10 mx-auto flex max-w-[34rem] gap-3 px-4" style={{ "--at": start } as React.CSSProperties}>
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