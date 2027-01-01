import type { SupabaseClient } from "@supabase/supabase-js";
import { leggiProfilo, type Profilo } from "@/lib/piano-gara";

// Un avversario si riconosce dal nome, senza maiuscole e spazi doppi
// (come la colonna "chiave" di scheda_avversario).
export function chiaveAvversario(nome: string): string {
  return nome.trim().replace(/\s+/g, " ").toLowerCase();
}

export type PartitaAvversario = { id: string; data: string; inCasa: boolean; stato: string; giocatori: number };
export type Avversario = {
  chiave: string;
  nome: string;
  profilo: Profilo;
  schedaId: string | null;
  aggiornataIl: string | null;
  partite: PartitaAvversario[];
};

// Tutti gli avversari a calendario della squadra, con la loro scheda (se c'è)
// e le partite contro di loro. Le schede di avversari tolti dal calendario
// restano in fondo.
export async function caricaAvversari(supabase: SupabaseClient, squadraId: string): Promise<Avversario[]> {
  const [{ data: partite }, { data: schede }] = await Promise.all([
    supabase
      .from("attivita")
      .select("id, data, stato, partita!inner (avversario, in_casa, giocatori_per_parte)")
      .eq("squadra_id", squadraId)
      .eq("tipo", "partita")
      .is("archiviato_il", null)
      .order("data"),
    supabase
      .from("scheda_avversario")
      .select("id, nome, chiave, profilo, modificato_il")
      .eq("squadra_id", squadraId)
      .is("archiviato_il", null),
  ]);
  const mappa = new Map<string, Avversario>();
  for (const a of partite ?? []) {
    const p = (Array.isArray(a.partita) ? a.partita[0] : a.partita) as { avversario: string; in_casa: boolean; giocatori_per_parte: number } | null;
    if (!p) continue;
    const k = chiaveAvversario(p.avversario);
    if (!mappa.has(k)) mappa.set(k, { chiave: k, nome: p.avversario.trim(), profilo: leggiProfilo(null), schedaId: null, aggiornataIl: null, partite: [] });
    mappa.get(k)!.partite.push({ id: a.id as string, data: a.data as string, inCasa: p.in_casa, stato: a.stato as string, giocatori: p.giocatori_per_parte });
  }
  for (const s of schede ?? []) {
    const k = s.chiave as string;
    const v = mappa.get(k) ?? { chiave: k, nome: s.nome as string, profilo: leggiProfilo(null), schedaId: null, aggiornataIl: null, partite: [] };
    v.profilo = leggiProfilo(s.profilo);
    v.schedaId = s.id as string;
    v.aggiornataIl = s.modificato_il as string;
    mappa.set(k, v);
  }
  return [...mappa.values()];
}

// Scheda di un singolo avversario della squadra
export async function caricaSchedaAvversario(supabase: SupabaseClient, squadraId: string, nome: string): Promise<Profilo> {
  const { data } = await supabase
    .from("scheda_avversario")
    .select("profilo")
    .eq("squadra_id", squadraId)
    .eq("chiave", chiaveAvversario(nome))
    .maybeSingle();
  return leggiProfilo(data?.profilo);
}
