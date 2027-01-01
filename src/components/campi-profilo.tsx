import { CampoCalcio, DisegniCampo, FormazioneCampo, LegendaDisegni } from "@/components/campo-calcio";
import {
  FASI,
  ORDINE_FASI,
  riassuntoFase,
  testoOpzione,
  type Catalogo,
  type Profilo,
} from "@/lib/piano-gara";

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


// Mappa di un profilo: un campo per ogni fase disegnata (posizioni dei
// giocatori in quella fase, zone e frecce con la legenda numerata).
// Senza disegni mostra solo lo schieramento.
export function MappaProfilo({ profilo, catalogo, giocatori }: { profilo: Profilo; catalogo: Catalogo; giocatori: number }) {
  void catalogo;
  const base = profilo.posizioni.base;
  const fasi = ORDINE_FASI.filter((f) => profilo.disegni[f]?.length || profilo.posizioni[f]);
  if (!profilo.modulo && fasi.length === 0) return null;
  const quadri = fasi.length ? fasi : (["base"] as const);
  return (
    <div className="grid grid-cols-2 gap-3">
      {quadri.map((f) => {
        const disegni = f === "base" ? [] : (profilo.disegni[f] ?? []);
        const posti = f === "base" ? base : (profilo.posizioni[f] ?? base);
        return (
          <figure key={f}>
            <figcaption className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
              {f === "base" ? `Schieramento ${profilo.modulo ?? ""}` : FASI.find((x) => x.id === f)!.titolo}
            </figcaption>
            <CampoCalcio className="w-full">
              <FormazioneCampo modulo={profilo.modulo} giocatori={giocatori} posti={posti} />
              <DisegniCampo disegni={disegni} />
            </CampoCalcio>
            <LegendaDisegni disegni={disegni} />
          </figure>
        );
      })}
    </div>
  );
}
