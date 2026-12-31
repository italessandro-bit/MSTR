"use client";

import { useState } from "react";
import { Campo, Scelta } from "@/components/ui";

const TIPI = { campionato: "Campionato", torneo: "Torneo", coppa: "Coppa" } as const;

// Competizione della partita: una di quelle della squadra, amichevole, o una nuova.
export function SceltaCompetizione({
  competizioni,
  valore,
}: {
  competizioni: { id: string; nome: string; tipo: string }[];
  valore: string; // id, "" per amichevole
}) {
  const [scelta, setScelta] = useState(valore);
  const gruppi = (Object.keys(TIPI) as (keyof typeof TIPI)[])
    .map((t) => ({ tipo: t, voci: competizioni.filter((c) => c.tipo === t) }))
    .filter((g) => g.voci.length > 0);

  return (
    <div className="space-y-3">
      <Scelta etichetta="Competizione" name="competizione_id" value={scelta} onChange={(e) => setScelta(e.target.value)}>
        <option value="">Amichevole</option>
        {gruppi.map((g) => (
          <optgroup key={g.tipo} label={TIPI[g.tipo]}>
            {g.voci.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </optgroup>
        ))}
        <option value="nuova">+ Nuova competizione…</option>
      </Scelta>
      {scelta === "nuova" ? (
        <div className="grid grid-cols-[1fr_auto] gap-3 rounded-xl bg-slate-50 p-3">
          <Campo etichetta="Nome" name="competizione_nome" required placeholder="Es. Under 14 Provinciale – Girone B" autoComplete="off" />
          <Scelta etichetta="Tipo" name="competizione_tipo" defaultValue="campionato">
            {Object.entries(TIPI).map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </Scelta>
        </div>
      ) : null}
    </div>
  );
}
