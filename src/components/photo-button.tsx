"use client";

import { photoFrom } from "@/lib/photos";
import { notify } from "@/lib/toast";

/** Otevře foťák a vrátí zmenšenou fotku. Vzhled si obal oblékne sám. */
export function PhotoButton({ onPhoto, className = "", children }: { onPhoto: (img: string) => void; className?: string; children: React.ReactNode }) {
  return (
    <label className={`relative cursor-pointer has-focus-visible:outline-2 ${className}`}>
      {children}
      <input
        type="file" accept="image/*" capture="environment" className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => {
          const [file] = e.target.files ?? [];
          e.target.value = "";
          if (file) photoFrom(file).then(onPhoto, () => notify("Tuhle fotku neumím otevřít."));
        }}
      />
    </label>
  );
}
