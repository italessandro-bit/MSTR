import Link from "next/link";
import { notFound } from "next/navigation";
import { MappaProfilo, RiassuntoProfilo } from "@/components/campi-profilo";
import { LavagnaTattica } from "@/components/lavagna-tattica";
import { ModuloAzione } from "@/components/modulo-azione";
import { Intestazione } from "@/components/ui";
import { caricaAvversari, chiaveAvversario } from "@/lib/avversari";
import { moduliPer } from "@/lib/bordocampo/moduli";
import { caricaCatalogo } from "@/lib/catalogo-gioco";
import { richiediSocieta } from "@/lib/contesto";
import { data as formattaData, oggiIso } from "@/lib/formato";
import { salvaSchedaAvversario } from "../../../../azioni";

// Scheda di un avversario: come gioca. È la stessa del piano gara di ogni
// partita contro di lui (tabella scheda_avversario).
export default async function SchedaAvversario({ params }: PageProps<"/squadre/[id]/avversari/[nome]">) {
  const { id, nome: nomeUrl } = await params;
  const ctx = await richiediSocieta();
  let nome = nomeUrl;
  try {
    nome = decodeURIComponent(nomeUrl);
  } catch {
    // già decodificato
  }
  const chiave = chiaveAvversario(nome);
  const [{ data: squadra }, avversari, catalogo] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    caricaAvversari(ctx.supabase, id),
    caricaCatalogo(ctx),
  ]);
  const a = avversari.find((x) => x.chiave === chiave);
  if (!squadra || !a) notFound();
  const oggi = oggiIso();
  const giocatori = (a.partite.find((p) => p.data >= oggi) ?? a.partite.at(-1))?.giocatori ?? 11;
  const moduli = moduliPer(giocatori).map((m) => ({ nome: m.nome, posti: m.posti }));

  return (
    <>
      <Intestazione
        titolo={a.nome}
        sottotitolo={`Avversario · ${squadra.nome}`}
        indietro={{ href: `/squadre/${id}/tattiche?sezione=avversari`, testo: "Avversari" }}
      />

      {a.partite.length ? (
        <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Partite contro {a.nome}</p>
          <ul className="divide-y divide-slate-100">
            {a.partite.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-1.5 text-sm">
                <span className={`min-w-0 flex-1 ${p.data < oggi ? "text-slate-500" : ""}`}>
                  {formattaData(p.data)} · {p.inCasa ? "in casa" : "fuori"}
                </span>
                <Link href={`/partite/${p.id}/piano-gara`} className="shrink-0 text-xs font-semibold text-emerald-700">
                  Piano gara →
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mb-3 text-sm text-slate-600">
        Come gioca {a.nome}. La stessa scheda compare nel piano gara di ogni partita contro di loro: le modifiche fatte
        qui o là si vedono in entrambi i posti.
      </p>

      {ctx.puoGestire ? (
        <ModuloAzione azione={salvaSchedaAvversario.bind(null, id, a.nome)} testoInvio="Salva scheda avversario">
          <LavagnaTattica prefisso="avv" iniziale={a.profilo} moduli={moduli} contromosse catalogo={catalogo} />
        </ModuloAzione>
      ) : (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
          <MappaProfilo profilo={a.profilo} catalogo={catalogo} giocatori={giocatori} />
          <RiassuntoProfilo profilo={a.profilo} catalogo={catalogo} vuoto="Scheda non ancora compilata." />
        </div>
      )}
    </>
  );
}
