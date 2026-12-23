/**
 * Nakreslí obrázky potravin do public/food/<id>.svg. Spuštění: npm run food:art
 * Každá potravina ve foods.json musí mít kresbu tady, hlídá to test.
 *
 * Pravidla kresby: plátno 100 × 100, věc stojí na čáře y = 95, světlo zleva shora, stín vpravo.
 * Bílý okraj samolepky se dopočítá z obrysu. Rozměry kreseb jdou do src/lib/food-art.json pro hromadu.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join("public", "food");

// --- nářadí ----------------------------------------------------------------------------------

let clips = 0;
const shape = (d, fill, more = "") => `<path d="${d}" fill="${fill}"${more}/>`;
const line = (d, stroke, w = 3, more = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const oval = (x, y, rx, ry, fill, turn = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ""}/>`;
const at = (x, y, body, scale = 1, turn = 0) =>
  `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ""}${scale === 1 ? "" : ` scale(${scale})`}">${body}</g>`;
const ball = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const box = (x, y, w, h, r = 0) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}Z`;
const inside = (d, body) => {
  const id = `c${clips++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
};
/** Těleso se stínem na pravé spodní hraně. */
const solid = (d, base, dark, body = "", dx = -6, dy = -3) =>
  inside(d, `${shape(d, dark)}${shape(d, base, ` transform="translate(${dx} ${dy})"`)}${body}`);
const shine = (d, o = 0.45) => shape(d, "#fff", ` opacity="${o}"`);
const gleam = (x, y, rx, ry, turn = 20, o = 0.45) => `<g opacity="${o}">${oval(x, y, rx, ry, "#fff", turn)}</g>`;
const dusk = (d, o = 0.16) => shape(d, "#0B1F1A", ` opacity="${o}"`);
const many = (points, draw) => points.map(([x, y, ...rest]) => draw(x, y, ...rest)).join("");

const GREEN = ["#4CAF50", "#2F8438"];
const LEAF = ["#5DBB4E", "#3A8F36"];
const PAPER = "#F8FBF9";
const PAPER_DARK = "#D3DEE0";

// --- motivy na obaly (střed v 0,0, velikost zhruba 24) -----------------------------------------

const M = {
  drop: (c) => shape("M0 -13C7 -4 10 1 10 5A10 10 0 0 1 -10 5C-10 1 -7 -4 0 -13Z", c),
  leaf: (c = LEAF[0], v = LEAF[1]) => shape("M-11 9C-13 -6 -2 -13 12 -12C13 2 5 12 -11 9Z", c) + line("M-9 8L5 -6", v, 1.8),
  wheat: (c = "#C98A1B") =>
    line("M0 14V-8", c, 2) + many([[-5, -6, 28], [5, -6, -28], [-5, 1, 28], [5, 1, -28], [-5, 8, 28], [5, 8, -28]], (x, y, t) => oval(x, y, 2.9, 5.2, c, -t)) + oval(0, -13, 2.9, 5.2, c),
  grains: (c, rx = 2, ry = 4) =>
    many([[-8, -6, 20], [0, -9, 70], [8, -5, -30], [-10, 2, -50], [-2, 0, 10], [6, 3, 60], [-6, 9, 80], [3, 10, -20], [11, 9, 20]], (x, y, t) => oval(x, y, rx, ry, c, t)),
  dots: (c, r = 2.6) => many([[-8, -6], [0, -9], [8, -5], [-10, 2], [-2, 0], [6, 3], [-6, 9], [3, 10], [11, 9]], (x, y) => dot(x, y, r, c)),
  tomato: () => solid(ball(0, 2, 11, 10), "#E5382A", "#B5241A", "", -3, -2) + shape("M0 -6L-7 -9L-3 -4L-6 0L0 -3L6 0L3 -4L7 -9Z", GREEN[1]),
  bean: (c, d) => many([[-6, -4, -20], [6, -1, 30], [-2, 8, 5]], (x, y, t) => at(x, y, solid("M-8 0C-8 -6 -2 -6 1 -4C4 -2 8 -4 8 1C8 6 2 7 -2 6C-6 5 -8 4 -8 0Z", c, d, "", -2, -1), 0.95, t)),
  pea: () => many([[-6, -5], [6, -4], [0, 5], [-10, 6], [10, 7]], (x, y) => solid(ball(x, y, 5.4), "#7CC63B", "#55962A", "", -2, -1.5)),
  corn: () => many([[-7, -6], [0, -8], [7, -6], [-9, 1], [-2, 0], [5, 1], [-5, 7], [3, 8], [10, 7]], (x, y) => oval(x, y, 3.8, 4.4, "#FFC928")),
  fish: (c, d) => shape("M-14 0C-8 -9 4 -9 9 0C4 9 -8 9 -14 0Z", c) + shape("M7 0L15 -7V7Z", d) + dot(-8, -1.5, 1.5, "#16201C"),
  strawberry: () =>
    solid("M0 13C-8 10 -11 1 -10 -4C-8 -8 8 -8 10 -4C11 1 8 10 0 13Z", "#E8352E", "#B92420", many([[-4, -1], [3, 0], [-2, 5], [4, 6]], (x, y) => oval(x, y, 0.9, 1.4, "#FFE0A8")), -3, -1) +
    shape("M0 -5L-8 -8L-3 -10L0 -13L3 -10L8 -8Z", GREEN[0]),
  coconut: () => dot(0, 0, 12, "#7B4A2B") + dot(-1, 0, 9.5, "#FFFDF8") + gleam(-3, -3, 3, 5, 30, 0.9) + dot(1, 1, 5, "#EAF1EE"),
  cow: (c = "#2B3A36") => oval(-6, -4, 7, 5, c, 20) + oval(7, 5, 6, 4, c, -15) + oval(8, -8, 3, 2.4, c) + oval(-7, 8, 3.4, 2.4, c),
  coffee: () => oval(0, 0, 8.5, 12, "#6B3F22", 24) + line("M4 -10C-5 -4 5 3 -4 10", "#3E2212", 2),
  heart: (c) => shape("M0 11C-14 1 -11 -10 -4 -9C-1 -9 0 -6 0 -5C0 -6 1 -9 4 -9C11 -10 14 1 0 11Z", c),
  bolt: (c) => shape("M3 -14L-9 3H-1L-4 14L9 -4H1Z", c),
  sun: (c) => dot(0, 0, 6, c) + many([[0], [45], [90], [135], [180], [225], [270], [315]], (t) => `<g transform="rotate(${t})">${line("M0 -9V-12.5", c, 2.6)}</g>`),
  wave: (c) => line("M-12 -4C-7 -9 -5 1 0 -4S7 1 12 -4", c, 3) + line("M-12 5C-7 0 -5 10 0 5S7 10 12 5", c, 3),
};

// --- obaly -------------------------------------------------------------------------------------

const carton = (color, dark, motif, cap = color) =>
  shape("M62 35H76V95H62Z", PAPER_DARK) + shape("M62 35L67 19L76 35Z", "#BFCDD0") +
  shape("M24 35H62V95H24Z", PAPER) + shape("M24 35L29 19H67L62 35Z", "#E6EDEE") +
  shape(box(29, 10, 38, 10, 2), color) + shape(box(60, 10, 7, 10, 2), dark) +
  shape("M24 76C34 70 48 82 62 75V95H24Z", color) + shape("M62 75C67 72 71 73 76 76V95H62Z", dark) +
  solid(ball(46, 27, 6.5, 4), cap, dark, "", -2, -1) + at(43, 56, motif) + shine("M27 38H30V70H27Z", 0.7);

const paperBag = (color, dark, label, motif) =>
  solid("M25 26C26 50 24 74 21 92Q21 95 24 95H76Q79 95 79 92C76 74 74 50 75 26Z", color, dark, "", -9, 0) +
  solid(box(25, 14, 50, 14, 2), color, dark, dusk("M25 24H75V28H25Z", 0.18), -9, 0) +
  line("M30 19H70", dark, 1.6, ' stroke-dasharray="3 3.4"') +
  shape(box(30, 44, 38, 38, 5), label) + at(49, 63, motif) + shine("M27 32H30C30 52 28 74 26 88H24C26 70 27 50 27 32Z", 0.3);

const pouch = (color, dark, motif, window = "#FFF6E0") =>
  solid("M22 20Q22 16 26 16H74Q78 16 78 20C75 44 76 72 80 91Q80 95 76 95H24Q20 95 20 91C24 72 25 44 22 20Z", color, dark, "", -8, 0) +
  dusk("M22 26H78V28H22Z", 0.22) + dot(50, 62, 20, window) + inside(ball(50, 62, 20), at(50, 62, motif, 1.25)) +
  shine("M25 31H29C30 52 28 74 26 90H23C26 70 27 50 25 31Z", 0.32);

const tin = (color, dark, motif, top = 40) =>
  solid(`M24 ${top}V88C24 97 76 97 76 88V${top}Z`, "#D5DEE0", "#A9B7BA", "", -9, 0) +
  solid(`M24 ${top + 7}C24 ${top + 14} 76 ${top + 14} 76 ${top + 7}V85C76 93 24 93 24 85Z`, color, dark, "", -10, 0) +
  oval(50, top, 26, 6.5, "#EEF3F4") + oval(50, top, 21, 4.6, "#BECACC") + at(48, (top + 100) / 2 + 2, motif) +
  shine(`M28 ${top + 12}L32 ${top + 13}V88L28 87Z`, 0.4);

const jar = (content, dark, lid, lidDark, body = "") =>
  shape("M28 40Q24 44 24 52V86Q24 95 33 95H67Q76 95 76 86V52Q76 44 72 40Z", "#DCE9EA") +
  solid("M28 47V86Q28 91 33 91H67Q72 91 72 86V47Z", content, dark, body, -7, 0) +
  solid(box(27, 24, 46, 15, 3), lid, lidDark, "", -8, 0) + shine("M30 50H34V84H30Z", 0.5);

const bottle = (glass, dark, cap, label, motif = "") =>
  solid("M43 18H57V34C57 42 68 44 68 56V89Q68 95 62 95H38Q32 95 32 89V56C32 44 43 42 43 34Z", glass, dark, "", -7, 0) +
  solid(box(41, 8, 18, 12, 2.5), cap[0], cap[1], "", -5, 0) + shape("M32 58H68V82H32Z", label) + dusk("M61 58H68V82H61Z", 0.14) +
  at(49, 70, motif, 0.8) + shine("M36 54Q36 49 39 46V56H36Z", 0.4) + shine("M36 85H39V91H36Z", 0.3);

const cup = (color, dark, motif, lid = "#E3EAEC", lidDark = "#B9C6C9") =>
  solid("M24 48H76L70 91Q69.500 95 65.500 95H34.500Q30.500 95 30 91Z", color, dark, "", -8, 0) +
  solid(box(20, 40, 60, 9, 3), lid, lidDark, "", -8, 0) + at(48, 70, motif) + shine("M29 52H33L37 90H34Z", 0.5);

const tub = (color, dark, motif, lid = PAPER, lidDark = PAPER_DARK) =>
  solid("M15 62H85L80 90Q79 95 74 95H26Q21 95 20 90Z", color, dark, "", -9, 0) +
  solid(box(11, 51, 78, 12, 4), lid, lidDark, "", -9, 0) + at(48, 79, motif, 0.85) + shine("M20 66H25L28 90H25Z", 0.4);

const carry = (color, dark, motif) =>
  shape("M64 24L78 30V95H64Z", dark) + shape(box(20, 24, 44, 71, 2), color) + at(42, 60, motif, 1.25) + shine("M23 28H26V90H23Z", 0.35);

/** Vanička s masem pod fólií, otočená čelem. */
const tray = (color, dark, meat) =>
  solid(box(9, 42, 82, 53, 10), color, dark, "", -5, -4) + dusk(box(16, 48, 66, 39, 7), 0.1) + meat +
  `<g opacity=".35">${line("M66 48L84 66", "#fff", 4)}${line("M76 48L84 56", "#fff", 2.5)}</g>`;
const TRAY = ["#F3F7F7", "#C9D5D7"];
const DARK_TRAY = ["#39463F", "#222C27"];

const mince = (c, d, l) =>
  shape(box(18, 50, 62, 35, 9), d) +
  many([[20, 56], [20, 63], [20, 70], [20, 77]], (x, y) => line(`M${x + 3} ${y}q5 -4 10 0t10 0t10 0t10 0t10 0t4 0`, c, 5.4) + line(`M${x + 4} ${y - 1.5}q5 -4 10 0t10 0t10 0t10 0t10 0`, l, 1.2));
const cubes = (c, d, l) =>
  many([[20, 52, 4], [40, 50, -6], [59, 53, 8], [24, 68, -8], [44, 67, 5], [62, 69, -4]], (x, y, t) =>
    at(x + 8, y + 8, solid(box(-9, -8, 18, 16, 4), c, d, line("M-6 -3Q0 0 2 -6", l, 1.6) + line("M-3 5Q2 2 5 4", l, 1.4), -3, -2.5), 1, t));

const pod = (d, seeds = "") => line(d, "#2F8438", 9.5) + line(d, "#63B84A", 6.5) + seeds;
const stripes = (d, c, w = 2) => line(d, c, w);

// --- jednotlivé věci -----------------------------------------------------------------------------

const loaf = "M9 76C9 54 30 44 50 44C70 44 91 54 91 76C91 91 80 95 50 95C20 95 9 91 9 76Z";
const roll = "M6 82C8 64 32 53 50 53C68 53 92 64 94 82C95 91 88 97 81 93C72 87 62 84 50 84C38 84 28 87 19 93C12 97 5 91 6 82Z";
const wedge = (c, d, top, rind, holes = "") =>
  shape("M8 62L62 38L92 58Z", top) + solid("M8 62L92 58V90Q92 95 87 95H13Q8 95 8 90Z", c, d, holes, -4, -2) + (rind ? shape("M84 58.400L92 58V90Q92 95 87 95H84Z", rind) : "");
const citrus = (x, y, rx, ry, c, d, k) =>
  solid(ball(x, y, rx, ry), c, d, many([[-12, -2], [-4, 8], [6, -6], [10, 8], [-8, 16], [2, 20]], (a, b) => dot(x + a, y + b, 1.1, k)), -7, -5) + gleam(x - rx * 0.45, y - ry * 0.4, rx * 0.16, ry * 0.26, 35);
const bulb = "M50 30C53 44 81 49 81 71C81 88 66 95 50 95C34 95 19 88 19 71C19 49 47 44 50 30Z";
const floret = (points, c, d) => many(points, (x, y, r) => dot(x + 2, y + 2, r, d)) + many(points, (x, y, r) => dot(x, y, r - 1, c));
const raspberry = (x, y, s) =>
  at(x, y, floret([[-9, -8, 6], [0, -10, 6], [9, -8, 6], [-11, 0, 6], [-3, 0, 6], [6, 0, 6], [12, 1, 5], [-7, 8, 6], [2, 8, 6], [9, 8, 5], [-2, 15, 6], [4, 15, 5]], "#EC4A6B", "#B92A4C") +
    many([[-10, -10], [-1, -12], [-5, -2], [-9, 6], [0, 6]], (a, b) => dot(a, b, 1.5, "#FF9DB1")) + shape("M0 -14L-9 -17L-3 -19L0 -24L3 -19L9 -17Z", GREEN[0]), s);
const berry = (x, y, r) => solid(ball(x, y, r), "#5570C9", "#34488F", shape(`M${x} ${y - 9}l2 4 4 -1 -2 4 2 4 -4 -1 -2 4 -2 -4 -4 1 2 -4 -2 -4 4 1Z`, "#26366E"), -5, -4) + gleam(x - r * 0.5, y - r * 0.3, 2, 4, 30, 0.35);
/** Pár oříšků do okénka sáčku, s mezerami, ať jsou poznat. */
const handful = (draw) => many(SCATTER, (x, y, t) => at(x, y, draw(0, 0, t), 0.68));
const nut = {
  almond: (x, y, t) => at(x, y, solid("M0 -9C7 -5 8 5 0 9C-8 5 -7 -5 0 -9Z", "#B8743A", "#8D5325", line("M0 -6V5", "#8D5325", 0.9) + line("M-3 -3V4", "#8D5325", 0.8), -2, -1), 1, t),
  walnut: (x, y, t) => at(x, y, solid(ball(0, 0, 9, 8), "#C79A63", "#9A7040", line("M0 -8V8M-5 -5Q-2 -2 -6 1Q-2 3 -5 6M5 -5Q2 -2 6 1Q2 3 5 6", "#8A6236", 1.4), -2, -2), 1, t),
  peanut: (x, y, t) => at(x, y, solid("M-9 0C-9 -6 -3 -6 0 -3C3 -6 10 -6 10 0C10 6 3 6 0 3C-3 6 -9 6 -9 0Z", "#E0B06A", "#B98640", dot(-5, -1, 0.8, "#B98640") + dot(4, 1, 0.8, "#B98640") + dot(6, -2, 0.8, "#B98640"), -2, -1.5), 1, t),
  seed: (x, y, t) => at(x, y, shape("M0 -7C4 -2 4 4 0 7C-4 4 -4 -2 0 -7Z", "#3B4642") + line("M0 -5V5", "#DDE5E2", 1.2), 1, t),
  raisin: (x, y, t) => at(x, y, solid("M-6 0C-6 -5 6 -6 6 0C6 6 -6 5 -6 0Z", "#6E3A5C", "#48213B", line("M-3 -1Q0 1 3 -1", "#48213B", 1), -1.5, -1), 1, t),
};
const SCATTER = [[-7, -8, 20], [7, -8, -40], [0, 1, 70], [-11, 5, -15], [11, 5, 50], [0, 12, 15]];
const slice = (x, y, r, c, d, fat) => solid(ball(x, y, r), c, d, many([[-5, -4], [4, -6], [0, 3], [7, 3], [-7, 5], [2, 9], [-2, -10]], (a, b) => dot(x + (a * r) / 13, y + (b * r) / 13, r * 0.1, fat)), -2, -2);
const bar = (wrap, wrapDark, choc, chocDark) =>
  solid(box(26, 12, 48, 46, 3), choc, chocDark, many([[26, 12], [42, 12], [58, 12], [26, 27], [42, 27], [58, 27], [26, 42], [42, 42], [58, 42]], (x, y) => shape(box(x + 2.5, y + 2.5, 11.5, 10.5, 1.5), "#fff", ' opacity=".14"')), -7, 0) +
  shape("M23 46L30 42L37 47L44 42L51 47L58 42L65 47L72 42L77 46V50H23Z", "#E9EEF0") + solid("M23 49H77V91Q77 95 73 95H27Q23 95 23 91Z", wrap, wrapDark, "", -8, 0);

const spice = (fill, cap, dark) =>
  solid(box(32, 44, 36, 51, 6), "#E5EDEF", "#B4C3C7", inside(box(35, 54, 30, 38, 4), shape(box(35, 54, 30, 38, 4), fill) + shape("M35 54H65V60Q50 66 35 59Z", "#F3F8F8")), -6, 0) +
  solid("M30 46V34Q30 24 50 24Q70 24 70 34V46Z", cap, dark, "", -6, 0) + many([[42, 32], [50, 29], [58, 32], [50, 35]], (x, y) => dot(x, y, 1.3, "#F3F8F8"));

const ART = {
  // pečivo
  chleb: solid(loaf, "#CC8A47", "#9C602A", line("M28 60Q34 70 30 82", "#F0CC96", 5) + line("M45 55Q51 67 47 82", "#F0CC96", 5) + line("M62 57Q69 68 65 82", "#F0CC96", 5)) + gleam(22, 63, 3, 7, 30, 0.35),
  "chleb-celozrnny":
    solid(loaf, "#93592E", "#69391A", many([[30, 58, 20], [42, 52, 60], [56, 55, -30], [26, 70, -20], [39, 66, 40], [52, 69, 10], [34, 80, 60], [47, 82, -30]], (x, y, t) => oval(x, y, 1.6, 3, "#E8C58C", t))) +
    solid("M60 60C60 50 92 50 92 60C92 64 89 65 89 68V91Q89 95 85 95H67Q63 95 63 91V68C63 65 60 64 60 60Z", "#C98F58", "#93592E", shape(box(66, 58, 20, 33, 5), "#DDB07E") + many([[72, 66, 10], [80, 71, 50], [73, 78, -30], [80, 84, 20]], (x, y, t) => oval(x, y, 1.1, 2.2, "#93592E", t)), -3, -1),
  toust: solid("M22 51C10 49 11 26 30 25H70C89 26 90 49 78 51V90Q78 95 73 95H27Q22 95 22 90Z", "#D0924D", "#A06A2D", "", -4, -2) + shape("M29 47C18 45 19 32 31 32H67C79 32 80 45 70 47V88H29Z", "#FBE6BD") + many([[38, 44], [54, 40], [61, 56], [42, 62], [55, 74], [37, 79]], (x, y) => oval(x, y, 2, 1.3, "#EBCB94")),
  strouhanka: paperBag("#E8C98F", "#C39D5C", "#FFF8E8", M.dots("#C08A3E", 2.2)),
  rohlik: solid(roll, "#DFA257", "#AF7430", line("M26 61Q34 70 30 85", "#B9803C", 2.4) + line("M42 55Q50 67 46 84", "#B9803C", 2.4) + line("M59 54Q67 67 63 85", "#B9803C", 2.4) + line("M75 60Q82 72 80 90", "#B9803C", 2.4) + many([[35, 62], [50, 60], [54, 72], [69, 64], [39, 73], [22, 75]], (x, y) => oval(x, y, 1, 1.8, "#FFF1CF", 30)), -4, -3),
  bageta:
    at(38, 52, solid(box(-11, -45, 22, 88, 11), "#D59448", "#A1652A", many([[0, -32], [0, -16], [0, 0], [0, 16], [0, 31]], (x, y) => line(`M-6 ${y + 5}L6 ${y - 5}`, "#F4D19B", 5)), -4, -1), 1, -9) +
    at(64, 54, solid(box(-11, -42, 22, 83, 11), "#CB8A40", "#965D25", many([[0, -29], [0, -13], [0, 3], [0, 19], [0, 33]], (x, y) => line(`M-6 ${y + 5}L6 ${y - 5}`, "#F0C98F", 5)), -4, -1), 1, 8),
  pita: many([[52, 87], [48, 76], [51, 65]], (x, y) => solid(ball(x, y, 38, 8.5), "#EBC78E", "#BD904F", oval(x - 14, y - 2, 6, 1.8, "#C99A58") + oval(x + 8, y, 7, 1.8, "#C99A58"), -4, -2.5)),
  croissant: solid("M5 84C4 62 24 40 50 40C76 40 96 62 95 84C94 95 82 96 78 88C73 78 64 74 50 74C36 74 27 78 22 88C18 96 6 95 5 84Z", "#D98E3C", "#A6621F", line("M30 49Q34 62 24 80", "#F3BE74", 3.4) + line("M44 42Q48 56 42 73", "#F3BE74", 3.4) + line("M59 42Q62 56 58 73", "#F3BE74", 3.4) + line("M73 49Q74 62 77 80", "#F3BE74", 3.4), -4, -4),

  // mléčné
  mleko: carton("#2C7BE0", "#1B57A8", M.cow()),
  "mleko-plnotucne": carton("#E5382A", "#AE2319", M.cow()),
  "sojove-mleko": carton("#6BB23C", "#478024", M.leaf()),
  kefir: solid("M36 24H64V34C64 40 72 42 72 52V88Q72 95 65 95H35Q28 95 28 88V52C28 42 36 40 36 34Z", "#F5F8F7", "#CBD7DA", "", -8, 0) + solid(box(34, 12, 32, 13, 3), "#2BA68A", "#1B7862", "", -7, 0) + shape("M28 56H72V82H28Z", "#2BA68A") + dusk("M64 56H72V82H64Z") + at(48, 69, M.drop("#fff"), 0.8),
  smetana: cup("#F8FBF9", "#CFDADD", M.drop("#E5382A"), "#E5382A", "#AE2319"),
  "smetana-slehani": cup("#F8FBF9", "#CFDADD", shape("M-12 10Q-15 3 -8 1Q-10 -6 -3 -6Q-3 -13 2 -14Q1 -9 6 -6Q11 -4 9 1Q15 4 11 10Z", "#2C7BE0"), "#2C7BE0", "#1B57A8"),
  jogurt: cup("#F8FBF9", "#CFDADD", M.leaf("#3BA0E0", "#1F6FA8"), "#3BA0E0", "#1F6FA8"),
  "jogurt-recky": cup("#2459B8", "#163E87", M.wave("#fff"), "#F3F7F8", "#C2CED1"),
  "jogurt-ovocny": cup("#FFD3DC", "#EFA3B4", M.strawberry(), "#F06A86", "#C2425F"),
  "zakysana-smetana": cup("#EAF5E4", "#BFD6B4", M.heart("#4CAF50"), "#4CAF50", "#2F8438"),
  cottage: tub("#BFDDED", "#92BCD2", M.dots("#fff", 4), "#4CAF50", "#2F8438"),
  tvaroh: solid("M16 50L26 44H74L84 50V88Q84 95 77 95H23Q16 95 16 88Z", "#F8FBF9", "#CBD7DA", shape("M16 62H84V82H16Z", "#2C7BE0") + dusk("M75 62H84V82H75Z"), -8, 0) + shape("M26 44L34 52H66L74 44Z", "#DDE6E8") + at(49, 72, M.wheat("#fff"), 0.6),
  "cerstvy-syr": tub("#F4F8F2", "#C8D6C6", M.leaf(), "#5DBB4E", "#3A8F36"),
  eidam: wedge("#FFD458", "#E3AE2A", "#FFE48F", "#D92D20", oval(30, 78, 4, 3, "#E3AE2A") + oval(52, 71, 2.6, 2, "#E3AE2A") + oval(62, 85, 3.2, 2.4, "#E3AE2A")),
  gouda: wedge("#FFC23C", "#DE9516", "#FFDA7C", "#F08A1C", oval(26, 74, 2.6, 2, "#DE9516") + oval(47, 84, 3, 2.2, "#DE9516") + oval(68, 73, 2.6, 2, "#DE9516")),
  ementaler: wedge("#FFE07A", "#E5BB45", "#FFEDB0", "", oval(28, 78, 8, 7, "#E5BB45") + oval(52, 70, 5, 4.4, "#E5BB45") + oval(70, 82, 9, 7.500, "#E5BB45") + oval(46, 88, 4, 3.4, "#E5BB45")),
  parmazan: wedge("#F4DFA4", "#D1B568", "#FBEFCB", "#A57A34", many([[22, 74], [34, 84], [45, 72], [58, 80], [70, 70], [30, 68], [66, 88]], (x, y) => oval(x, y, 2.2, 0.9, "#D1B568", -20))),
  mozzarella: solid("M14 44Q50 34 86 44L90 88Q90 95 83 95H17Q10 95 10 88Z", "#CFE6F2", "#9CC2D6", solid(ball(35, 72, 18), "#fff", "#D8E4E8", "", -4, -4) + solid(ball(66, 74, 17), "#fff", "#D8E4E8", "", -4, -4) + shape(box(10, 36, 80, 14, 0), "#3BA0E0"), -5, 0) + shine("M18 54H22L19 88H16Z", 0.6),
  balkan: shape("M14 58L28 46H86L76 58Z", "#FFFFFF") + shape("M76 58L86 46V84L76 95Z", "#C6D3D6") + shape("M14 58H76V95H14Z", "#EEF4F4") + many([[26, 68], [42, 76], [58, 66], [34, 86], [64, 84], [50, 88]], (x, y) => oval(x, y, 2.6, 2, "#C9D6D8")) + shape("M14 70H76V82H14Z", "#2C7BE0", ' opacity=".9"'),
  hermelin: solid("M8 70C8 58 27 50 50 50C73 50 92 58 92 70V83C92 92 73 97 50 97C27 97 8 92 8 83Z", "#EEF2EE", "#CBD4CE", "", -5, -2) + oval(50, 69, 42, 17, "#FBFDFA") + shape("M50 69L84 60C89 63 92 66 92 70V83C92 86 89 89 85 91L50 84Z", "#FFF0BC") + shape("M50 69L92 70V83C92 86 89 89 85 91L50 84Z", "#F2DB94") + line("M50 69L84 60", "#DCE4DE", 1.5),
  maslo: shape("M12 64L26 52H90L78 64Z", "#FFF0B8") + shape("M78 64L90 52V82L78 95Z", "#DDB23A") + shape("M12 64H78V95H12Z", "#FFD966") + shape("M12 64H48L44 71L48 78L44 86L48 95H12Z", "#F6F9F9") + shape("M12 64L26 52H62L48 64Z", "#E3EAEC") + shape("M12 76H45L44 84L46 88H12Z", "#E5382A"),
  vejce:
    many([[25, 62], [50, 62], [75, 62]], (x, y) => solid(`M${x} ${y - 22}C${x + 9} ${y - 22} ${x + 13} ${y - 6} ${x + 13} ${y + 4}C${x + 13} ${y + 14} ${x - 13} ${y + 14} ${x - 13} ${y + 4}C${x - 13} ${y - 6} ${x - 9} ${y - 22} ${x} ${y - 22}Z`, "#F2C79C", "#D19E6C", "", -3, -2) + gleam(x - 5, y - 8, 1.8, 4, 20, 0.6)) +
    solid("M6 68Q12 76 18 68Q25 62 32 68Q38 76 43 68Q50 62 57 68Q62 76 68 68Q75 62 82 68Q88 76 94 68L89 90Q88 95 83 95H17Q12 95 11 90Z", "#9DB0A9", "#72867E", "", -5, -2),

  // maso, uzeniny a ryby
  "kureci-prsa": tray(...TRAY, solid("M20 70C18 56 34 50 46 54C54 57 54 66 48 74C42 84 22 86 20 70Z", "#F9C4B2", "#E39C86", line("M27 62Q36 64 42 60", "#fff", 1.6), -3, -2) + solid("M50 72C48 58 62 50 74 54C83 58 82 70 76 77C68 86 52 85 50 72Z", "#F9C4B2", "#E39C86", line("M57 63Q66 66 73 61", "#fff", 1.6), -3, -2)),
  "kureci-stehna": tray(...TRAY, at(33, 66, line("M6 10L14 19", "#FFF8EE", 6) + solid("M-12 -8C-8 -17 8 -15 10 -4C12 4 10 11 5 12C-4 13 -16 3 -12 -8Z", "#F5B49E", "#DB8A70", "", -3, -2)) + at(64, 64, line("M7 11L15 20", "#FFF8EE", 6) + solid("M-12 -8C-8 -17 8 -15 10 -4C12 4 10 11 5 12C-4 13 -16 3 -12 -8Z", "#F5B49E", "#DB8A70", "", -3, -2))),
  "kure-mlete": tray(...TRAY, mince("#F3AE9C", "#DC8A76", "#FFD8CC")),
  "kruti-prsa": tray(...DARK_TRAY, solid("M20 72C16 54 40 48 60 51C78 54 84 66 78 76C70 88 24 90 20 72Z", "#F6B7A6", "#DB8B78", line("M28 64Q44 70 66 60", "#FFDCD2", 2) + line("M32 74Q48 78 68 70", "#FFDCD2", 2), -4, -3)),
  "veprova-plec": tray(...TRAY, cubes("#EE9A93", "#CC6E68", "#FFE0DB")),
  "veprova-pecene": tray(...DARK_TRAY, solid("M20 66C18 52 40 48 54 52C64 55 72 50 78 58C84 68 74 84 58 84C42 84 22 82 20 66Z", "#FFE6DF", "#E9BFB4", "", -3, -2) + solid("M26 66C25 56 42 53 53 57C61 60 68 56 72 61C76 68 68 78 57 78C44 78 27 77 26 66Z", "#EC8F88", "#CB655E", line("M36 64Q46 70 60 64", "#FFD5CE", 1.8), -3, -2)),
  "veprova-panenka": tray(...TRAY, solid("M18 74C16 64 30 60 46 58C60 56 76 50 81 58C86 67 72 74 56 78C40 82 21 84 18 74Z", "#E88B84", "#C45F59", line("M30 70Q46 66 70 60", "#FFD0C9", 1.8), -3, -3) + solid(ball(30, 72, 9, 11), "#F3A49D", "#D57A73", "", -2, -2)),
  hovezi: tray(...DARK_TRAY, cubes("#C43A34", "#8F201D", "#F3B9B2")),
  mlete: tray(...TRAY, mince("#E0625A", "#B23D38", "#F9AFA8")),
  "mlete-hovezi": tray(...DARK_TRAY, mince("#C2332E", "#86191A", "#EF8C84")),
  jatra: tray(...TRAY, solid("M19 70C17 56 34 52 44 57C52 61 50 72 44 77C36 84 21 82 19 70Z", "#8B3A2E", "#5F2019", "", -3, -2) + gleam(29, 63, 2, 5, 60, 0.35) + solid("M48 66C50 53 70 50 78 58C84 67 76 81 64 81C54 81 46 76 48 66Z", "#7E3227", "#541A14", "", -3, -2) + gleam(60, 60, 2, 5, 60, 0.35)),
  sunka: tray(...TRAY, solid("M17 60C22 48 46 50 52 56C58 62 50 82 38 84C24 86 12 72 17 60Z", "#FBB8B4", "#E58C88", line("M24 60Q36 58 44 64M22 70Q34 66 44 74", "#fff", 1.8), -3, -2) + solid("M48 62C54 50 76 50 81 60C85 70 76 84 64 85C52 86 43 73 48 62Z", "#F9A9A5", "#DF7F7B", line("M55 62Q66 59 75 65M53 72Q65 68 75 75", "#fff", 1.8), -3, -2)),
  slanina: tray(...DARK_TRAY, many([[54], [63], [72], [81]], (y) => line(`M20 ${y}q8 -5 15 0t15 0t15 0t13 0`, "#F8D8CC", 8) + line(`M20 ${y - 1}q8 -5 15 0t15 0t15 0t13 0`, "#C5423B", 3.4))),
  salam: at(60, 58, solid(box(-18, -44, 36, 78, 17), "#9E2F27", "#6E1B16", line("M-18 -26H18M-18 -6H18M-18 14H18", "#C9574C", 1.6), -6, -1) + line("M0 -44V-50", "#E8D8B8", 3), 1, 14) + slice(34, 76, 19, "#C8473D", "#962B24", "#F8D9CE") + slice(22, 84, 11, "#D0554A", "#9C3028", "#F8D9CE"),
  parky: many([[26, 0], [48, 0], [70, 0]], (x) => solid(box(x - 9, 26, 20, 69, 10), "#D9714F", "#A84A2E", "", -5, 0) + shine(box(x - 4, 34, 3, 34, 1.5), 0.35)) + line("M27 27Q38 14 49 27M49 27Q60 14 71 27", "#A84A2E", 3),
  losos: tray(...TRAY, solid("M17 74C18 60 42 52 62 52C76 52 84 60 81 70C78 80 56 84 38 84C24 84 16 82 17 74Z", "#FF8F63", "#E06838", many([[0], [13], [26], [39]], (x) => line(`M${28 + x} 60Q${38 + x} 68 ${30 + x} 82`, "#FFD9C6", 2.4)), -3, -3)),
  treska: carry("#2C7BE0", "#1B57A8", dot(0, 0, 17, "#EAF4FF") + at(0, 0, M.fish("#8FB6D9", "#6C97BF"), 0.95)),
  tunak: tin("#1F9AA8", "#146F7A", at(0, 0, M.fish("#fff", "#DDEFF1")), 60),

  // ovoce
  jablko: line("M50 44C50 35 52 29 57 24", "#6B4423", 4) + shape("M54 32C60 19 74 21 79 23C75 36 63 39 54 32Z", LEAF[0]) + solid("M50 44C40 33 17 37 17 62C17 82 31 95 42 95C46 95 48 93 50 93C52 93 54 95 58 95C69 95 83 82 83 62C83 37 60 33 50 44Z", "#E5382A", "#B0241A") + gleam(31, 58, 4.5, 9),
  banan: solid("M22 34C20 68 44 98 84 92C90 91 90 84 85 82C62 78 46 60 40 32C38 25 22 25 22 34Z", "#FFD23F", "#DFA31B", line("M31 34C34 62 52 82 80 88", "#F0BC2C", 2.4), -3, -4) + shape("M22 34C21 26 24 17 27 17H35C37 22 39 27 40 32C34 28 27 29 22 34Z", "#8A6A24") + shape("M82 82C89 83 91 91 84 92Z", "#6E5219"),
  pomeranc: citrus(50, 62, 33, 33, "#FF9A1F", "#DB7106", "#E88412") + shape("M50 30C55 18 70 17 77 21C73 33 60 36 50 30Z", LEAF[0]) + dot(50, 31, 2.6, LEAF[1]),
  mandarinka: citrus(52, 68, 34, 27, "#FF8A1E", "#D8630A", "#E87612") + shape("M52 42C56 29 71 28 78 32C74 44 62 47 52 42Z", LEAF[0]) + shape("M50 42C44 31 31 32 26 36C31 46 42 47 50 42Z", LEAF[1]) + dot(51, 42, 2.6, "#6B4423"),
  citron: solid("M10 68C14 64 20 46 42 41C60 37 78 44 86 58C90 60 94 62 92 68C92 73 88 74 85 77C76 92 58 97 42 93C22 89 17 76 10 68Z", "#FFE14D", "#E3B61A", many([[36, 58], [50, 74], [62, 56], [72, 72], [42, 82]], (x, y) => dot(x, y, 1.1, "#EBC52E"))) + gleam(34, 55, 3.6, 8, 45),
  hruska: line("M50 30C50 22 52 17 56 13", "#6B4423", 4) + shape("M53 22C60 11 72 13 76 16C72 27 61 29 53 22Z", LEAF[0]) + solid("M50 27C61 27 62 39 65 48C69 58 81 63 81 78C81 90 67 95 50 95C33 95 19 90 19 78C19 63 31 58 35 48C38 39 39 27 50 27Z", "#BFD341", "#90A623", many([[40, 66], [54, 74], [46, 84], [60, 60], [36, 78]], (x, y) => dot(x, y, 1.1, "#9BB02B"))) + gleam(32, 72, 4, 9),
  broskev: shape("M52 36C58 22 72 23 78 27C74 40 62 43 52 36Z", LEAF[0]) + solid(ball(50, 64, 33, 31), "#FFB070", "#EE7B52", shape(ball(64, 72, 24), "#FF8D63", ' opacity=".55"') + line("M52 34C42 48 42 74 50 94", "#E8744B", 2.6)) + gleam(30, 56, 4, 8),
  svestky: solid(ball(66, 73, 20, 22), "#5C3591", "#3C1F66", line("M67 51C62 62 62 80 66 95", "#3C1F66", 2)) + solid(ball(36, 68, 23, 27), "#7548AE", "#4E2C7D", line("M38 41C31 54 31 78 36 95", "#4E2C7D", 2)) + gleam(23, 60, 3, 8, 20, 0.4) + line("M37 42C37 34 40 30 43 27", "#6B4423", 3.4),
  jahody:
    solid("M67 95C56 92 46 78 48 66C50 58 60 57 67 59C74 57 84 58 86 66C88 78 78 92 67 95Z", "#E8352E", "#B52019", many([[58, 69], [68, 67], [77, 70], [62, 78], [73, 79], [67, 87]], (x, y) => oval(x, y, 1, 1.8, "#FFDCA0")), -4, -2) + shape("M67 63L54 58L62 55L67 48L72 55L80 58Z", GREEN[0]) +
    solid("M37 95C22 91 10 69 13 54C15 44 28 43 37 45C46 43 59 44 61 54C64 69 52 91 37 95Z", "#F2453D", "#BE271F", many([[25, 58], [37, 55], [49, 58], [29, 69], [43, 68], [36, 80]], (x, y) => oval(x, y, 1.2, 2.2, "#FFE0A8")), -5, -3) + shape("M37 50L20 44L30 40L37 30L44 40L54 44Z", GREEN[0]),
  boruvky: berry(72, 77, 18) + berry(50, 55, 18) + berry(30, 77, 18) + shape("M60 38C64 27 77 27 82 30C78 41 68 43 60 38Z", LEAF[0]),
  maliny: raspberry(66, 72, 1.25) + raspberry(34, 70, 1.4),
  hrozny: line("M50 34V16", "#6B4423", 4) + shape("M50 28C54 12 72 12 80 18C78 32 62 38 50 28Z", LEAF[0]) + many([[26, 42], [42, 40], [58, 40], [74, 43], [34, 55], [50, 54], [66, 55], [42, 69], [58, 69], [50, 84]], (x, y) => solid(ball(x, y, 10.5), "#9A5FCC", "#683A9B", "", -3, -3) + gleam(x - 4, y - 4, 1.6, 3, 30, 0.45)),
  kiwi: solid(ball(64, 66, 28, 29), "#8C6A39", "#644A22") + solid(ball(38, 68, 30, 27), "#7A5B2E", "#5A411D", "", -2, -1) + oval(37, 67, 26, 23.500, "#9CCB3B") + oval(37, 67, 17, 15, "#B7DC5E") + oval(37, 67, 7, 6, "#F3F7DA") + many([[0], [36], [72], [108], [144], [180], [216], [252], [288], [324]], (t) => `<g transform="rotate(${t} 37 67)">${oval(37, 55.500, 1.1, 2, "#26301C")}</g>`),
  ananas: many([[50, 12, 0], [40, 17, -24], [60, 17, 24], [33, 25, -44], [67, 25, 44]], (x, y, t) => at(x, y + 12, shape("M0 18C-7 8 -5 -6 0 -14C5 -6 7 8 0 18Z", t % 2 ? GREEN[1] : GREEN[0]), 1, t)) + solid(ball(50, 68, 25, 28), "#F7BC2E", "#CE8A10", many([[0], [12], [24], [36], [48], [60]], (a) => line(`M${12 + a} 44L${44 + a} 96M${88 - a} 44L${56 - a} 96`, "#D9981B", 1.8)), -6, -2),
  meloun: solid("M6 50A44 44 0 0 0 94 50Z", "#3D9B48", "#276F33", shape("M12 50A38 38 0 0 0 88 50Z", "#E9F4D3") + shape("M16 50A34 34 0 0 0 84 50Z", "#F0473F") + many([[32, 58, 20], [46, 64, 0], [62, 58, -20], [40, 73, 10], [57, 74, -10]], (x, y, t) => oval(x, y, 1.9, 3.2, "#2A1614", t)), -3, -2),
  avokado: solid("M50 18C64 18 66 36 70 48C75 58 82 64 82 74C82 88 68 95 50 95C32 95 18 88 18 74C18 64 25 58 30 48C34 36 36 18 50 18Z", "#4C6B2F", "#2F461B", "", -4, -1) + shape("M50 25C60 25 61 39 64 50C68 60 75 66 75 74C75 85 64 89 50 89C36 89 25 85 25 74C25 66 32 60 36 50C39 39 40 25 50 25Z", "#DDE88C") + shape("M50 34C56 34 57 44 59 53C62 62 68 67 68 74C68 82 60 85 50 85C40 85 32 82 32 74C32 67 38 62 41 53C43 44 44 34 50 34Z", "#EEF3B4") + solid(ball(50, 71, 13), "#9B6232", "#6E411D", "", -4, -3) + gleam(45, 66, 2, 4, 30, 0.4),

  // zelenina
  brambory: solid("M42 58C50 44 78 46 86 60C94 76 82 95 62 94C44 93 34 74 42 58Z", "#CF9D55", "#A27333", many([[62, 60], [74, 70], [60, 80]], (x, y) => oval(x, y, 2.4, 1.3, "#A27333", 20))) + solid("M10 72C10 56 28 48 42 54C56 60 58 78 50 88C40 98 10 96 10 72Z", "#E2B36C", "#B68442", many([[24, 68], [38, 66], [32, 82], [44, 78]], (x, y) => oval(x, y, 2.4, 1.3, "#B68442", -20))) + gleam(21, 64, 2.6, 6, 45, 0.35),
  batat: solid("M6 80C10 66 30 54 52 52C72 50 88 56 95 66C92 80 74 92 50 94C28 96 10 92 6 80Z", "#CE6A40", "#9E4522", line("M26 68q5 4 10 1M50 62q6 4 12 1M40 82q6 4 12 1M68 76q5 3 9 0", "#9E4522", 2.2)) + gleam(30, 65, 2.4, 8, 65, 0.35),
  mrkev: many([[-16, -2], [0, 0], [16, 2]], (t) => `<g transform="rotate(${t} 50 42)">${shape("M50 42C43 32 43 18 50 8C57 18 57 32 50 42Z", t ? LEAF[1] : LEAF[0])}</g>`) + solid("M50 95C42 84 32 56 36 45C39 36 61 36 64 45C68 56 58 84 50 95Z", "#FF8A2A", "#D6610B", line("M36 54h10M52 62h12M40 72h9", "#D6610B", 2.2), -5, -1) + gleam(42, 50, 1.8, 6, 8, 0.4),
  cibule: solid(bulb, "#E3A23A", "#B3721A", line("M50 36C34 50 32 78 44 94M50 36C66 50 68 78 56 94M50 38V94", "#C9862A", 2)) + line("M50 32C50 24 48 20 45 16M50 32C51 24 54 20 57 18", "#B3721A", 3) + gleam(30, 66, 3, 8),
  cesnek: solid(bulb, "#FBF6F0", "#D8CBC6", line("M50 36C34 50 32 78 44 94M50 36C66 50 68 78 56 94", "#D9B9CF", 2.4) + line("M27 62C24 72 26 84 34 91M73 62C76 72 74 84 66 91", "#E5D3DD", 1.8)) + line("M50 34V18", "#E5DACB", 6),
  "jarni-cibulka": many([[34, -7], [50, 0], [66, 7]], (x, t) => `<g transform="rotate(${t} ${x} 95)">${line(`M${x} 60C${x - 8} 40 ${x - 10} 24 ${x - 8} 12M${x} 60C${x + 6} 42 ${x + 8} 28 ${x + 7} 16`, "#43A047", 5)}${solid(`M${x - 4.500} 50H${x + 4.500}V78C${x + 11} 84 ${x + 7} 93 ${x} 93C${x - 7} 93 ${x - 11} 84 ${x - 4.500} 78Z`, "#F7FBF3", "#CFE0C2", shape(`M${x - 6} 48H${x + 6}V62H${x - 6}Z`, "#9CD089"), -2, 0)}</g>`) + shape(box(26, 62, 48, 8, 3), "#E5382A"),
  porek: shape("M50 46C40 36 26 26 16 12C34 16 46 26 50 46Z", GREEN[1]) + shape("M50 46C60 36 74 26 84 12C66 16 54 26 50 46Z", GREEN[1]) + shape("M50 48C42 34 38 20 40 6C50 16 54 30 50 48Z", LEAF[0]) + shape("M50 48C56 34 62 22 64 10C52 18 46 32 50 48Z", "#7CCB5F") + solid("M37 44C44 52 56 52 63 44V86C66 96 34 96 37 86Z", "#F2F8E6", "#C9DBAE", shape("M34 40H66V58C58 64 42 64 34 58Z", "#A9D67C") + line("M45 62V88M54 62V88", "#DCE9C8", 2), -6, 0) + line("M42 94l-3 4M50 95v4M58 94l3 4", "#D9CDB0", 2),
  rajce: solid("M50 44C70 34 88 46 88 66C88 86 70 95 50 95C30 95 12 86 12 66C12 46 30 34 50 44Z", "#EC4032", "#B5241A") + shape("M50 48L34 42L43 39L38 29L49 36L54 24L57 36L69 31L61 41L70 47L57 46L52 56Z", GREEN[1]) + gleam(27, 60, 4, 8),
  okurka: at(52, 56, solid(box(-14, -47, 28, 86, 14), "#3F9142", "#286A2D", line("M-6 -38V30M3 -40V32", "#6DB65A", 1.8), -5, -1), 1, 14) + solid(ball(30, 80, 17, 15), "#3F9142", "#286A2D", "", -2, -1) + oval(29.500, 79.500, 14, 12.2, "#DCEFB8") + many([[0], [60], [120], [180], [240], [300]], (t) => `<g transform="rotate(${t} 29.500 79.500)">${oval(29.500, 73.500, 1.3, 2.6, "#B4D27F")}</g>`),
  cuketa: at(50, 56, solid("M-10 -34C-6 -42 8 -42 11 -34C16 -10 18 18 14 30C10 42 -12 42 -15 30C-19 18 -14 -12 -10 -34Z", "#5C9E3C", "#3C7526", line("M-5 -32C-9 -8 -9 16 -7 32M4 -33C7 -8 8 16 6 32", "#8CC663", 2.4), -5, -1) + solid(box(-6, -50, 12, 13, 3), "#B8CF84", "#8AA653", "", -3, 0), 1, 16),
  paprika: line("M50 42C49 32 51 26 57 22", GREEN[1], 6) + solid("M50 42C60 32 84 34 82 58C80 80 69 95 61 95C56 95 54 92 50 92C46 92 44 95 39 95C31 95 20 80 18 58C16 34 40 32 50 42Z", "#E93A2B", "#AF2118", line("M38 46C34 60 36 78 42 90M62 46C66 60 64 78 58 90", "#C32B1F", 2.4)) + gleam(28, 56, 4, 10, 8),
  salat: floret([[26, 70, 18], [74, 70, 18], [34, 52, 18], [66, 52, 18], [50, 44, 17], [50, 78, 20], [22, 84, 12], [78, 84, 12]], "#86C94A", "#5A9A2C") + floret([[38, 68, 13], [62, 68, 13], [50, 60, 13], [50, 80, 13]], "#A9DD6C", "#7BBB42") + line("M50 94V62M50 84L36 70M50 84L64 70", "#E2F4BE", 2.6),
  spenat: many([[32, -26], [68, 26], [50, 0]], (x, t) => `<g transform="rotate(${t} 50 95)">${line("M50 95V58", "#8CC663", 4.500)}${solid("M50 14C68 24 72 48 62 62C56 70 44 70 38 62C28 48 32 24 50 14Z", t ? "#2F8A3C" : "#43A34D", t ? "#1F6529" : "#2B7A35", line("M50 24V66M50 40L41 33M50 50L60 42M50 58L41 51", "#8CC663", 1.8), -5, -1)}</g>`),
  brokolice: solid("M38 62H62C62 74 66 84 64 91Q63 95 58 95H42Q37 95 36 91C34 84 38 74 38 62Z", "#A4D176", "#78A84C", "", -6, 0) + floret([[26, 52, 17], [74, 52, 17], [38, 38, 17], [62, 38, 17], [50, 52, 19], [50, 30, 14]], "#3F9A46", "#286E30") + many([[22, 46], [34, 33], [46, 25], [44, 45], [60, 34], [70, 46], [54, 55], [30, 57]], (x, y) => dot(x, y, 2.4, "#63B85F")),
  kvetak: shape("M50 95C24 95 8 78 10 54C22 56 34 66 50 78C66 66 78 56 90 54C92 78 76 95 50 95Z", "#5DA844") + floret([[28, 56, 16], [72, 56, 16], [39, 42, 16], [61, 42, 16], [50, 58, 18], [50, 72, 14]], "#FBF3DC", "#DBCB9F") + many([[25, 51], [37, 37], [45, 53], [58, 38], [69, 52], [52, 68]], (x, y) => dot(x, y, 2.6, "#fff")) + shape("M50 95C34 95 18 88 14 70C28 72 42 80 50 95Z", "#78C257") + shape("M50 95C66 95 82 88 86 70C72 72 58 80 50 95Z", "#4B9437"),
  zeli: solid(ball(50, 62, 36, 33), "#B4DA8E", "#82B35A", line("M50 95C46 76 46 56 52 36M49 74C38 68 30 58 26 48M49 64C60 58 68 50 72 42M48 84C62 80 74 72 80 62M48 84C36 82 26 76 20 68", "#E9F6D3", 2.6)) + shape("M14 62C14 84 30 95 50 95C34 88 24 74 22 50C17 54 14 58 14 62Z", "#8FC562"),
  "kysane-zeli": jar("#F0E6B4", "#CDBB74", "#E5382A", "#AE2319", line("M30 56q8 6 14 0t14 2t12 -2M30 66q6 -6 12 0t14 0t14 0M30 76q8 5 14 0t12 2t14 -2M32 85q6 -5 12 0t14 0t12 0", "#D8C982", 2.4)),
  kedlubna: many([[32, -30], [50, 0], [68, 30]], (x, t) => `<g transform="rotate(${t} 50 60)">${line("M50 52V28", "#A5CF78", 4.500)}${shape("M50 34C42 26 42 12 50 4C58 12 58 26 50 34Z", t ? GREEN[1] : LEAF[0])}</g>`) + solid(ball(50, 70, 29, 25), "#C5E29C", "#94BB63", line("M26 62Q38 70 34 84M74 62Q62 70 66 84", "#A9CF79", 2.2)) + gleam(33, 62, 3, 7),
  celer: many([[38, -22], [50, 0], [62, 22]], (x, t) => `<g transform="rotate(${t} 50 56)">${line("M50 48V24", "#8CC663", 5)}${floret([[45, 20, 7], [55, 20, 7], [50, 13, 8]], "#5DBB4E", "#3A8F36")}</g>`) + solid(ball(50, 69, 31, 26), "#E3CFA4", "#B39B68", many([[34, 64], [48, 74], [62, 62], [40, 84], [64, 80]], (x, y) => oval(x, y, 3, 1.6, "#B39B68", 15))) + line("M34 92l-5 5M50 95v3M66 92l5 5", "#B39B68", 2.4),
  lilek: solid("M44 34C56 32 64 40 70 54C78 70 78 94 54 95C30 96 24 78 28 62C30 50 34 38 44 34Z", "#6B3E93", "#43235F", "", -6, -2) + gleam(36, 64, 3.6, 12, 12, 0.35) + shape("M34 44C32 32 42 24 52 24C62 26 66 36 64 46L56 40L50 50L44 40Z", GREEN[1]) + line("M50 26C50 18 54 13 60 11", GREEN[1], 6),
  dyne: line("M50 46C49 36 53 30 60 27", "#6E8B3A", 7) + solid(ball(28, 70, 21, 25), "#E9781A", "#B95208") + solid(ball(72, 70, 21, 25), "#E9781A", "#B95208") + solid(ball(50, 70, 21, 26), "#FF9330", "#DB6E10", "", -5, -2) + gleam(42, 60, 2.6, 8, 10, 0.4),
  zampiony: solid("M62 66H78V88Q78 95 70 95Q62 95 62 88Z", "#F0E6D8", "#CBBCA5", "", -4, 0) + solid("M48 70C48 52 58 44 70 44C82 44 92 52 92 70Z", "#D9C3A4", "#B0946D", "", -4, -2) + solid("M28 62H48V88Q48 95 38 95Q28 95 28 88Z", "#FFF8EE", "#D9CBB6", "", -5, 0) + solid("M8 66C8 42 22 32 38 32C54 32 68 42 68 66Z", "#F3E7D6", "#CDB999", "", -5, -2) + gleam(24, 48, 3, 7, 35, 0.7),
  redkvicky: many([[28, -8], [50, 0], [72, 8]], (x, t) => `<g transform="rotate(${t} ${x} 70)">${shape(`M${x} 56C${x - 9} 42 ${x - 7} 24 ${x} 14C${x + 7} 24 ${x + 9} 42 ${x} 56Z`, t ? LEAF[1] : LEAF[0])}</g>`) + many([[28, 70], [72, 70], [50, 74]], (x, y) => line(`M${x} ${y + 12}V${y + 24}`, "#F4E7EA", 2.4) + solid(ball(x, y, 14, 14), "#E8325C", "#AF1B40", shape(`M${x - 8} ${y + 9}H${x + 8}V${y + 16}H${x - 8}Z`, "#FFF1F4"), -4, -3) + gleam(x - 5, y - 4, 1.8, 3.6, 30, 0.5)),
  repa: many([[-22], [0], [22]], (t) => `<g transform="rotate(${t} 50 52)">${line("M50 50V22", "#C52B5E", 4)}${shape("M50 34C41 24 42 10 50 4C58 10 59 24 50 34Z", t ? LEAF[1] : LEAF[0])}</g>`) + line("M50 88C50 94 53 97 57 99", "#7C1A45", 4) + solid(ball(50, 68, 28, 25), "#9C2457", "#68103A", line("M26 60Q50 70 74 60", "#B93A6E", 1.8)) + gleam(34, 60, 3, 7, 35, 0.35),
  fazolky: pod("M16 88C28 60 44 40 70 26") + pod("M26 92C42 70 58 56 86 46") + pod("M40 93C56 84 72 76 90 70") + pod("M14 72C18 52 28 34 44 22"),
  "mrazena-zelenina": pouch("#1E9AD6", "#126E9E", at(-6, -5, M.pea(), 0.8) + at(8, 6, M.corn(), 0.7) + many([[8, -9], [-9, 8], [1, 1]], (x, y) => shape(box(x - 3.4, y - 3.4, 6.800, 6.800, 1.4), "#FF8A2A")), "#EFF9FF"),
  hrasek: pouch("#3FA34A", "#28752F", M.pea(), "#F1FBE8"),
  hranolky: pouch("#E5382A", "#AE2319", many([[-10, 4, -8], [-5, -2, 4], [0, 2, -3], [5, -3, 6], [10, 3, -5]], (x, y, t) => at(x, y, solid(box(-2.4, -14, 4.800, 30, 1), "#FFD04A", "#E0A31E", "", -1.500, 0), 1, t)), "#FFF6E0"),
  pizza: solid(ball(50, 54, 41), "#E3A456", "#B57630", "", -4, -3) + dot(49, 53, 34, "#D94A32") + dot(49, 53, 32, "#FFD873") + many([[36, 40], [62, 38], [66, 62], [42, 66], [50, 51]], (x, y) => solid(ball(x, y, 6.500), "#D33D2F", "#A52A20", "", -2, -1.500)) + many([[48, 34], [34, 55], [58, 72], [72, 50], [53, 62]], (x, y) => oval(x, y, 3, 1.8, "#4B9437", 30)) + many([[42, 48], [60, 51], [46, 76]], (x, y) => oval(x, y, 3.4, 2.4, "#FFF6DC", -20)),
  zmrzlina: solid("M34 60L50 97L66 60Z", "#E0A45A", "#B67A33", line("M38 62L56 84M46 60L60 76M62 62L44 84M54 60L40 76", "#B67A33", 1.6), -4, 0) + solid(ball(38, 48, 17), "#FF9DB5", "#E26F8C", "", -4, -3) + solid(ball(62, 48, 17), "#FFF3DA", "#E2CFA4", "", -4, -3) + solid(ball(50, 30, 17), "#8A5638", "#633821", "", -4, -3) + gleam(44, 24, 2, 5, 40, 0.4) + shape("M22 52Q50 64 78 52L72 62H28Z", "#C98A3E"),

  // trvanlivé
  ryze: pouch("#2FA39A", "#1D746D", M.grains("#fff", 1.7, 4.2), "#BFE5DF"),
  "ryze-natural": pouch("#8A6A3C", "#614822", M.grains("#C99A5A", 1.7, 4.2), "#F6E9CF"),
  kuskus: carry("#F08A1C", "#B8620B", dot(0, 0, 16, "#FFF3D6") + M.dots("#E5B04B", 2)),
  testoviny: pouch("#2C5FC4", "#1B4190", many([[-7, -7, 30], [6, -8, -40], [-9, 5, -60], [3, 2, 20], [11, 4, 70], [-1, 11, -20]], (x, y, t) => at(x, y, solid("M-9 -3L7 -3.500L9 3.500L-7 4Z", "#FFCF5A", "#E0A326", oval(-8, 0.500, 1.4, 3, "#B97E14"), -1, -1), 1, t)), "#FFF8E4"),
  "testoviny-celozrnne": pouch("#7B5A34", "#553B1D", many([[-7, -7, 30], [6, -8, -40], [-9, 5, -60], [3, 2, 20], [11, 4, 70], [-1, 11, -20]], (x, y, t) => at(x, y, solid("M-9 -3L7 -3.500L9 3.500L-7 4Z", "#C08A4C", "#916128", oval(-8, 0.500, 1.4, 3, "#66400F"), -1, -1), 1, t)), "#F8EDD8"),
  bulgur: paperBag("#D9B06A", "#AD8440", "#FFF8E8", M.grains("#B47B2C", 2.2, 3)),
  pohanka: paperBag("#A8744A", "#7A4F2C", "#FFF4E4", many([[-8, -6], [0, -9], [8, -5], [-10, 3], [-2, 0], [6, 3], [-6, 9], [3, 10]], (x, y) => shape(`M${x} ${y - 4}l3.500 6h-7Z`, "#8A5327"))),
  cocka: paperBag("#4B8C6A", "#316349", "#F3FAF3", many([[-8, -6], [0, -9], [8, -5], [-10, 2], [-2, 0], [6, 3], [-6, 9], [3, 10], [11, 9]], (x, y) => oval(x, y, 3.6, 2.6, "#A5793B", 15) + oval(x - 0.8, y - 0.6, 1.6, 1, "#C99C58", 15))),
  fazole: tin("#A63A2E", "#75231A", M.bean("#E9B7A6", "#C68876")),
  cizrna: tin("#2F8F7F", "#1D655A", many([[-7, -4], [5, -6], [0, 5], [11, 4], [-11, 6]], (x, y) => solid(ball(x, y, 5.4), "#F2CC80", "#CF9F48", "", -2, -1.500))),
  "rajcata-konzerva": tin("#F6F3E6", "#D3CDB4", M.tomato()),
  protlak: tin("#D92D20", "#9E1C12", M.tomato(), 58),
  kukurice: solid("M50 10C62 22 66 44 64 66C63 80 58 90 50 92C42 90 37 80 36 66C34 44 38 22 50 10Z", "#FFD43B", "#E2A615", many([[41, 30], [50, 24], [59, 30], [40, 42], [50, 37], [60, 42], [40, 54], [50, 50], [60, 54], [40, 66], [50, 63], [60, 66], [45, 76], [55, 76]], (x, y) => oval(x, y, 3.8, 5, "#FFE477")), -4, -1) + shape("M50 95C28 92 22 68 28 44C38 52 48 70 50 95Z", LEAF[0]) + shape("M50 95C72 92 78 68 72 44C62 52 52 70 50 95Z", LEAF[1]),
  tofu: shape("M14 58L28 46H88L76 58Z", "#FFFDF6") + shape("M76 58L88 46V83L76 95Z", "#D6CDB6") + shape("M14 58H76V95H14Z", "#F6F0E0") + shape("M14 68H76V86H14Z", "#5DBB4E") + dusk("M76 68L88 56V72L76 86Z", 0.1) + at(45, 77, M.leaf("#fff", "#5DBB4E"), 0.6),
  olivy: jar("#DDE6B0", "#A9B56C", "#3C7A3A", "#28562A", many([[38, 82], [52, 84], [65, 81], [34, 69], [48, 70], [62, 68], [40, 57], [55, 56], [67, 56]], (x, y) => solid(ball(x, y, 7, 6.4), "#7E9A2E", "#566C1B", dot(x + 1, y, 2, "#D9402E"), -2, -1.500))),
  "olej-olivovy": bottle("#4E7A2E", "#33541C", ["#C9A14A", "#957228"], "#FBF6E2", at(0, 0, oval(-5, 2, 5, 6.500, "#7E9A2E", 20) + oval(6, 3, 5, 6.500, "#5E7A1E", -20) + M.leaf(), 0.95)),
  olej: bottle("#FFD75A", "#E0A920", ["#E5382A", "#AE2319"], "#FFFDF3", M.drop("#F0A91C")),
  cukr: paperBag("#F4F8FA", "#C9D6DC", "#2C7BE0", shape(box(-11, -9, 13, 13, 2), "#fff") + shape(box(0, -1, 12, 12, 2), "#DCEBFA")),
  mouka: paperBag("#F7F1E3", "#D5C8A8", "#FFFFFF", M.wheat()),
  med: jar("#F7AE24", "#CC7A0C", "#F2E2B4", "#CDB674", shape("M28 62H72V82H28Z", "#FFF8E4") + at(48, 72, shape("M0 -8L7 -4V4L0 8L-7 4V-4Z", "#F0A01C"))),
  sul: solid(box(27, 30, 46, 65, 5), "#2C5FC4", "#1B4190", shape("M27 52H73V78H27Z", PAPER) + dusk("M65 52H73V78H65Z"), -8, 0) + solid(box(30, 20, 40, 12, 4), "#F3F7F8", "#C2CED1", "", -7, 0) + many([[40, 60], [48, 66], [56, 59], [43, 71], [58, 70], [51, 74]], (x, y) => shape(box(x - 1.6, y - 1.6, 3.2, 3.2, 0.6), "#8FB4E8")),
  pepr: solid(box(32, 44, 36, 51, 6), "#E5EDEF", "#B4C3C7", inside(box(35, 54, 30, 38, 4), shape(box(35, 54, 30, 38, 4), "#3A3B38") + many([[40, 60], [49, 58], [58, 61], [44, 68], [54, 69], [61, 74], [39, 76], [48, 78], [57, 82], [43, 86], [52, 88]], (x, y) => dot(x, y, 3, "#5C5B55"))), -6, 0) + solid("M30 46V34Q30 24 50 24Q70 24 70 34V46Z", "#2B302D", "#151917", "", -6, 0) + many([[42, 32], [50, 29], [58, 32], [50, 35]], (x, y) => dot(x, y, 1.3, "#8D9692")),
  "paprika-mleta": solid(box(32, 44, 36, 51, 6), "#E5EDEF", "#B4C3C7", inside(box(35, 54, 30, 38, 4), shape(box(35, 54, 30, 38, 4), "#D2402A") + shape("M35 54H65V60Q50 66 35 59Z", "#F3F8F8")), -6, 0) + solid("M30 46V34Q30 24 50 24Q70 24 70 34V46Z", "#E5382A", "#AE2319", "", -6, 0) + many([[42, 32], [50, 29], [58, 32], [50, 35]], (x, y) => dot(x, y, 1.3, "#7C160F")),
  horcice: jar("#EDB62B", "#BF8612", "#F7F9F7", "#C9D4D6", shape("M28 60H72V80H28Z", "#2F6B3A") + at(48, 70, M.grains("#FFD75A", 1.6, 1.6), 0.8)),
  "sojova-omacka": bottle("#4A2A20", "#2C1610", ["#E5382A", "#AE2319"], "#F9EFD8", M.drop("#4A2A20")),
  "kokosove-mleko": tin("#F3F7F2", "#C5D3C9", M.coconut()),
  "arasidove-maslo": jar("#C88746", "#976027", "#2C7BE0", "#1B57A8", shape("M28 60H72V82H28Z", "#FFF3D8") + at(48, 71, nut.peanut(0, 0, -20))),
  arasidy: pouch("#E0762A", "#AB5213", handful(nut.peanut)),
  mandle: pouch("#3E7CB8", "#285784", handful(nut.almond)),
  "vlasske-orechy": pouch("#6B8F3A", "#4A6823", handful(nut.walnut)),
  slunecnice: pouch("#F2B01E", "#C08206", handful(nut.seed)),
  rozinky: pouch("#7B4B9E", "#563073", handful(nut.raisin)),
  chia: pouch("#3C5B57", "#263D3A", many([[-9, -9], [-2, -11], [6, -8], [-12, -1], [-5, -3], [2, -3], [10, -1], [-9, 6], [-1, 5], [6, 6], [-4, 12], [3, 12], [11, 11], [12, -11]], (x, y) => oval(x, y, 2.2, 1.6, "#33383A", 30) + dot(x - 0.6, y - 0.5, 0.6, "#C9CFD0")), "#E6EDE9"),
  vlocky: carry("#D8392C", "#A0241A", dot(0, 0, 17, "#FFF6E0") + M.grains("#D9A652", 3, 4.2)),
  musli: carry("#8456B0", "#5D3884", dot(0, 0, 17, "#FFF6E0") + M.grains("#C98A3A", 2.6, 4) + many([[-5, -4], [7, 2], [-2, 9]], (x, y) => dot(x, y, 3, "#E8352E"))),
  hummus: tub("#F1D9A8", "#CBAE72", shape("M-13 2C-8 -7 8 -7 13 2C8 8 -8 8 -13 2Z", "#FFF3D8") + line("M-6 1C-2 -4 5 -2 3 2", "#E0762A", 2.4), "#2F8F7F", "#1D655A"),
  majoneza: jar("#FFF8DC", "#E2D3A0", "#2C7BE0", "#1B57A8", shape("M28 60H72V80H28Z", "#FFD34A") + at(48, 70, oval(0, 0, 7, 8.500, "#fff") + dot(0, 1, 3.6, "#F2A91C"))),
  kecup: solid("M44 12H56L59 26C70 32 72 42 72 52V88Q72 95 65 95H35Q28 95 28 88V52C28 42 30 32 41 26Z", "#DB3022", "#9E1C12", "", -8, 0) + shape("M44 12H56L58 22H42Z", "#F3F7F8") + shape("M28 56H72V80H28Z", "#FFF8E6") + dusk("M64 56H72V80H64Z", 0.12) + at(48, 68, M.tomato(), 0.85) + shine("M33 46Q33 38 38 34V52H33Z", 0.35),
  "okurky-nakladane": jar("#D3DE9C", "#A1B064", "#4CAF50", "#2F8438", many([[37, 4], [50, -3], [63, 5]], (x, t) => `<g transform="rotate(${t} ${x} 70)">${solid(box(x - 6, 50, 12, 38, 6), "#6E9A34", "#4C7020", many([[x - 2, 58], [x + 1, 66], [x - 2, 74], [x + 1, 81]], (a, b) => dot(a, b, 1, "#A7C767")), -2.500, -1)}</g>`)),
  dzem: jar("#C4203F", "#861029", "#F8FBF9", "#CFDADD", shape("M28 60H72V82H28Z", "#FFF8E8") + at(48, 71, M.strawberry(), 0.75)) + inside(box(27, 24, 46, 15, 3), many([[30], [42], [54], [66]], (x) => shape(box(x - 3, 24, 6, 15), "#E5382A", ' opacity=".75"')) + shape("M27 29H73V34H27Z", "#E5382A", ' opacity=".55"')),

  // sladké a slané
  kakao: solid(box(26, 32, 48, 63, 5), "#6B3B22", "#432112", shape("M26 50H74V80H26Z", "#F8E9CF") + dusk("M66 50H74V80H66Z", 0.12), -8, 0) + solid(box(23, 22, 54, 12, 3), "#D8A64A", "#A97A22", "", -8, 0) + at(48, 65, oval(0, 0, 8, 13, "#8A4B28", 35) + line("M-5 8Q-1 -1 6 -8M-8 3Q-4 -4 2 -10", "#5E2F17", 1.6)),
  cokolada: bar("#E5382A", "#AE2319", "#9A5A34", "#6E3B1E") + at(49, 72, M.heart("#FFD34A"), 0.95),
  "cokolada-horka": bar("#2B302D", "#131715", "#4B2A1A", "#2C160C") + at(49, 72, M.heart("#E9C25A"), 0.95),
  susenky: many([[50, 88, 0], [48, 76, 1], [52, 64, 0]], (x, y) => solid(box(x - 33, y - 6, 66, 13, 6), "#D9A05A", "#AB7432", many([[-20], [-6], [9], [22]], (a) => dot(x + a, y, 2.4, "#5E3419")), -5, -2)) + solid(ball(50, 38, 22), "#E3AD68", "#B17A38", many([[-9, -7], [4, -11], [10, 1], [-3, 3], [-11, 8], [5, 12]], (a, b) => dot(50 + a, 38 + b, 3, "#5E3419")), -5, -3),
  chipsy: solid("M18 14L24 18L30 14L36 18L42 14L48 18L54 14L60 18L66 14L72 18L82 14C76 40 76 68 82 95L74 91L68 95L62 91L56 95L50 91L44 95L38 91L32 95L26 91L18 95C24 68 24 40 18 14Z", "#F2B01E", "#BF8206", "", -8, 0) + dot(49, 56, 19, "#E5382A") + at(44, 58, oval(0, 0, 10, 7.500, "#FFE08A", -20) + oval(9, -5, 9, 6.500, "#FFD04A", 15)) + shine("M26 24H30C32 46 31 66 28 86H25C28 66 29 46 26 24Z", 0.35),
  popcorn: floret([[28, 34, 10], [42, 26, 11], [58, 26, 11], [72, 34, 10], [36, 40, 10], [50, 38, 12], [64, 40, 10]], "#FFF6DC", "#E6CF98") + many([[38, 25], [55, 33], [68, 31], [31, 36]], (x, y) => dot(x, y, 2.6, "#F3C95C")) + solid("M20 42H80L73 91Q72.500 95 68 95H32Q27.500 95 27 91Z", "#F8FBF9", "#CFDADD", shape("M20 42H32L38 95H27Z", "#E5382A") + shape("M44 42H56V95H46Z", "#E5382A") + shape("M68 42H80L73 95H63Z", "#B5261B"), -6, 0),
  "instantni-nudle": solid("M18 44H82L74 90Q73 95 68 95H32Q27 95 26 90Z", "#E5382A", "#AE2319", shape("M18 60H82L80 76H20Z", "#FFD34A"), -8, 0) + solid(box(14, 36, 72, 10, 4), "#F8FBF9", "#CFDADD", "", -8, 0) + line("M30 36C28 24 38 24 37 32C36 22 48 20 47 32C48 20 60 22 58 32C60 24 70 26 68 36", "#FFD873", 4.500) + line("M66 34L88 8M72 36L95 14", "#A9713A", 3.400) + at(48, 68, M.wave("#AE2319"), 0.8),

  // nápoje
  voda: solid("M42 14H58V24C58 32 70 36 70 48V89Q70 95 64 95H36Q30 95 30 89V48C30 36 42 32 42 24Z", "#BFE3F7", "#85BFE0", "", -8, 0) + solid(box(40, 5, 20, 11, 2.500), "#2C7BE0", "#1B57A8", "", -6, 0) + shape("M30 54H70V74H30Z", "#2C7BE0") + dusk("M62 54H70V74H62Z") + at(48, 64, M.drop("#fff"), 0.62) + line("M34 80H66M34 86H66", "#85BFE0", 2) + shine("M34 50Q34 42 39 39V50H34Z", 0.8),
  cola: solid("M42 12H58V24C58 34 69 38 69 50C69 58 65 62 65 68C65 74 70 78 70 86Q70 95 63 95H37Q30 95 30 86C30 78 35 74 35 68C35 62 31 58 31 50C31 38 42 34 42 24Z", "#5A2A1B", "#331409", "", -7, 0) + solid(box(40, 4, 20, 10, 2.500), "#E5382A", "#AE2319", "", -6, 0) + shape("M31 48H69C69 58 65 62 65 70H35C35 62 31 58 31 48Z", "#E5382A") + line("M34 58C42 52 52 66 66 56", "#fff", 3.4) + shine("M35 44Q36 38 41 35V44H35Z", 0.35),
  energy: solid("M32 18L36 12H64L68 18V88L64 95H36L32 88Z", "#2E3A52", "#1A2233", "", -8, 0) + shape("M36 12H64L66 15H34Z", "#DCE4E8") + shape("M32 70L68 34V88L64 95H36L32 88Z", "#3BA0E0", ' opacity=".9"') + at(50, 52, M.bolt("#FFD02B"), 1.4) + shine("M36 22H39V84H36Z", 0.35),
  dzus: line("M58 20L64 4L74 3", "#E5382A", 3.6) + shape("M62 35H76V95H62Z", "#D06A08") + shape("M62 35L67 19L76 35Z", "#B85A04") + shape("M24 35H62V95H24Z", "#FF9A1F") + shape("M24 35L29 19H67L62 35Z", "#FFB654") + dot(43, 62, 14, "#FFE3B3") + dot(43, 62, 11.500, "#FF8A1E") + many([[0], [45], [90], [135]], (t) => `<g transform="rotate(${t} 43 62)">${line("M43 51V73", "#FFE3B3", 1.6)}</g>`) + shine("M27 38H30V90H27Z", 0.4),
  kava: pouch("#4A3128", "#2C1A13", M.coffee(), "#F3E3CB"),
  caj: carry("#2F8F5A", "#1C643C", dot(0, 0, 17, "#F3FBEF") + M.leaf()) + line("M50 25Q56 14 72 20Q84 25 83 44", "#8FA3A8", 1.8) + shape(box(76, 43, 14, 17, 2), "#FFD34A") + dusk(box(76, 43, 14, 17, 2), 0.05) + at(83, 52, M.leaf("#E08A12", "#E08A12"), 0.32),
  pivo: solid("M44 14H56V30C56 40 68 42 68 55V89Q68 95 62 95H38Q32 95 32 89V55C32 42 44 40 44 30Z", "#8A4E1E", "#5A2E0E", "", -7, 0) + solid(box(42, 6, 16, 9, 2), "#F2C02E", "#BC8C0C", "", -5, 0) + shape("M32 58H68V83H32Z", "#FBF6E2") + dusk("M61 58H68V83H61Z", 0.14) + at(49, 70, dot(0, 0, 9.500, "#2F8438") + M.wheat("#FFD75A"), 0.75) + shape("M44 24H56V30H44Z", "#FBF6E2") + shine("M36 54Q36 48 40 45V56H36Z", 0.4),
  vino: solid("M43 14H57V36C57 44 69 46 69 58V89Q69 95 63 95H37Q31 95 31 89V58C31 46 43 44 43 36Z", "#2F4A38", "#182A1F", "", -7, 0) + solid(box(42, 4, 16, 22, 2.500), "#8E1F3C", "#5E0F25", "", -5, 0) + shape("M31 62H69V84H31Z", "#F8F1E2") + dusk("M62 62H69V84H62Z", 0.14) + at(49, 73, many([[-5, -3], [1, -4], [6, -2], [-2, 2], [4, 3], [1, 8]], (x, y) => dot(x, y, 3.400, "#8E1F3C")), 0.9) + shine("M35 56Q35 51 39 48V58H35Z", 0.35),

  // koření
  majoranka: spice("#7E9A4E", "#4E7A2E", "#33541C"),
  "kmin-rimsky": spice("#A9793C", "#8A5A2B", "#5F3B18"),
  chilli: spice("#B3261A", "#2B302D", "#151917"),
  kari: spice("#E0A21E", "#D06A08", "#9A4C04"),

  // co není ve foods.json
  jidlo: solid("M12 52H88L80 89Q79 95 73 95H27Q21 95 20 89Z", "#F3F8F8", "#BFCFD2", shape("M16 66H84L80 89Q79 95 73 95H27Q21 95 20 89Z", "#E8923C") + many([[32, 76], [48, 72], [64, 78], [40, 87], [57, 88], [73, 71]], (x, y) => dot(x, y, 4, "#C5521F")) + many([[40, 72], [56, 80], [30, 86], [70, 85]], (x, y) => oval(x, y, 3, 1.6, "#4B9437", 30)), -5, 0) + solid(box(8, 42, 84, 12, 5), "#2FA39A", "#1D746D", "", -8, 0) + shine("M20 58H24L28 88H25Z", 0.6),
  neznamy: solid("M22 34L50 24L78 34V84L50 95L22 84Z", "#D8B98C", "#B08F5E", "", 0, 0) + shape("M50 45L78 34V84L50 95Z", "#B08F5E") + shape("M22 34L50 24L78 34L50 45Z", "#EBD3AC") + shape("M43 26.500L71 36.700V48L64 51V39.500L36 29Z", "#F7EBD2"),
  doplnky: solid("M30 38H70V88Q70 95 63 95H37Q30 95 30 88Z", "#F08A1C", "#B8620B", shape("M30 54H70V80H30Z", PAPER) + dusk("M62 54H70V80H62Z", 0.12), -7, 0) + solid(box(26, 22, 48, 17, 4), "#F8FBF9", "#CFDADD", line("M34 22V39M42 22V39M50 22V39M58 22V39M66 22V39", "#CFDADD", 2), -7, 0) + at(48, 67, solid(box(-12, -5, 24, 10, 5), "#E5382A", "#AE2319", shape("M0 -6H14V6H0Z", "#FFF3D6"), 0, -2), 1, -24),
};

// --- samolepka -----------------------------------------------------------------------------------

/** Šířka bílého okraje a plátno, na které se i s ním vejde. */
const RIM = 4;
const VIEW = [-5, -5, 110, 110];

/** Stejná kresba bílá a o okraj tlustší. Ořezané skupiny zastoupí jen jejich obrys. */
function rim(body) {
  const outlines = new Map([...body.matchAll(/<clipPath id="(\w+)"><path d="([^"]+)"\/><\/clipPath>/g)].map(([, id, d]) => [id, d]));
  const tags = body.replace(/<clipPath.*?<\/clipPath>/g, "").match(/<[^>]+>/g) ?? [];
  let out = "";
  let hidden = 0;
  for (const tag of tags) {
    const clip = tag.match(/^<g clip-path="url\(#(\w+)\)">/)?.[1];
    if (hidden) hidden += tag.startsWith("<g") ? 1 : tag === "</g>" ? -1 : 0;
    else if (clip || tag.startsWith("<g opacity")) {
      hidden = 1;
      if (clip) out += `<path d="${outlines.get(clip)}"/>`;
    } else if (!/ opacity="/.test(tag)) {
      out += tag.replace(/ stroke="[^"]+" stroke-width="([\d.]+)"/, (_, w) => ` stroke-width="${Number(w) + 2 * RIM}"`).replace(/ fill="(#\w+)"/, "");
    }
  }
  return `<g fill="#fff" stroke="#fff" stroke-width="${2 * RIM}" stroke-linejoin="round">${out}</g>`;
}

/** Kde na plátně kresba opravdu je: střed a rozměry v podílech plátna. */
async function extent(svg) {
  const { data, info } = await sharp(Buffer.from(svg)).resize(220).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let [left, top, right, bottom] = [info.width, info.height, 0, 0];
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * info.channels + 3] < 128) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  return [(left + right) / 2, (top + bottom) / 2, right - left, bottom - top].map((v) => Math.round((v / info.width) * 1000) / 1000);
}

const extents = {};
mkdirSync(OUT, { recursive: true });
for (const [id, body] of Object.entries(ART)) {
  // Zápisy jako 69.500 jsou jen kvůli čitelnosti řádků, do souboru patří 69.5.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW.join(" ")}">${rim(body)}${body}</svg>`.replace(/(\.\d*?[1-9])0+(?=[^\d])/g, "$1");
  extents[id] = await extent(svg);
  writeFileSync(path.join(OUT, `${id}.svg`), svg);
}
writeFileSync(path.join("src", "lib", "food-art.json"), `{\n${Object.entries(extents).map(([id, e]) => `${JSON.stringify(id)}:${JSON.stringify(e)}`).join(",\n")}\n}\n`);
console.log(`${Object.keys(ART).length} obrázků → ${OUT}`);
