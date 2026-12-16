import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, it } from "vitest";

// Next 15 spouští appku na vlastním přibaleném Reactu. Typy popisují novější, takže chybějící hook projde překladem a spadne až v telefonu.
it("z Reactu se používá jen to, co umí verze přibalená k Nextu", () => {
  const bundled = createRequire(import.meta.url)("next/dist/compiled/react") as Record<string, unknown>;
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  const missing = files.flatMap((file) => {
    const names = /import \{([^}]*)\} from "react"/.exec(readFileSync(`src/${file}`, "utf8"))?.[1].split(",") ?? [];
    return names.map((n) => n.trim()).filter((n) => n && !n.startsWith("type ") && !(n in bundled)).map((n) => `${file}: ${n}`);
  });
  expect(missing).toEqual([]);
});
