import type { Contesto } from "@/lib/contesto";

export const TIPI_COMPETIZIONE = {
  campionato: "Campionato",
  torneo: "Torneo",
  coppa: "Coppa",
} as const;
export type TipoCompetizione = keyof typeof TIPI_COMPETIZIONE;

export type CompetizioneSquadra = {
  id: string;
  nome: string;
  tipo: TipoCompetizione;
  partite: number; // partite della squadra in questa competizione
  daGiocare: number;
  altreSquadre: string[]; // altre squadre della società che la usano
};

// Competizioni della stagione a cui la squadra è iscritta o in cui ha partite.
export async function caricaCompetizioniSquadra(
  supabase: Contesto["supabase"],
  squadraId: string,
  stagioneId: string,
  oggi: string,
): Promise<CompetizioneSquadra[]> {
  const [{ data: comp }, { data: iscrizioni }, { data: partite }] = await Promise.all([
    supabase.from("competizione").select("id, nome, tipo").eq("stagione_id", stagioneId).is("archiviato_il", null),
    supabase
      .from("iscrizione_competizione")
      .select("competizione_id, squadra_id, squadra (nome)")
      .is("archiviato_il", null),
    supabase
      .from("partita")
      .select("competizione_id, attivita!inner (squadra_id, data, stato, archiviato_il, squadra (nome))")
      .not("competizione_id", "is", null)
      .is("attivita.archiviato_il", null),
  ]);

  type P = { competizione_id: string; attivita: { squadra_id: string; data: string; stato: string; squadra: { nome: string } | null } };
  type I = { competizione_id: string; squadra_id: string; squadra: { nome: string } | null };
  const ps = (partite ?? []) as unknown as P[];
  const is = (iscrizioni ?? []) as unknown as I[];

  return ((comp ?? []) as { id: string; nome: string; tipo: string }[])
    .filter((c) => c.tipo !== "amichevole")
    .map((c) => {
      const mie = ps.filter((p) => p.competizione_id === c.id && p.attivita.squadra_id === squadraId);
      const iscritta = is.some((i) => i.competizione_id === c.id && i.squadra_id === squadraId);
      const altre = new Set<string>();
      for (const p of ps) if (p.competizione_id === c.id && p.attivita.squadra_id !== squadraId && p.attivita.squadra) altre.add(p.attivita.squadra.nome);
      for (const i of is) if (i.competizione_id === c.id && i.squadra_id !== squadraId && i.squadra) altre.add(i.squadra.nome);
      return {
        dellaSquadra: iscritta || mie.length > 0,
        id: c.id,
        nome: c.nome,
        tipo: c.tipo as TipoCompetizione,
        partite: mie.length,
        daGiocare: mie.filter((p) => p.attivita.data >= oggi && p.attivita.stato !== "conclusa").length,
        altreSquadre: [...altre].sort(),
      };
    })
    .filter((c) => c.dellaSquadra)
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo: c.tipo,
      partite: c.partite,
      daGiocare: c.daGiocare,
      altreSquadre: c.altreSquadre,
    }))
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nome.localeCompare(b.nome));
}
