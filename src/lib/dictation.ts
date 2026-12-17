import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";

/**
 * Řeč na text přes rozpoznávač v telefonu, stejně jako v BetterNotes.
 * Android poslouchání po chvíli ticha sám ukončí, takže se pouští znovu a úseky se skládají za sebe.
 */
const LANGUAGE = "cs-CZ";
/** Bez pauzy před dalším úsekem se rozpoznávač v Androidu zakousne. */
const RESTART_MS = 350;
/** Konečný přepis přichází až po konci řeči. */
const FINAL_WAIT_MS = 1200;
const WATCHDOG_MS = 1000;
/** Kratší úsek beze slova není ticho, ale porucha. */
const TOO_QUICK_MS = 900;
const MAX_BROKEN = 4;
const QUIET_LIMIT_MS = 20_000;

const NO_MICROPHONE = "Bez mikrofonu tě neslyším. Povol ho v nastavení telefonu, nebo to napiš.";
const NO_RECOGNIZER = "Telefon nemá rozpoznávač řeči. Napiš to sem.";
const BROKEN = "Poslouchání se přerušilo. Zkus to znovu, nebo to dopiš.";

const join = (a: string, b: string) => [a, b].filter(Boolean).join(" ");

/**
 * `onText` dostává pokaždé celý přepis od spuštění. `onEnd` přijde jednou, s důvodem, když to neskončilo samo.
 * Vrací funkci na zastavení.
 */
export async function dictate(onText: (spoken: string) => void, onEnd: (problem?: string) => void): Promise<(() => void) | undefined> {
  if (!Capacitor.isNativePlatform()) return void onEnd("Mluvit jde jen v telefonu. Tady to napiš.");
  const { available } = await SpeechRecognition.available();
  if (!available) return void onEnd(NO_RECOGNIZER);
  const { speechRecognition } = await SpeechRecognition.requestPermissions();
  if (speechRecognition !== "granted") return void onEnd(NO_MICROPHONE);

  let done = false;
  /** Konec úseku hlásí plugin několika cestami, počítá se jen první. */
  let live = false;
  let committed = "";
  let partial = "";
  let broken = 0;
  let segmentAt = 0;
  let heardAt = Date.now();
  let timer: number | undefined;

  const finish = (problem?: string) => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    window.clearInterval(watchdog);
    void SpeechRecognition.removeAllListeners();
    onEnd(problem);
  };
  const listen = () => {
    if (done) return;
    committed = join(committed, partial);
    partial = "";
    segmentAt = Date.now();
    live = true;
    SpeechRecognition.start({ language: LANGUAGE, partialResults: true, popup: false, maxResults: 1 }).catch((e: unknown) => {
      if (/permission/i.test(String(e))) finish(NO_MICROPHONE);
      else ended(RESTART_MS);
    });
  };
  const ended = (delay: number) => {
    if (done || !live) return;
    live = false;
    broken = !partial && Date.now() - segmentAt < TOO_QUICK_MS ? broken + 1 : 0;
    if (broken >= MAX_BROKEN) return finish(BROKEN);
    if (Date.now() - heardAt > QUIET_LIMIT_MS) return finish();
    window.clearTimeout(timer);
    timer = window.setTimeout(listen, delay);
  };

  await SpeechRecognition.removeAllListeners();
  await SpeechRecognition.addListener("partialResults", ({ matches }) => {
    if (done || !matches?.[0]) return;
    [partial] = matches;
    heardAt = Date.now();
    onText(join(committed, partial));
  });
  await SpeechRecognition.addListener("listeningState", ({ status }) => {
    if (status === "stopped") ended(FINAL_WAIT_MS);
  });
  // „Nic jsem neslyšel“ plugin posílá na už vyřízené volání, takže sem nedorazí a úsek skončí potichu.
  const watchdog = window.setInterval(() => {
    if (!live || Date.now() - segmentAt < WATCHDOG_MS) return;
    SpeechRecognition.isListening().then(({ listening }) => !listening && ended(RESTART_MS)).catch(() => undefined);
  }, WATCHDOG_MS);
  listen();

  return () => {
    void SpeechRecognition.stop().catch(() => undefined);
    finish();
  };
}
