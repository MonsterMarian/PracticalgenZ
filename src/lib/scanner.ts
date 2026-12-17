import { Capacitor } from "@capacitor/core";
import { BarcodeFormat, BarcodeScanner } from "@capacitor-mlkit/barcode-scanning";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

export const hasCamera = (): boolean => Capacitor.isNativePlatform();
export const openCameraSettings = (): Promise<void> => BarcodeScanner.openSettings();

/** Kamera čte tentýž kód mnohokrát za vteřinu. Znovu platí, až když na chvíli zmizí ze záběru. */
const GONE_MS = 1500;

/**
 * Spustí kameru pod stránkou a hlásí přečtené kódy. `onCode` vrací, jestli si kód vzal, jinak ho dostane znovu.
 * Vrací funkci na vypnutí, `null` znamená, že kameru uživatel nepovolil.
 */
export async function startScanner(onCode: (code: string) => boolean): Promise<(() => Promise<void>) | null> {
  const { camera } = await BarcodeScanner.requestPermissions();
  if (camera !== "granted" && camera !== "limited") return null;
  let last = "";
  let seenAt = 0;
  const listener = await BarcodeScanner.addListener("barcodesScanned", ({ barcodes }) => {
    const code = barcodes[0]?.rawValue;
    if (!code) return;
    const same = code === last && Date.now() - seenAt < GONE_MS;
    if (!same && !onCode(code)) return;
    [last, seenAt] = [code, Date.now()];
    if (!same) void Haptics.impact({ style: ImpactStyle.Medium });
  });
  document.documentElement.classList.add("scanning");
  await BarcodeScanner.startScan({
    formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE, BarcodeFormat.QrCode],
  });
  return async () => {
    document.documentElement.classList.remove("scanning");
    await listener.remove();
    await BarcodeScanner.stopScan();
  };
}
