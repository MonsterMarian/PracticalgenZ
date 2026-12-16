import { Capacitor } from "@capacitor/core";
import { BarcodeFormat, BarcodeScanner } from "@capacitor-mlkit/barcode-scanning";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

export const hasCamera = (): boolean => Capacitor.isNativePlatform();
export const openCameraSettings = (): Promise<void> => BarcodeScanner.openSettings();

/** Tentýž kód čte kamera mnohokrát za vteřinu. */
const REPEAT_MS = 2500;

/**
 * Spustí kameru pod stránkou a hlásí přečtené kódy. Vrací funkci na vypnutí,
 * `null` znamená, že kameru uživatel nepovolil.
 */
export async function startScanner(onCode: (code: string) => void): Promise<(() => Promise<void>) | null> {
  const { camera } = await BarcodeScanner.requestPermissions();
  if (camera !== "granted" && camera !== "limited") return null;
  let last = "";
  let lastAt = 0;
  const listener = await BarcodeScanner.addListener("barcodesScanned", ({ barcodes }) => {
    const code = barcodes[0]?.rawValue;
    const now = Date.now();
    if (!code || (code === last && now - lastAt < REPEAT_MS)) return;
    [last, lastAt] = [code, now];
    void Haptics.impact({ style: ImpactStyle.Medium });
    onCode(code);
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
