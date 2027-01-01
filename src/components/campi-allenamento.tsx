import { Campo } from "@/components/ui";
import { CampoEPorzioneClient } from "@/components/campo-e-porzione";
import type { CampoConLuogo } from "@/lib/luoghi";
import type { Rettangolo } from "@/lib/seduta";

const GIORNI = [
  { n: 1, sigla: "Lun" },
  { n: 2, sigla: "Mar" },
  { n: 3, sigla: "Mer" },
  { n: 4, sigla: "Gio" },
  { n: 5, sigla: "Ven" },
  { n: 6, sigla: "Sab" },
  { n: 7, sigla: "Dom" },
];

// Giorni della settimana da toccare (più di uno)
export function SceltaGiorni({ valori = [] }: { valori?: number[] }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-700">Giorni</legend>
      <div className="mt-1 grid grid-cols-7 gap-1.5">
        {GIORNI.map((g) => (
          <label
            key={g.n}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 select-none has-checked:border-sky-700 has-checked:bg-sky-700 has-checked:text-white"
          >
            <input type="checkbox" name="giorni" value={g.n} defaultChecked={valori.includes(g.n)} className="sr-only" />
            {g.sigla}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Orario({ ora, oraFine }: { ora?: string | null; oraFine?: string | null }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Campo etichetta="Dalle" name="ora" type="time" required defaultValue={ora?.slice(0, 5) ?? "18:00"} />
      <Campo etichetta="Alle" name="ora_fine" type="time" required defaultValue={oraFine?.slice(0, 5) ?? "19:30"} />
    </div>
  );
}

// Campo scelto tra quelli dei luoghi della società, raggruppati per luogo
export function SceltaCampo({ campi, valore }: { campi: CampoConLuogo[]; valore?: string | null }) {
  const perLuogo = new Map<string, { nome: string; campi: CampoConLuogo[] }>();
  for (const c of campi) {
    const chiave = c.luogo?.id ?? "-";
    const gruppo = perLuogo.get(chiave) ?? { nome: c.luogo?.nome ?? "Senza luogo", campi: [] };
    gruppo.campi.push(c);
    perLuogo.set(chiave, gruppo);
  }
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">Luogo e campo</span>
      <select
        name="campo"
        required
        defaultValue={valore ?? (campi.length === 1 ? campi[0].id : "")}
        className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900"
      >
        <option value="" disabled>
          Scegli…
        </option>
        {[...perLuogo.values()].map((g) => (
          <optgroup key={g.nome} label={g.nome}>
            {g.campi.map((c) => (
              <option key={c.id} value={c.id}>
                {g.nome} – {c.nome}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

// Campo e parte di campo insieme: la porzione si disegna sul campo scelto,
// con le sue misure. Invia "campo" e "porzione".
export function CampoEPorzione({
  campi,
  valore,
  porzione,
  configurazione,
  parte,
}: {
  campi: CampoConLuogo[];
  valore?: string | null;
  porzione?: Rettangolo | null;
  configurazione?: string | null;
  parte?: number | null;
}) {
  return (
    <CampoEPorzioneClient
      campi={campi}
      valore={valore ?? null}
      porzione={porzione ?? null}
      scelta={{ configurazione: configurazione ?? null, parte: parte ?? null }}
    />
  );
}
