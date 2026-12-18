import { POSIZIONI, RUOLI } from "@/lib/ruoli";
import { Scelta } from "@/components/ui";

// Ruolo (uno) e posizioni in cui il giocatore può giocare (più di una).
export function CampiRuoloPosizioni({
  ruolo,
  posizioni = [],
}: {
  ruolo?: string | null;
  posizioni?: string[];
}) {
  const scelte = new Set(posizioni);
  return (
    <>
      <Scelta etichetta="Ruolo" name="ruolo" defaultValue={ruolo ?? ""}>
        <option value="">— Non indicato —</option>
        {RUOLI.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </Scelta>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Posizioni</legend>
        <p className="mb-2 text-xs text-slate-500">Tocca tutte le posizioni in cui può giocare.</p>
        <div className="space-y-2">
          {POSIZIONI.map((g) => (
            <div key={g.gruppo} className="flex flex-wrap gap-2">
              {g.voci.map((v) => (
                <label
                  key={v.sigla}
                  title={v.nome}
                  className="inline-flex min-h-10 min-w-12 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-700 select-none has-checked:border-emerald-700 has-checked:bg-emerald-700 has-checked:text-white"
                >
                  <input
                    type="checkbox"
                    name="posizioni"
                    value={v.sigla}
                    defaultChecked={scelte.has(v.sigla)}
                    className="sr-only"
                  />
                  {v.sigla}
                </label>
              ))}
            </div>
          ))}
        </div>
      </fieldset>
    </>
  );
}

