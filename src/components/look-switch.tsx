"use client";

import { chooseLook, currentLook, LOOKS, type Look } from "@/lib/look";

/** Zmenšená obrazovka každé verze, kreslená jejími vlastními barvami. */
const SKETCHES: Record<Look, React.ReactNode> = {
  klasik: (
    <>
      <rect width="60" height="80" fill="#000" />
      <rect x="5" y="7" width="22" height="5" rx="1.5" fill="#fff" />
      {[18, 32, 46].map((y) => <g key={y}><rect x="5" y={y} width="50" height="12" rx="3" fill="#1c1c1f" /><rect x="8" y={y + 3} width="6" height="6" rx="1.5" fill="#55555c" /><rect x="17" y={y + 4.5} width="20" height="3" rx="1" fill="#a0a0a8" /></g>)}
      <rect x="35" y="61" width="20" height="8" rx="3" fill="#74d66c" />
      <path d="M0 73h60" stroke="#333" />
    </>
  ),
  samolepky: (
    <>
      <rect width="60" height="80" fill="#ffd23e" />
      <path d="M5 9h34v9H5zM5 21h24v9H5z" fill="#1b0f2e" />
      <circle cx="17" cy="61" r="11" fill="#ff5a36" stroke="#fff" strokeWidth="2.5" />
      <circle cx="41" cy="58" r="14" fill="#3f9b4c" stroke="#fff" strokeWidth="2.5" />
      <circle cx="30" cy="43" r="8" fill="#ff9ec7" stroke="#fff" strokeWidth="2.5" />
    </>
  ),
  regal: (
    <>
      <rect width="60" height="80" fill="#d5e0dc" />
      <rect x="5" y="6" width="50" height="17" rx="3" fill="#ffd400" />
      {[42, 68].map((y) => <g key={y}><rect y={y} width="60" height="9" fill="#93a5a0" />{[5, 23, 41].map((x) => <g key={x}><rect x={x} y={y + 1.5} width="14" height="6" rx="1" fill="#fff" /><circle cx={x + 7} cy={y - 6} r="5.5" fill={x === 23 ? "#e2553d" : "#3f8f5b"} /></g>)}</g>)}
    </>
  ),
};

/** Zkušební přepínač verzí, stejný ve všech. */
export function LookSwitch() {
  const now = currentLook();
  return (
    <div role="group" aria-label="Vzhled" className="grid grid-cols-3 gap-2">
      {LOOKS.map(([id, name]) => (
        <button
          key={id} type="button" aria-pressed={id === now} onClick={() => id !== now && chooseLook(id)}
          className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-2 pb-2.5 text-center text-[min(0.9375rem,4vw)] font-semibold leading-tight ${id === now ? "border-current" : "border-transparent bg-control"}`}
        >
          <svg viewBox="0 0 60 80" aria-hidden className="w-full max-w-24 rounded-lg">{SKETCHES[id]}</svg>
          {name}
        </button>
      ))}
    </div>
  );
}