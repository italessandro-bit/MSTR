"use client";

import { useState } from "react";

const classi = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";

// Indirizzo del luogo con la mappa: anteprima di Google Maps, ricerca su
// Google Maps e link del punto esatto (copiato da "Condividi" in Maps).
// Invia "indirizzo" e "link_mappa".
export function IndirizzoMappa({ indirizzo, link, nome }: { indirizzo: string | null; link: string | null; nome: string | null }) {
  const [testo, setTesto] = useState(indirizzo ?? "");
  const [url, setUrl] = useState(link ?? "");
  const [cerca, setCerca] = useState(indirizzo ?? "");
  const q = [nome, cerca].filter(Boolean).join(", ");
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        Indirizzo
        <input
          name="indirizzo"
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          onBlur={() => setCerca(testo)}
          placeholder="Es. Via Deledda 10, Milano"
          className={classi}
        />
      </label>
      {q ? (
        <iframe
          title="Mappa"
          src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed`}
          className="h-48 w-full rounded-xl border border-slate-200"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : null}
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q || "campo sportivo")}`}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-sky-800"
      >
        📍 Cerca su Google Maps
      </a>
      <label className="block text-xs font-medium text-slate-600">
        Link di Google Maps (facoltativo)
        <input
          name="link_mappa"
          value={url}
          onChange={(e) => setUrl(e.target.value.trim())}
          inputMode="url"
          placeholder="Incolla il link da Maps → Condividi"
          className={`${classi} text-sm`}
        />
      </label>
      <p className="text-xs text-slate-500">
        In Google Maps trova il punto esatto (l&apos;ingresso, il parcheggio), tocca Condividi, copia il link e incollalo qui:
        &quot;Apri in Maps&quot; porterà lì.
      </p>
    </div>
  );
}
