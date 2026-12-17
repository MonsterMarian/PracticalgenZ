import { afterEach, expect, it, vi } from "vitest";
import { currentLook, LOOK_SCRIPT, LOOKS } from "@/lib/look";

afterEach(() => vi.unstubAllGlobals());

it("styly z <head> a obrazovky patří vždycky ke stejné verzi, i když uložená volba nedává smysl", () => {
  for (const saved of [...LOOKS.map(([id]) => id), null, "", "smazana-verze"]) {
    const root = { dataset: {} as Record<string, string> };
    vi.stubGlobal("document", { documentElement: root });
    vi.stubGlobal("localStorage", { getItem: () => saved });
    new Function(LOOK_SCRIPT)();
    expect(root.dataset.look).toBe(currentLook());
    expect(currentLook()).toBe(LOOKS.find(([id]) => id === saved)?.[0] ?? LOOKS[0][0]);
  }
});

it("bez přístupu k úložišti naběhne první verze", () => {
  const root = { dataset: {} as Record<string, string> };
  const getItem = () => {
    throw new Error("zakázáno");
  };
  vi.stubGlobal("document", { documentElement: root });
  vi.stubGlobal("localStorage", { getItem });
  new Function(LOOK_SCRIPT)();
  expect([root.dataset.look, currentLook()]).toEqual([LOOKS[0][0], LOOKS[0][0]]);
});