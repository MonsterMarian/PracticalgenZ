import { describe, expect, it } from "vitest";
import { resolve } from "@/lib/foods";
import { packsOf } from "@/lib/fridge";
import type { Product, Stock } from "@/lib/model";
import { understand } from "@/lib/spoken";

const PRODUCTS: Record<string, Product> = {
  sunka: { name: "Šunka od kosti", brand: "Krahulík", food: "sunka", g: 120, n: { kcal: 110 } },
  maslo: { name: "Jihočeské máslo", brand: "Madeta", food: "maslo", g: 250 },
  burak: { name: "Arašídové máslo křupavé", food: "arasidove-maslo", g: 350 },
  gulas: { name: "Hovězí guláš", dish: true, g: 1200, pieces: 4, n: { kcal: 120 } },
};
const home = (entries: [Partial<Stock>, number][]) => packsOf(
  Object.fromEntries(entries.map(([s, g], i) => [`s${i}`, { g, place: "lednice", owner: null, by: "já", at: "2026-12-01T10:00:00.000Z", ...s } as Stock])), {}, PRODUCTS,
);
const FRIDGE = home([[{ food: "vejce" }, 550], [{ product: "maslo" }, 250], [{ product: "sunka" }, 120], [{ product: "gulas" }, 900], [{ food: "mleko-plnotucne" }, 1000], [{ food: "toust" }, 500]]);

const hear = (text: string, packs = FRIDGE) => understand(text, packs, (ref) => resolve(ref, PRODUCTS));
/** „jídlo gramy“, a hvězdička, když to je doma. */
const said = (text: string, packs = FRIDGE) => hear(text, packs).parts.map((p) => `${p.item.name} ${Math.round(p.g * 10) / 10}${p.packs.length ? "*" : ""}`);

describe("jídlo řečí", () => {
  it("rozumí celé větě s vatou kolem a dopočítá plátek z celého balení", () => {
    const heard = hear("no teďka si dělám 3 vejce dám tam třeba tak 1/8 másla namíchám si tam trochu pepře 3 plátky tady té šunky což já nevím jako celkově je tam třeba 8 plátků a tak");
    expect(heard.parts.map((p) => [p.item.name, p.g, p.packs.length])).toEqual([
      ["Vejce", 165, 1], ["Jihočeské máslo", 31, 1], ["Pepř", 0.5, 0], ["Šunka od kosti", 45, 1],
    ]);
    expect(heard.parts[3].pieces).toBe(8);
    expect(heard.unknown).toEqual([]);
  });

  it.each([
    ["dvě vejce a půl rohlíku s máslem", ["Vejce 110*", "Rohlík 22", "Jihočeské máslo 10*"]],
    ["dal jsem si dvě stě padesát gramů hovězího a 100 g rýže", ["Hovězí na guláš 250", "Rýže 100"]],
    ["rýže 100 gramů kuřecí prsa 150 gramů", ["Rýže 100", "Kuřecí prsa 150"]],
    ["dvacet pět deka sýra eidam", ["Eidam 250"]],
    ["dvě lžíce olivového oleje, stroužek česneku a půlku cibule", ["Olej olivový 30", "Česnek 4", "Cibule 50"]],
    ["hrnek mléka a jeden a půl banánu", ["Mléko plnotučné 250*", "Banán 180"]],
    ["jednu porci guláše", ["Hovězí guláš 300*"]],
    ["půl litru mléka", ["Mléko plnotučné 500*"]],
    ["čtvrt kila tvarohu a 2 jablka", ["Tvaroh měkký 250", "Jablko 360"]],
    ["míchaná vajíčka ze 3 vajec bez šunky", ["Vejce 165*"]],
    ["vařené vejce a salát", ["Vejce 55*", "Salát 100"]],
    ["2 chleby se šunkou", ["Toustový chléb 50*", "Šunka od kosti 30*"]],
    ["tuňáka v konzervě", ["Tuňák v konzervě 130"]],
    ["Madeta 20 g", ["Jihočeské máslo 20*"]],
    ["3 z 10 plátků šunky", ["Šunka od kosti 36*"]],
    ["vejce 3, šunka 3 plátky, toust 2 krajíce", ["Vejce 165*", "Šunka od kosti 45*", "Toustový chléb 50*"]],
    ["2 rajčata a káva s mlékem", ["Rajče 200", "Káva černá 250", "Mléko plnotučné 50*"]],
    ["kečup 30 gramů s mlékem 300 ml", ["Kečup 30", "Mléko plnotučné 300*"]],
    ["0,5 l piva a 2 párky s hořčicí", ["Pivo 500", "Párky 100", "Hořčice 15"]],
  ])("„%s“", (text, expected) => expect(said(text)).toEqual(expected));

  it("máslo není arašídové máslo, i když je doma jen to, a sýr je ten, který tam je", () => {
    const packs = home([[{ product: "burak" }, 350], [{ food: "cerstvy-syr" }, 150]]);
    expect(said("20 g másla a 30 g sýra", packs)).toEqual(["Máslo 20", "Čerstvý sýr 30*"]);
  });

  it("co nezná, přizná, a bez jídla si nevymýšlí", () => {
    expect(hear("3 jednohubky a 2 vejce")).toMatchObject({ unknown: ["jednohubky"], parts: [{ g: 110 }] });
    expect(hear("no tak nevím co si dneska dám")).toEqual({ parts: [], unknown: [] });
  });
});
