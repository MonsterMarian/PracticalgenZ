"use client";

import { useState } from "react";
import { Mic, Plus, Square } from "lucide-react";
import { useMeal } from "@/components/use-meal";
import { WhenField } from "@/looks/klasik/add-flow";
import { EatPreview, ItemPicker } from "@/looks/klasik/item-parts";
import { AmountRow, Button, Field, Sheet } from "@/looks/klasik/ui";

/** Jídlo jednou větou: rozebere ji na suroviny, spočítá živiny a ubere je z lednice. */
export function SpeakSheet({ onClose }: { onClose: () => void }) {
  const meal = useMeal(onClose);
  const [picker, setPicker] = useState(false);
  const { parts, listening } = meal;
  return (
    <Sheet
      title="Co jíš?" onClose={onClose}
      footer={<Button className="flex-1" disabled={!meal.ready} onClick={meal.save}>{parts.some((p) => p.packs.length) ? "Zapsat a ubrat z lednice" : "Zapsat"}</Button>}
    >
      <div className="flex items-center gap-4">
        <button
          type="button" aria-label={listening ? "Přestat poslouchat" : "Mluvit"} aria-pressed={listening} onClick={meal.toggleListening}
          className={`press relative grid size-18 shrink-0 place-items-center rounded-full ${listening ? "bg-danger-fill text-white before:absolute before:inset-0 before:animate-ping before:rounded-full before:bg-danger-fill/40" : "bg-accent text-accent-foreground"}`}
        >
          {listening ? <Square size={24} className="relative fill-current" /> : <Mic size={30} className="relative" />}
        </button>
        <p role="status" className="leading-snug">
          <span className="block font-semibold">{listening ? "Poslouchám…" : parts.length ? "Doplnit můžeš hlasem i rukou" : "Řekni, co jíš a kolik"}</span>
          <span className="text-[0.9375rem] text-muted">{meal.problem ?? "Třeba: Tři vejce, osmina másla a tři plátky šunky, celkem je jich v balení osm."}</span>
        </p>
      </div>
      <Field label="Co jsem slyšel">
        <textarea rows={3} className="field field-sizing-content h-auto min-h-26 resize-none py-3 leading-snug" value={meal.text} onChange={(e) => meal.setText(e.target.value)} placeholder="Můžeš to sem i napsat" />
      </Field>
      {parts.length ? (
        <ul className="card divide-y">
          {parts.map((p) => <AmountRow key={p.item.ref} item={p.item} hint={meal.note(p)} value={p.g} onChange={(g) => meal.setAmount(p.item.ref, g)} onRemove={() => meal.remove(p.item.ref)} />)}
        </ul>
      ) : meal.text.trim() && !listening ? <p className="text-muted">Žádné jídlo jsem v tom nepoznal. Zkus to říct jinak, nebo ho vyber.</p> : null}
      {meal.unknown.length ? <p className="rounded-xl bg-warn-soft px-3.5 py-3 text-[0.9375rem] font-medium leading-snug text-warn">Neznám: {meal.unknown.join(", ")}. Vyber něco podobného.</p> : null}
      <Button look="soft" onClick={() => setPicker(true)}><Plus size={19} /> {parts.length ? "Přidat další" : "Vybrat ze seznamu"}</Button>
      {parts.length ? <EatPreview n={meal.total} /> : null}
      {parts.length ? <WhenField value={meal.at} onChange={meal.setAt} /> : null}
      {picker ? (
        <ItemPicker
          title="Co v tom bylo?" onClose={() => setPicker(false)}
          onPick={(ref) => {
            meal.add(ref);
            setPicker(false);
          }}
        />
      ) : null}
    </Sheet>
  );
}
