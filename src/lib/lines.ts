/** Při téhle délce řádku má nápis od kraje ke kraji nejhezčí poměr šířky a výšky. */
const IDEAL = 7;

/** Nehezké je příliš krátké slovo samo na řádku a předložka na jeho konci. */
function cost(lines: string[]): number {
  return lines.reduce((sum, line, i) => {
    const hanging = i < lines.length - 1 && /(^|\s)\S{1,2}$/.test(line);
    return sum + (line.length - IDEAL) ** 2 + (line.length < 4 ? 12 : 0) + (hanging ? 100 : 0);
  }, 0);
}

function splits(words: string[], most: number): string[][] {
  const whole = [words.join(" ")];
  if (most < 2 || words.length < 2) return [whole];
  return [whole, ...words.slice(1).flatMap((_, i) => splits(words.slice(i + 1), most - 1).map((rest) => [words.slice(0, i + 1).join(" "), ...rest]))];
}

/** Rozdělí název nejvýš do `most` řádků tak, aby byly podobně dlouhé. */
export function linesOf(text: string, most: number): string[] {
  return splits(text.trim().split(/\s+/), most).reduce((best, next) => (cost(next) < cost(best) ? next : best));
}