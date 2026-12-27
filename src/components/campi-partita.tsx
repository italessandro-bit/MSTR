import { Campo, Scelta } from "@/components/ui";

export type ValoriPartita = {
  data?: string;
  ora?: string | null;
  luogo?: string | null;
  avversario?: string;
  in_casa?: boolean;
  giocatori_per_parte?: number;
  numero_tempi?: number;
  durata_tempo_min?: number;
  rientri_ammessi?: boolean;
  max_sostituzioni?: number | null;
};

export function CampiPartita({
  valori = {},
  competizioni,
}: {
  valori?: ValoriPartita;
  competizioni?: string[]; // presente solo nella creazione
}) {
  return (
    <>
      <Campo etichetta="Avversario" name="avversario" required defaultValue={valori.avversario ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Campo etichetta="Data" name="data" type="date" required defaultValue={valori.data ?? ""} />
        <Campo etichetta="Ora" name="ora" type="time" defaultValue={valori.ora?.slice(0, 5) ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Scelta etichetta="Si gioca" name="in_casa" defaultValue={valori.in_casa === false ? "trasferta" : "casa"}>
          <option value="casa">In casa</option>
          <option value="trasferta">In trasferta</option>
        </Scelta>
        <Campo etichetta="Campo" name="luogo" defaultValue={valori.luogo ?? ""} placeholder="Facoltativo" />
      </div>

      {competizioni ? (
        <div className="grid grid-cols-2 gap-3">
          <Scelta etichetta="Tipo" name="competizione_tipo" defaultValue="campionato">
            <option value="campionato">Campionato</option>
            <option value="torneo">Torneo</option>
            <option value="coppa">Coppa</option>
            <option value="amichevole">Amichevole</option>
          </Scelta>
          <Campo
            etichetta="Competizione"
            name="competizione"
            list="elenco-competizioni"
            placeholder="Es. Allievi Regionali"
            autoComplete="off"
          />
          <datalist id="elenco-competizioni">
            {competizioni.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      ) : null}

      <fieldset className="rounded-xl border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Formato</legend>
        <div className="grid grid-cols-3 gap-3">
          <Campo
            etichetta="Giocatori"
            name="giocatori_per_parte"
            type="number"
            inputMode="numeric"
            min={3}
            max={11}
            defaultValue={valori.giocatori_per_parte ?? 11}
            required
          />
          <Campo
            etichetta="Tempi"
            name="numero_tempi"
            type="number"
            inputMode="numeric"
            min={1}
            max={6}
            defaultValue={valori.numero_tempi ?? 2}
            required
          />
          <Campo
            etichetta="Minuti"
            name="durata_tempo_min"
            type="number"
            inputMode="numeric"
            min={5}
            max={60}
            defaultValue={valori.durata_tempo_min ?? 40}
            required
          />
        </div>
        <div className="mt-3 grid grid-cols-2 items-end gap-3">
          <Campo
            etichetta="Max sostituzioni"
            name="max_sostituzioni"
            type="number"
            inputMode="numeric"
            min={0}
            max={30}
            defaultValue={valori.max_sostituzioni ?? ""}
            placeholder="Nessun limite"
          />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="rientri_ammessi"
              defaultChecked={valori.rientri_ammessi ?? false}
              className="h-5 w-5 accent-emerald-700"
            />
            Chi esce può rientrare
          </label>
        </div>
      </fieldset>
    </>
  );
}
