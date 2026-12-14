import Link from "next/link";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Etichetta, Intestazione, Scheda, Vuoto, classiBottone } from "@/components/ui";
import { caricaContesto } from "@/lib/contesto";
import { configuraSocieta } from "./azioni";

function stagioneProposta() {
  const oggi = new Date();
  const anno = oggi.getMonth() >= 6 ? oggi.getFullYear() : oggi.getFullYear() - 1;
  return {
    nome: `${anno}/${String(anno + 1).slice(2)}`,
    inizio: `${anno}-07-01`,
    fine: `${anno + 1}-06-30`,
  };
}

export default async function Home() {
  const ctx = await caricaContesto();

  if (!ctx.societa || !ctx.stagione) {
    const s = stagioneProposta();
    return (
      <>
        <Intestazione
          titolo="Benvenuto"
          sottotitolo="Configura la società e la stagione: serve una sola volta."
        />
        <Scheda>
          <ModuloAzione azione={configuraSocieta} testoInvio="Salva e continua">
            <Campo etichetta="Nome della società" name="nome_societa" required placeholder="Es. ASD Calcio" />
            <Campo etichetta="Stagione" name="nome_stagione" required defaultValue={s.nome} />
            <div className="grid grid-cols-2 gap-3">
              <Campo etichetta="Inizio" name="inizio" type="date" required defaultValue={s.inizio} />
              <Campo etichetta="Fine" name="fine" type="date" required defaultValue={s.fine} />
            </div>
          </ModuloAzione>
        </Scheda>
      </>
    );
  }

  const { data: righe } = await ctx.supabase
    .from("squadra_stagione")
    .select(
      "livello, fascia_eta, categoria:categoria_id (nome, ordine), squadra:squadra_id (id, nome, stato, anno_nascita_da, anno_nascita_a)",
    )
    .eq("stagione_id", ctx.stagione.id);

  const { data: appartenenze } = await ctx.supabase
    .from("appartenenza")
    .select("squadra_id, tipo, responsabile, persona:persona_id (nome, cognome)")
    .is("data_fine", null)
    .is("archiviato_il", null);

  type Riga = {
    livello: string | null;
    fascia_eta: string | null;
    categoria: { nome: string; ordine: number } | null;
    squadra: { id: string; nome: string; stato: string } | null;
  };
  const squadre = ((righe ?? []) as unknown as Riga[])
    .filter((r) => r.squadra && r.squadra.stato === "attiva")
    .sort(
      (a, b) =>
        (a.categoria?.ordine ?? 99) - (b.categoria?.ordine ?? 99) ||
        a.squadra!.nome.localeCompare(b.squadra!.nome),
    );

  return (
    <>
      <Intestazione
        titolo="Squadre"
        sottotitolo={`Stagione ${ctx.stagione.nome}`}
        azione={
          ctx.puoGestire ? (
            <Link href="/squadre/nuova" className={classiBottone.primario}>
              + Squadra
            </Link>
          ) : null
        }
      />
      {squadre.length === 0 ? (
        <Vuoto>
          Nessuna squadra in questa stagione.{" "}
          {ctx.puoGestire ? (
            <Link href="/squadre/nuova" className="font-semibold text-emerald-700">
              Crea la prima squadra
            </Link>
          ) : null}
        </Vuoto>
      ) : (
        <ul className="space-y-3">
          {squadre.map((r) => {
            const sq = r.squadra!;
            const membri = (appartenenze ?? []).filter((a) => a.squadra_id === sq.id);
            const giocatori = membri.filter((a) => a.tipo === "giocatore").length;
            const resp = membri.find((a) => a.tipo === "staff" && a.responsabile)?.persona as unknown as
              | { nome: string; cognome: string }
              | undefined;
            return (
              <li key={sq.id}>
                <Link href={`/squadre/${sq.id}`} className="block">
                  <Scheda className="transition hover:border-emerald-400">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-bold">{sq.nome}</p>
                        <p className="text-sm text-slate-600">
                          {[r.categoria?.nome, r.livello, r.fascia_eta].filter(Boolean).join(" · ") ||
                            "Categoria da definire"}
                        </p>
                      </div>
                      <Etichetta tono="verde">{giocatori} giocatori</Etichetta>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      Allenatore: {resp ? `${resp.nome} ${resp.cognome}` : "non indicato"}
                    </p>
                  </Scheda>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
