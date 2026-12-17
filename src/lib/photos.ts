import { useEffect, useState } from "react";

const STORE = "fotky";
/** Server s fotkami bývá přetížený, tak se to zkouší, dokud je na fotku vidět. */
const AGAIN_MS = 20_000;
const opened = new Map<string, Promise<string>>();

/** Fotka se stáhne jednou a zůstane v telefonu, takže je vidět i bez signálu. */
async function stored(url: string): Promise<string> {
  const cache = await caches.open(STORE);
  let photo = await cache.match(url);
  if (!photo) {
    photo = await fetch(url);
    if (!photo.ok) throw new Error(`Fotka: ${photo.status}`);
    await cache.put(url, photo.clone());
  }
  return URL.createObjectURL(await photo.blob());
}

/** Adresa, ze které jde fotku hned ukázat. Dokud není stažená, nic. */
export function usePhoto(img: string | undefined): string | undefined {
  const own = img?.startsWith("data:");
  const [photo, setPhoto] = useState<{ img: string; src: string }>();
  const [failed, setFailed] = useState(0);
  useEffect(() => {
    if (!img || own) return;
    let off = false;
    let again: number | undefined;
    const loading = opened.get(img) ?? stored(img);
    opened.set(img, loading);
    loading.then((src) => !off && setPhoto({ img, src }), () => {
      opened.delete(img);
      if (!off) again = window.setTimeout(() => setFailed((n) => n + 1), AGAIN_MS);
    });
    return () => {
      off = true;
      window.clearTimeout(again);
    };
  }, [img, own, failed]);
  return own ? img : photo?.img === img ? photo?.src : undefined;
}

/** Na dlaždici v lednici i v hlavičce stačí a v databázi zabere kolem 10 kB. */
const SIDE = 320;

/** Vlastní fotka se ukládá přímo k výrobku, takže ji uvidí i spolubydlící. */
export async function photoFrom(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.7);
}
