export const NOMI_TIPO_LUOGO: Record<string, string> = {
  centro_sportivo: "Centro sportivo",
  stadio: "Stadio",
  oratorio: "Oratorio",
  palestra: "Palestra",
  altro: "Altro",
};

export const NOMI_FONDO: Record<string, string> = {
  erba_naturale: "Erba naturale",
  erba_sintetica: "Erba sintetica",
  terra: "Terra",
  altro: "Altro",
};

export type CampoConLuogo = {
  id: string;
  nome: string;
  luogo: { id: string; nome: string } | null;
  lunghezza_m?: number | null;
  larghezza_m?: number | null;
  formato_massimo?: number | null;
  fondo?: string | null;
  confini?: unknown;
};

// "Centro Deledda – Campo 1"
export function nomeCampo(c: { nome: string; luogo?: { nome: string } | null } | null | undefined): string {
  if (!c) return "Campo non indicato";
  return c.luogo ? `${c.luogo.nome} – ${c.nome}` : c.nome;
}

type ClientSupabase = {
  from: (t: string) => {
    select: (c: string) => { is: (c: string, v: null) => PromiseLike<{ data: unknown[] | null }> };
  };
};

// Tutti i campi attivi della società, con il loro luogo, in ordine.
export async function caricaCampi(supabase: unknown): Promise<CampoConLuogo[]> {
  const { data } = await (supabase as ClientSupabase).from("campo").select("id, nome, lunghezza_m, larghezza_m, formato_massimo, fondo, confini, luogo (id, nome)").is("archiviato_il", null);
  return ((data ?? []) as CampoConLuogo[]).sort(
    (a, b) => (a.luogo?.nome ?? "").localeCompare(b.luogo?.nome ?? "") || a.nome.localeCompare(b.nome),
  );
}
