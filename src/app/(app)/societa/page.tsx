import Link from "next/link";
import { Intestazione } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";

export default async function Societa() {
  const ctx = await richiediSocieta();
  const [{ count: luoghi }, { count: squadre }, { count: persone }, { count: esercizi }] = await Promise.all([
    ctx.supabase.from("luogo").select("id", { count: "exact", head: true }).is("archiviato_il", null),
    ctx.supabase.from("squadra").select("id", { count: "exact", head: true }).eq("stato", "attiva"),
    ctx.supabase.from("persona").select("id", { count: "exact", head: true }).is("archiviato_il", null),
    ctx.supabase.from("esercizio").select("id", { count: "exact", head: true }).is("archiviato_il", null),
  ]);

  const voci = [
    { href: "/societa/luoghi", titolo: "Luoghi e campi", testo: "Centri sportivi, stadi, oratori e i loro campi", n: luoghi ?? 0, unita: "luoghi" },
    { href: "/", titolo: "Squadre", testo: "Squadre della stagione, rose e staff", n: squadre ?? 0, unita: "squadre" },
    { href: "/societa/gioco", titolo: "Classificazione del gioco", testo: "Domande e risposte per descrivere avversari e tattiche", n: null, unita: "" },
    { href: "/societa/esercizi", titolo: "Libreria esercizi", testo: "Esercizi salvati da riusare negli allenamenti, con link e immagini", n: esercizi ?? 0, unita: "esercizi" },
    { href: "/societa/lavori", titolo: "Fasi, esercizi e aspetti", testo: "Tipi di fase, tipologie di esercizio, aspetti tecnici, tattici e fisici", n: null, unita: "" },
    { href: "/persone", titolo: "Persone", testo: "Anagrafica di giocatori, allenatori e collaboratori", n: persone ?? 0, unita: "persone" },
  ];

  return (
    <>
      <Intestazione titolo="Società" sottotitolo={`${ctx.societa.nome} · Organizzazione e anagrafiche`} />
      <ul className="space-y-3">
        {voci.map((v) => (
          <li key={v.titolo}>
            <Link
              href={v.href}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-emerald-400"
            >
              <span>
                <span className="block text-lg font-bold">{v.titolo}</span>
                <span className="block text-sm text-slate-600">{v.testo}</span>
              </span>
              {v.n !== null ? (
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {v.n} {v.unita}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
