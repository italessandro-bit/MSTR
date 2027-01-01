import {
  FASI,
  MAX_ALTERNATIVE,
  ORDINE_FASI,

  dimensioniDi,
  faseDi,
  riassuntoFase,
  testoOpzione,
  type Catalogo,
  type Dimensione,
  type Profilo,
} from "@/lib/piano-gara";

// Campi per descrivere un modo di giocare: modulo, alternative ("SE") e le
// fasi di gioco, con le domande della classificazione della società.
// Lo stesso modulo serve per l'avversario e per le nostre tattiche.
export function CampiProfilo({
  prefisso,
  valori,
  moduli,
  catalogo,
  contromosse = false,
}: {
  prefisso: string;
  valori: Profilo;
  moduli: string[];
  catalogo: Catalogo;
  contromosse?: boolean; // per l'avversario: cosa facciamo noi se cambia modulo
}) {
  const n = (k: string) => `${prefisso}.${k}`;
  const elencoModuli = valori.modulo && !moduli.includes(valori.modulo) ? [valori.modulo, ...moduli] : moduli;
  const condizioni = dimensioniDi(catalogo, "condizioni")[0];
  const gruppi = ["Con la palla", "Senza palla"] as const;

  return (
    <div className="space-y-3">
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-3">
        <legend className="px-1 text-sm font-bold">Modulo</legend>
        <SceltaModulo name={n("modulo")} valore={valori.modulo} moduli={elencoModuli} vuoto="Non so" />

        <p className="mb-1.5 mt-3 text-xs font-bold uppercase tracking-wide text-slate-500">Moduli alternativi: SE…</p>
        <div className="space-y-2">
          {Array.from({ length: MAX_ALTERNATIVE }, (_, i) => {
            const a = valori.alternative[i];
            return (
              <div key={i} className="space-y-2 rounded-xl bg-slate-50 p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select name={n(`alt${i}.quando`)} defaultValue={a?.quando ?? ""} className={classiInput} aria-label="Quando">
                    <option value="">Quando…</option>
                    {condizioni
                      ? opzioniVisibili(condizioni, a?.quando ? [a.quando] : []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.testo}
                          </option>
                        ))
                      : null}
                  </select>
                  <SceltaModulo name={n(`alt${i}.modulo`)} valore={a?.modulo ?? null} moduli={elencoModuli} vuoto="passa a…" />
                </div>
                <input name={n(`alt${i}.nota`)} defaultValue={a?.nota ?? ""} placeholder="Nota (facoltativa)" className={classiInput} />
                {contromosse ? (
                  <input
                    name={n(`alt${i}.contromossa`)}
                    defaultValue={a?.contromossa ?? ""}
                    placeholder="Allora noi… (contromossa)"
                    className={`${classiInput} border-emerald-300 bg-emerald-50/50`}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </fieldset>

      {gruppi.map((g) => (
        <div key={g} className="space-y-3">
          <p className="pt-1 text-xs font-bold uppercase tracking-wide text-slate-500">{g}</p>
          {ORDINE_FASI.map((id) => FASI.find((f) => f.id === id)!)
            .filter((f) => f.gruppo === g)
            .map((f) => {
              const v = faseDi(valori, f.id);
              const riassunto = riassuntoFase(catalogo, valori, f.id)
                .map((r) => r.testo)
                .join(" · ");
              const domande = dimensioniDi(catalogo, f.id);
              return (
                <details key={f.id} className="group rounded-2xl border border-slate-200 bg-white">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">{f.titolo}</span>
                      <span className={`block truncate text-xs ${riassunto ? "text-emerald-800" : "text-slate-500"}`}>
                        {riassunto || f.spiegazione}
                      </span>
                    </span>
                    <span className="text-slate-400 transition group-open:rotate-90">›</span>
                  </summary>
                  <div className="space-y-4 border-t border-slate-100 p-3">
                    {domande.map((d) => (
                      <Domanda key={d.id} d={d} name={n(d.id)} scelti={v.scelte[d.id] ?? []} />
                    ))}
                    {domande.length === 0 ? <p className="text-sm text-slate-500">Nessuna domanda per questa fase.</p> : null}
                    <textarea name={n(`${f.id}.note`)} defaultValue={v.note} rows={2} placeholder="Note (giocatori chiave, dettagli…)" className={classiInput} />
                  </div>
                </details>
              );
            })}
        </div>
      ))}

      <textarea name={n("note")} defaultValue={valori.note} rows={2} placeholder="Note generali" className={classiInput} />
    </div>
  );
}

const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Le risposte attive, più quelle tolte ma già scelte in questa scheda
function opzioniVisibili(d: Dimensione, scelti: string[]) {
  return d.opzioni.filter((o) => !o.archiviata || scelti.includes(o.id));
}

function SceltaModulo({ name, valore, moduli, vuoto }: { name: string; valore: string | null; moduli: string[]; vuoto: string }) {
  return (
    <select name={name} defaultValue={valore ?? ""} className={classiInput}>
      <option value="">{vuoto}</option>
      {moduli.map((m) => (
        <option key={m} value={m}>
          {m}
        </option>
      ))}
    </select>
  );
}

// Una domanda: pulsanti a scelta singola (con "Non so") o multipla
function Domanda({ d, name, scelti }: { d: Dimensione; name: string; scelti: string[] }) {
  const tipo = d.multipla ? "checkbox" : "radio";
  const voci = [
    ...opzioniVisibili(d, scelti).map((o) => ({ id: o.id, testo: o.archiviata ? `${o.testo} (tolta)` : o.testo })),
    ...(d.multipla ? [] : [{ id: "", testo: "Non so" }]),
  ];
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
        {d.nome}
        {d.multipla ? <span className="ml-1 font-normal normal-case text-slate-400">· anche più di una</span> : null}
      </p>
      {d.aiuto ? <p className="text-xs text-slate-500">{d.aiuto}</p> : null}
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {voci.map((v) => (
          <label key={v.id || "nessuno"} className="cursor-pointer">
            <input
              type={tipo}
              name={name}
              value={v.id}
              defaultChecked={v.id ? scelti.includes(v.id) : scelti.length === 0}
              className="peer sr-only"
            />
            <span
              className={`block rounded-full border px-3 py-1.5 text-xs font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-600/40 ${
                v.id
                  ? "border-slate-300 bg-white text-slate-700 peer-checked:border-emerald-700 peer-checked:bg-emerald-700 peer-checked:text-white"
                  : "border-dashed border-slate-300 bg-white text-slate-400 peer-checked:bg-slate-100 peer-checked:text-slate-600"
              }`}
            >
              {v.testo}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

// Sintesi in sola lettura di un profilo
export function RiassuntoProfilo({
  profilo,
  catalogo,
  vuoto = "Non ancora compilato.",
}: {
  profilo: Profilo;
  catalogo: Catalogo;
  vuoto?: string;
}) {
  const righe = [
    profilo.modulo
      ? {
          titolo: "Modulo",
          testo: [
            profilo.modulo,
            ...profilo.alternative.map((a) =>
              [a.quando ? (testoOpzione(catalogo, a.quando) ?? "").toLowerCase() : null, a.modulo].filter(Boolean).join(": "),
            ),
          ].join(" · "),
        }
      : null,
    ...ORDINE_FASI.map((id) => {
      const testo = riassuntoFase(catalogo, profilo, id)
        .map((r) => r.testo)
        .join(" · ");
      return testo ? { titolo: FASI.find((f) => f.id === id)!.titolo, testo } : null;
    }),
  ].filter((x): x is { titolo: string; testo: string } => Boolean(x));
  if (righe.length === 0) return <p className="text-sm text-slate-500">{vuoto}</p>;
  return (
    <dl className="space-y-1 text-sm">
      {righe.map((r) => (
        <div key={r.titolo} className="flex gap-2">
          <dt className="w-28 shrink-0 font-semibold text-slate-500">{r.titolo}</dt>
          <dd className="min-w-0 text-slate-800">{r.testo}</dd>
        </div>
      ))}
    </dl>
  );
}

