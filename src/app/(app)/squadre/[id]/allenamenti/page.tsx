import { notFound } from "next/navigation";
import { Intestazione } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";

const IN_ARRIVO = [
  { titolo: "Programmazione delle sedute", testo: "Obiettivi, fasi, durata, materiali e gruppi di lavoro." },
  { titolo: "Presenze", testo: "Presenti, assenti, ritardi e motivazioni, anche segnalati in anticipo." },
  { titolo: "Archivio esercizi", testo: "Esercizi riutilizzabili con descrizione, obiettivi e disegni." },
];

export default async function Allenamenti({ params }: PageProps<"/squadre/[id]/allenamenti">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const { data: squadra } = await ctx.supabase.from("squadra").select("nome").eq("id", id).maybeSingle();
  if (!squadra) notFound();

  return (
    <>
      <Intestazione titolo="Allenamenti" sottotitolo={`${squadra.nome} · Stagione ${ctx.stagione.nome}`} />
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
        <p className="font-semibold text-slate-800">Area in costruzione</p>
        <p className="mt-1 text-sm text-slate-600">Qui arriveranno gli strumenti per gli allenamenti.</p>
      </div>
      <ul className="mt-4 space-y-2">
        {IN_ARRIVO.map((f) => (
          <li key={f.titolo} className="rounded-2xl border border-slate-200 bg-white p-4 opacity-70">
            <p className="font-semibold">{f.titolo}</p>
            <p className="text-sm text-slate-600">{f.testo}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
