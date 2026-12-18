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

// Squadra principale o squadra in più, con la spiegazione sotto.
export function SceltaLegame({ tipo, valore = "principale" }: { tipo: "giocatore" | "staff"; valore?: string }) {
  return (
    <div>
      <Scelta etichetta="Questa squadra è…" name="natura" defaultValue={valore}>
        <option value="principale">{tipo === "staff" ? "Il suo incarico principale" : "La sua squadra principale"}</option>
        <option value="secondaria">{tipo === "staff" ? "Una collaborazione in più" : "Una squadra in più"}</option>
      </Scelta>
      <p className="mt-1 text-xs text-slate-500">
        {tipo === "staff"
          ? "Scegli \"collaborazione\" se dà una mano a questa squadra ma il suo incarico principale è altrove."
          : "Di solito è la principale. Scegli \"squadra in più\" solo se fa parte stabilmente anche di questa squadra, mentre la sua squadra resta un'altra."}
      </p>
    </div>
  );
}
