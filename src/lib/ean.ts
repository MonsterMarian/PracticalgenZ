export type Code =
  | { kind: "product"; ean: string }
  /** Vnitřní kód obchodu u zboží od pultu. Formát váhy se mezi řetězci liší, proto se na ni appka zeptá. */
  | { kind: "weighed" }
  | { kind: "notFood" }
  | { kind: "invalid" };

function checksumOk(code: string): boolean {
  const digits = [...code].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check;
}

export function readCode(raw: string): Code {
  const code = raw.trim();
  // QR a jiné kódy nejsou jen číslice.
  if (!/^\d+$/.test(code)) return { kind: "notFood" };
  if (![8, 12, 13].includes(code.length) || !checksumOk(code)) return { kind: "invalid" };
  if (code.length === 13) {
    if (/^2\d/.test(code)) return { kind: "weighed" };
    if (/^97[789]/.test(code)) return { kind: "notFood" }; // časopisy a knihy
  }
  return { kind: "product", ean: code.length === 12 ? `0${code}` : code };
}
