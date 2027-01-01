import { FASI, MAX_ALTERNATIVE, QUANDO, VELOCITA, ZONE, riassuntoFase, type Profilo, type Voce } from "@/lib/piano-gara";

// Campi per descrivere un modo di giocare: modulo, alternative ("SE") e le
// tre fasi del possesso. Lo stesso modulo serve per l'avversario e per noi.
export function CampiProfilo({
  prefisso,
  valori,
  moduli,
  contromosse = false,
}: {
  prefisso: string;
  valori: Profilo;
  moduli: string[];
  contromosse?: boolean; // per l'avversario: cosa facciamo noi se cambia modulo
}) {
  const n = (k: string) => `${prefisso}.${k}`;
  const elencoModuli = valori.modulo && !moduli.includes(valori.modulo) ? [valori.modulo, ...moduli] : moduli;

  return (
    <div className="space-y-3">
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-3">
        <legend className="px-1 text-sm font-bold">Modulo</legend>
        <SceltaModulo name={n("modulo")} valore={valori.modulo} moduli={elencoModuli} vuoto="Non so" />

        <p className="mb-1.5 mt-3 text-xs font-bold uppercase tracking-wide text-slate-500">Se cambia: moduli alternativi</p>
        <div className="space-y-2">
          {Array.from({ length: MAX_ALTERNATIVE }, (_, i) => {
            const a = valori.alternative[i];
            return (
              <div key={i} className="space-y-2 rounded-xl bg-slate-50 p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <SceltaModulo name={n(`alt${i}.modulo`)} valore={a?.modulo ?? null} moduli={elencoModuli} vuoto="—" />
                  <select name={n(`alt${i}.quando`)} defaultValue={a?.quando ?? "in_svantaggio"} className={classiSelect}>
                    {QUANDO.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.testo}
                      </option>
                    ))}
                  </select>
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

      {FASI.map((f) => {
        const v = valori.fasi[f.id];
        const riassunto = riassuntoFase(f, v);
        return (
          <details key={f.id} className="group rounded-2xl border border-slate-200 bg-white" open={!riassunto}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{f.titolo}</span>
                <span className="block truncate text-xs text-slate-500">{riassunto || f.spiegazione}</span>
              </span>
              <span className="text-slate-400 group-open:rotate-90">›</span>
            </summary>
            <div className="space-y-3 border-t border-slate-100 p-3">
              <Gruppo titolo="Modo">
                <Pulsanti tipo="radio" name={n(`${f.id}.modo`)} voci={f.modi} scelti={v.modo ? [v.modo] : []} />
              </Gruppo>
              <Gruppo titolo="Zona di campo">
                <Pulsanti tipo="checkbox" name={n(`${f.id}.zone`)} voci={ZONE} scelti={v.zone} />
              </Gruppo>
              <Gruppo titolo="Velocità">
                <Pulsanti tipo="radio" name={n(`${f.id}.velocita`)} voci={VELOCITA} scelti={v.velocita ? [v.velocita] : []} />
              </Gruppo>
              <Gruppo titolo="Giocate">
                <Pulsanti tipo="checkbox" name={n(`${f.id}.giocate`)} voci={f.giocate} scelti={v.giocate} />
              </Gruppo>
              <textarea name={n(`${f.id}.note`)} defaultValue={v.note} rows={2} placeholder="Note (giocatori chiave, dettagli…)" className={classiInput} />
            </div>
          </details>
        );
      })}

      <textarea name={n("note")} defaultValue={valori.note} rows={2} placeholder="Note generali" className={classiInput} />
    </div>
  );
}

const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";
const classiSelect = classiInput;

function SceltaModulo({ name, valore, moduli, vuoto }: { name: string; valore: string | null; moduli: string[]; vuoto: string }) {
  return (
    <select name={name} defaultValue={valore ?? ""} className={classiSelect}>
      <option value="">{vuoto}</option>
      {moduli.map((m) => (
        <option key={m} value={m}>
          {m}
        </option>
      ))}
    </select>
  );
}

function Gruppo({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{titolo}</p>
      {children}
    </div>
  );
}

// Scelte a pulsante: radio (una sola) o checkbox (più di una).
// Un radio già scelto si toglie scegliendo "Non so".
function Pulsanti({ tipo, name, voci, scelti }: { tipo: "radio" | "checkbox"; name: string; voci: Voce[]; scelti: string[] }) {
  const tutte = tipo === "radio" ? [...voci, { id: "", testo: "Non so" }] : voci;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tutte.map((v) => (
        <label key={v.id || "nessuno"} className="cursor-pointer">
          <input
            type={tipo}
            name={name}
            value={v.id}
            defaultChecked={v.id ? scelti.includes(v.id) : tipo === "radio" && scelti.length === 0}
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
  );
}

// Sintesi in sola lettura di un profilo
export function RiassuntoProfilo({ profilo, vuoto = "Non ancora compilato." }: { profilo: Profilo; vuoto?: string }) {
  const righe = [
    profilo.modulo
      ? {
          titolo: "Modulo",
          testo: [profilo.modulo, ...profilo.alternative.map((a) => `${a.modulo} ${(QUANDO.find((q) => q.id === a.quando)?.testo ?? "").toLowerCase()}`)].join(" · "),
        }
      : null,
    ...FASI.map((f) => {
      const v = profilo.fasi[f.id];
      const r = riassuntoFase(f, v);
      const g = v.giocate.map((id) => f.giocate.find((x) => x.id === id)?.testo).filter(Boolean);
      return r || g.length ? { titolo: f.titolo, testo: [r, g.join(", ")].filter(Boolean).join(" — ") } : null;
    }),
  ].filter((x): x is { titolo: string; testo: string } => Boolean(x));
  if (righe.length === 0) return <p className="text-sm text-slate-500">{vuoto}</p>;
  return (
    <dl className="space-y-1 text-sm">
      {righe.map((r) => (
        <div key={r.titolo} className="flex gap-2">
          <dt className="w-24 shrink-0 font-semibold text-slate-500">{r.titolo}</dt>
          <dd className="min-w-0 text-slate-800">{r.testo}</dd>
        </div>
      ))}
    </dl>
  );
}
