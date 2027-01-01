import { SceltaCompetizione } from "@/components/scelta-competizione";
import { Campo } from "@/components/ui";
import { LuogoPartita } from "@/components/luogo-partita";
import type { CampoConLuogo } from "@/lib/luoghi";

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
  competizione_id?: string | null;
  campo_id?: string | null;
  configurazione_id?: string | null;
  parte?: number | null;
};

export function CampiPartita({
  valori = {},
  competizioni,
  campi,
}: {
  valori?: ValoriPartita;
  competizioni?: { id: string; nome: string; tipo: string }[];
  campi: CampoConLuogo[];
}) {
  return (
    <>
      <Campo etichetta="Avversario" name="avversario" required defaultValue={valori.avversario ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Campo etichetta="Data" name="data" type="date" required defaultValue={valori.data ?? ""} />
        <Campo etichetta="Ora" name="ora" type="time" defaultValue={valori.ora?.slice(0, 5) ?? ""} />
      </div>
      <LuogoPartita campi={campi} valori={valori} />

      {competizioni ? <SceltaCompetizione competizioni={competizioni} valore={valori.competizione_id ?? ""} /> : null}

      <fieldset className="rounded-xl border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Formato</legend>
        <div className="grid grid-cols-2 gap-3">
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
