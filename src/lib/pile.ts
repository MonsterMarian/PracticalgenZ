/**
 * Hromada věcí, které opravdu padají a opírají se o sebe.
 * Věc je tobolka: dva stejné kruhy spojené tyčkou, takže se láhev převalí a pomeranč odkutálí.
 * Rychlost se nikde neukládá, je to rozdíl polohy teď a v minulém kroku (Verletova metoda).
 */
interface End {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface Body {
  r: number;
  /** Půlka vzdálenosti středů obou kruhů. */
  half: number;
  /** Delší strana kresby je svislá. */
  upright: boolean;
  ends: [End, End];
}

export interface Vessel {
  /** Vrátí kruh, který vyjel ven, zpátky dovnitř. */
  hold: (end: End, r: number) => void;
  /** Kam to táhne, v px na krok². */
  pull: (end: End) => readonly [number, number];
  /** Odkud přijde n-tá nová věc veliká `size` px. */
  enter: (n: number, size: number) => readonly [number, number];
}

export const STEPS_PER_SECOND = 120;
export const GRAVITY = 2600 / STEPS_PER_SECOND ** 2;
const DRAG = 0.992;
const RUB = 0.03;
const GRIP = 0.2;
const ROUNDS = 8;

export function bodyOf(width: number, height: number, x: number, y: number, tilt: number, [vx, vy]: readonly [number, number] = [0, 0]): Body {
  const [short, long] = width < height ? [width, height] : [height, width];
  const upright = height >= width;
  const r = (short / 2) * 0.97;
  const half = Math.max((long - short) / 2, r * 0.12);
  const angle = tilt + (upright ? Math.PI / 2 : 0);
  const [ax, ay] = [Math.cos(angle) * half, Math.sin(angle) * half];
  const end = (sign: number): End => {
    const [ex, ey] = [x + sign * ax, y + sign * ay];
    return { x: ex, y: ey, px: ex - vx, py: ey - vy };
  };
  return { r, half, upright, ends: [end(-1), end(1)] };
}

/** Střed a natočení kresby. */
export function poseOf({ ends: [a, b], upright }: Body): { x: number; y: number; angle: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle: Math.atan2(b.y - a.y, b.x - a.x) - (upright ? Math.PI / 2 : 0) };
}

const slow = (e: End, share: number): void => {
  e.px += (e.x - e.px) * share;
  e.py += (e.y - e.py) * share;
};

function rod({ ends: [a, b], half }: Body): void {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const d = Math.hypot(dx, dy) || 1e-6;
  const f = (d - 2 * half) / d / 2;
  a.x += dx * f;
  a.y += dy * f;
  b.x -= dx * f;
  b.y -= dy * f;
}

function collide(one: Body, two: Body): void {
  const reach = one.r + two.r;
  // Těžší se hne míň, hmotnost roste s plochou.
  const share = two.r ** 2 / (one.r ** 2 + two.r ** 2);
  for (const a of one.ends) {
    for (const b of two.ends) {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d >= reach) continue;
      const f = ((reach - d) / d) * 0.9;
      a.x -= dx * f * share;
      a.y -= dy * f * share;
      b.x += dx * f * (1 - share);
      b.y += dy * f * (1 - share);
      slow(a, RUB);
      slow(b, RUB);
    }
  }
}

/** Posune všechno o jeden krok a vrátí největší pohyb v px. */
export function step(bodies: Body[], { hold, pull }: Vessel): number {
  for (const { ends } of bodies) {
    for (const e of ends) {
      const [vx, vy] = [(e.x - e.px) * DRAG, (e.y - e.py) * DRAG];
      const [gx, gy] = pull(e);
      e.px = e.x;
      e.py = e.y;
      e.x += vx + gx;
      e.y += vy + gy;
    }
  }
  for (let round = 0; round < ROUNDS; round++) {
    for (const b of bodies) rod(b);
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) collide(bodies[i], bodies[j]);
    for (const b of bodies) for (const e of b.ends) hold(e, b.r);
  }
  return Math.max(0, ...bodies.flatMap((b) => b.ends.map((e) => Math.hypot(e.x - e.px, e.y - e.py))));
}

/** Nechá všechno dopadnout najednou, bez animace. */
export function settle(bodies: Body[], vessel: Vessel): void {
  for (let i = 0; i < 12 * STEPS_PER_SECOND; i++) step(bodies, vessel);
}

/** Zlatý řez rozhodí věci po šířce tak, že se dvě po sobě nikdy nepotkají nad sebou. */
const scatter = (n: number) => (n * 0.618 + 0.35) % 1;
const fromAbove = (width: number) => (n: number, size: number) => [width * (0.2 + 0.6 * scatter(n)), -size - n * 56] as const;

/** Podlaha a dvě stěny. `lean` je náklon telefonu doprava, −1 až 1. */
export function floor(width: number, height: number, lean = 0): Vessel {
  return {
    pull: () => [GRAVITY * lean, GRAVITY],
    enter: fromAbove(width),
    hold: (e, r) => {
      e.x = Math.min(width - r, Math.max(r, e.x));
      if (e.y <= height - r) return;
      e.y = height - r;
      slow(e, GRIP);
    },
  };
}

export const RIM = 14;
/** Jak hranatá je síťovka: 2 je elipsa, víc se blíží obdélníku. */
export const BELLY = 2.6;

/** Síťovka: nad okrajem drží jen do šířky, pod ním se zužuje ke dnu. */
export function bag(width: number, height: number): Vessel {
  const cx = width / 2;
  const depth = height - RIM;
  return {
    pull: () => [0, GRAVITY],
    enter: fromAbove(width),
    hold: (e, r) => {
      if (e.y < RIM) {
        if (e.y > RIM - 3 * r) e.x = Math.min(width - r, Math.max(r, e.x));
        return;
      }
      const [u, v] = [(e.x - cx) / (cx - r), (e.y - RIM) / Math.max(1, depth - r)];
      const out = Math.abs(u) ** BELLY + v ** BELLY;
      if (out <= 1) return;
      const back = out ** (-1 / BELLY);
      e.x = cx + (e.x - cx) * back;
      e.y = RIM + (e.y - RIM) * back;
      slow(e, GRIP);
    },
  };
}

/** Pánev shora: všechno se shlukne doprostřed. */
export function pan(size: number): Vessel {
  const c = size / 2;
  return {
    pull: (e) => [(c - e.x) * 0.0016, (c - e.y) * 0.0016],
    enter: (n) => [c + c * 0.7 * Math.cos(n * 2.4), c + c * 0.7 * Math.sin(n * 2.4)],
    hold: (e, r) => {
      const [dx, dy] = [e.x - c, e.y - c];
      const d = Math.hypot(dx, dy);
      const most = Math.max(1, c * 0.94 - r);
      if (d <= most) return;
      e.x = c + (dx / d) * most;
      e.y = c + (dy / d) * most;
      slow(e, GRIP);
    },
  };
}
