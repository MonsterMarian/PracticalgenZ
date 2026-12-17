/** Verze vzhledu. Každá má vlastní obrazovky a styly v src/looks/<id>, data a výpočty mají společné. */
export const LOOKS = [
  ["klasik", "Klasika"],
  ["samolepky", "Samolepky"],
  ["regal", "Regál"],
] as const;
export type Look = (typeof LOOKS)[number][0];

const KEY = "practicgenz:look";
const FIRST: Look = LOOKS[0][0];

/** Volba platí jen v tomhle telefonu, ať si dva lidé v domácnosti nepřepínají vzhled navzájem. */
export function currentLook(): Look {
  try {
    const saved = localStorage.getItem(KEY);
    return LOOKS.find(([id]) => id === saved)?.[0] ?? FIRST;
  } catch {
    return FIRST;
  }
}

/** Appka se načte znovu, aby po staré verzi nezbyly styly ani otevřené listy. */
export function chooseLook(look: Look): void {
  try {
    localStorage.setItem(KEY, look);
  } catch {
    return;
  }
  location.reload();
}

/** Běží v <head> před prvním vykreslením, jinak by probliklo špatné pozadí. */
export const LOOK_SCRIPT = `document.documentElement.dataset.look=(function(){try{var l=localStorage.getItem("${KEY}");return ${JSON.stringify(LOOKS.map(([id]) => id))}.indexOf(l)<0?"${FIRST}":l}catch(e){return"${FIRST}"}})()`;