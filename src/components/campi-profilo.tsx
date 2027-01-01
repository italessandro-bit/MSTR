import { CampoCalcio, FormazioneCampo, ZoneCampo } from "@/components/campo-calcio";
import {
  FASI,
  ORDINE_FASI,
  faseDi,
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


// Colori delle zone sulla mappa, uno per domanda (zona e legenda)
const TINTE = [
  { zona: "bg-amber-300/60", punto: "bg-amber-300" },
  { zona: "bg-sky-300/60", punto: "bg-sky-300" },
  { zona: "bg-rose-400/60", punto: "bg-rose-400" },
  { zona: "bg-violet-400/60", punto: "bg-violet-400" },
  { zona: "bg-lime-300/60", punto: "bg-lime-300" },
  { zona: "bg-orange-400/60", punto: "bg-orange-400" },
];

// Mappa di un profilo: due campi (con la palla, senza palla) con la formazione
// e le zone delle risposte date. Ogni domanda ha il suo colore.
export function MappaProfilo({ profilo, catalogo, giocatori }: { profilo: Profilo; catalogo: Catalogo; giocatori: number }) {
  const gruppi = (["Con la palla", "Senza palla"] as const).map((g) => {
    const strati: { colore: (typeof TINTE)[number]; titolo: string; testo: string; celle: number[] }[] = [];
    for (const id of ORDINE_FASI) {
      const f = FASI.find((x) => x.id === id)!;
      if (f.gruppo !== g) continue;
      const v = faseDi(profilo, id);
      for (const d of catalogo.filter((x) => x.fase === id)) {
        const scelte = (v.scelte[d.id] ?? []).map((oid) => d.opzioni.find((o) => o.id === oid)).filter((o) => o && o.zone.length);
        if (!scelte.length) continue;
        strati.push({
          colore: TINTE[strati.length % TINTE.length],
          titolo: `${f.titolo} · ${d.nome}`,
          testo: scelte.map((o) => o!.testo).join(", "),
          celle: [...new Set(scelte.flatMap((o) => o!.zone))],
        });
      }
    }
    return { g, strati };
  });
  if (!profilo.modulo && gruppi.every((x) => x.strati.length === 0)) return null;

  return (
    <div className="grid grid-cols-2 gap-3">
      {gruppi.map(({ g, strati }) => (
        <figure key={g}>
          <figcaption className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{g}</figcaption>
          <CampoCalcio className="w-full">
            {strati.map((s, i) => (
              <ZoneCampo key={i} colori={Object.fromEntries(s.celle.map((c) => [c, s.colore.zona]))} />
            ))}
            {g === "Con la palla" ? <FormazioneCampo modulo={profilo.modulo} giocatori={giocatori} posti={profilo.posizioni.base} /> : null}
            <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[9px] font-bold text-white/80">▲ attacca</span>
          </CampoCalcio>
          {strati.length ? (
            <ul className="mt-1.5 space-y-0.5 text-[11px] leading-tight">
              {strati.map((s, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-sm ${s.colore.punto}`} />
                  <span>
                    <span className="text-slate-500">{s.titolo}:</span> {s.testo}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-400">Nessuna zona indicata.</p>
          )}
        </figure>
      ))}
    </div>
  );
}
