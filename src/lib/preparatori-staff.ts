import { staffVuoto, type StaffPreparatori, type TipoPreparatore } from "@/lib/preparatore";

type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

const nomeBreve = (p: { nome: string; cognome: string }) => `${p.cognome} ${p.nome.charAt(0)}.`;

// Preparatori (atletico e dei portieri) nello staff della squadra tra due
// date, con le assenze segnate: restituisce la situazione di un giorno
export async function staffPreparatoriPeriodo(supabase: unknown, squadraId: string, dal: string, al: string) {
  const db = supabase as Db;
  const { data: righe } = await db
    .from("appartenenza")
    .select("data_inizio, data_fine, persona (id, nome, cognome), ruolo_staff!inner (preparatore)")
    .eq("squadra_id", squadraId)
    .eq("tipo", "staff")
    .is("archiviato_il", null)
    .not("ruolo_staff.preparatore", "is", null)
    .lte("data_inizio", al)
    .or(`data_fine.is.null,data_fine.gte.${dal}`);
  type R = {
    data_inizio: string;
    data_fine: string | null;
    persona: { id: string; nome: string; cognome: string } | null;
    ruolo_staff: { preparatore: TipoPreparatore | null } | null;
  };
  const elenco = ((righe ?? []) as R[]).filter((r) => r.persona && r.ruolo_staff?.preparatore);
  type A = {
    persona_id: string;
    data_inizio: string;
    data_fine: string;
    motivo: string;
    sostituto_nome: string | null;
    sostituto: { nome: string; cognome: string } | null;
  };
  let assenze: A[] = [];
  if (elenco.length) {
    const { data } = await db
      .from("assenza")
      .select("persona_id, data_inizio, data_fine, motivo, sostituto_nome, sostituto:persona!assenza_sostituto_id_societa_id_fkey (nome, cognome)")
      .in(
        "persona_id",
        elenco.map((r) => r.persona!.id),
      )
      .is("archiviato_il", null)
      .lte("data_inizio", al)
      .gte("data_fine", dal);
    assenze = (data ?? []) as A[];
  }
  return (giorno: string): StaffPreparatori => {
    const out = staffVuoto();
    for (const r of elenco) {
      if (r.data_inizio > giorno || (r.data_fine && r.data_fine < giorno)) continue;
      const tipo = r.ruolo_staff!.preparatore!;
      const persona = r.persona!;
      if (out[tipo].some((x) => x.id === persona.id)) continue;
      const a = assenze.find((x) => x.persona_id === persona.id && x.data_inizio <= giorno && x.data_fine >= giorno);
      out[tipo].push({
        id: persona.id,
        nome: nomeBreve(persona),
        assenza: a ? { motivo: a.motivo, sostituto: a.sostituto ? nomeBreve(a.sostituto) : a.sostituto_nome } : null,
      });
    }
    return out;
  };
}

export async function staffPreparatori(supabase: unknown, squadraId: string, giorno: string): Promise<StaffPreparatori> {
  return (await staffPreparatoriPeriodo(supabase, squadraId, giorno, giorno))(giorno);
}

// Nomi dello staff della società, per scegliere un sostituto
export async function nomiStaff(supabase: unknown): Promise<{ id: string; nome: string }[]> {
  const db = supabase as Db;
  const { data } = await db.from("appartenenza").select("persona (id, nome, cognome)").eq("tipo", "staff").is("archiviato_il", null);
  const visti = new Map<string, string>();
  for (const r of (data ?? []) as { persona: { id: string; nome: string; cognome: string } | null }[]) {
    if (r.persona) visti.set(r.persona.id, nomeBreve(r.persona));
  }
  return [...visti].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
}
