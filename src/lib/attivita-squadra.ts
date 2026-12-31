import type { AttivitaSettimana } from "@/components/settimana-squadra";
import type { Contesto } from "@/lib/contesto";
import { uno } from "@/lib/dati";
import { nomeCampo } from "@/lib/luoghi";

type Membro = { tipo: "giocatore" | "staff"; data_inizio: string; data_fine: string | null; persona_id: string };

// Attività della squadra tra due date (AAAA-MM-GG), con ragazzi disponibili e
// mister presenti: rosa e staff del giorno meno le assenze preavvisate.
export async function caricaAttivitaSquadra(
  supabase: Contesto["supabase"],
  squadraId: string,
  dal: string,
  al: string,
): Promise<AttivitaSettimana[]> {
  const [{ data: righe }, { data: membri }] = await Promise.all([
    supabase
      .from("attivita")
      .select("id, tipo, data, ora, ora_fine, stato, luogo, campo (nome, luogo (nome)), partita (avversario, in_casa, competizione (nome))")
      .eq("squadra_id", squadraId)
      .is("archiviato_il", null)
      .gte("data", dal)
      .lte("data", al)
      .order("data", { ascending: true })
      .order("ora", { ascending: true }),
    supabase
      .from("appartenenza")
      .select("tipo, data_inizio, data_fine, persona_id")
      .eq("squadra_id", squadraId)
      .is("archiviato_il", null)
      .lte("data_inizio", al)
      .or(`data_fine.is.null,data_fine.gte.${dal}`),
  ]);
  const gruppo = (membri ?? []) as Membro[];
  const ids = [...new Set(gruppo.map((m) => m.persona_id))];
  const { data: assenze } =
    ids.length && (righe ?? []).length
      ? await supabase
          .from("assenza")
          .select("persona_id, data_inizio, data_fine")
          .in("persona_id", ids)
          .is("archiviato_il", null)
          .lte("data_inizio", al)
          .gte("data_fine", dal)
      : { data: [] };

  const disponibiliIl = (g: string) => {
    const nelGiorno = gruppo.filter((m) => m.data_inizio <= g && (!m.data_fine || m.data_fine >= g));
    const assente = (pid: string) =>
      (assenze ?? []).some((a) => a.persona_id === pid && a.data_inizio <= g && a.data_fine >= g);
    const conta = (tipo: Membro["tipo"]) => {
      const persone = [...new Set(nelGiorno.filter((m) => m.tipo === tipo).map((m) => m.persona_id))];
      return { tot: persone.length, n: persone.filter((pid) => !assente(pid)).length };
    };
    const r = conta("giocatore");
    const s = conta("staff");
    return { ragazzi: r.n, totRagazzi: r.tot, mister: s.n, totMister: s.tot };
  };

  return (righe ?? []).map((a) => {
    const p = uno(a.partita as unknown) as {
      avversario: string;
      in_casa: boolean;
      competizione: { nome: string } | null;
    } | null;
    return {
      id: a.id as string,
      tipo: a.tipo as AttivitaSettimana["tipo"],
      data: a.data as string,
      ora: a.ora as string | null,
      ora_fine: a.ora_fine as string | null,
      stato: a.stato as string,
      luogo: a.campo
        ? nomeCampo(a.campo as unknown as { nome: string; luogo: { nome: string } | null })
        : (a.luogo as string | null),
      avversario: p?.avversario ?? null,
      in_casa: p?.in_casa ?? null,
      competizione: uno(p?.competizione as unknown as { nome: string } | null)?.nome ?? null,
      disponibili: disponibiliIl(a.data as string),
    };
  });
}
