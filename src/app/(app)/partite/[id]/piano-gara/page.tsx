import { Intestazione } from "@/components/ui";

const IDEE = [
  { titolo: "Avversario", testo: "Note sulla squadra avversaria, punti di forza e debolezze." },
  { titolo: "Formazione e alternative", testo: "Modulo previsto, titolari e cambi pianificati." },
  { titolo: "Palle inattive", testo: "Schemi su calci d'angolo, punizioni e rimesse." },
  { titolo: "Obiettivi della partita", testo: "Cosa vogliamo vedere, da rivedere a fine gara." },
];

export default async function PianoGara({ params }: PageProps<"/partite/[id]/piano-gara">) {
  const { id } = await params;
  return (
    <>
      <Intestazione titolo="Piano gara" indietro={{ href: `/partite/${id}`, testo: "Partita" }} />
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
        <p className="font-semibold text-slate-800">Area in costruzione</p>
        <p className="mt-1 text-sm text-slate-600">Qui si preparerà la partita prima di scendere in campo.</p>
      </div>
      <ul className="mt-4 space-y-2">
        {IDEE.map((f) => (
          <li key={f.titolo} className="rounded-2xl border border-slate-200 bg-white p-4 opacity-70">
            <p className="font-semibold">{f.titolo}</p>
            <p className="text-sm text-slate-600">{f.testo}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
