export const NOMI_TIPO_LUOGO: Record<string, string> = {
  centro_sportivo: "Centro sportivo",
  stadio: "Stadio",
  oratorio: "Oratorio",
  palestra: "Palestra",
  altro: "Altro",
};

export { NOMI_FONDO } from "@/lib/disegno-campo";

export type CampoConLuogo = {
  id: string;
  nome: string;
  luogo: { id: string; nome: string } | null;
  lunghezza_m?: number | null;
  larghezza_m?: number | null;
  formato_massimo?: number | null;
  fondo?: string | null;
  linee?: string | null;
  aspetto?: string | null;
  colore?: string | null;
  confini?: unknown;
  configurazione_campo?: { id: string; nome: string; uso: string; parti: unknown; ordine: number; archiviato_il: string | null }[];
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
  const { data } = await (supabase as ClientSupabase).from("campo").select("id, nome, lunghezza_m, larghezza_m, formato_massimo, fondo, linee, aspetto, colore, confini, luogo (id, nome), configurazione_campo (id, nome, uso, parti, ordine, archiviato_il)").is("archiviato_il", null);
  return ((data ?? []) as CampoConLuogo[])
    .map((c) => ({
      ...c,
      configurazione_campo: (c.configurazione_campo ?? []).filter((x) => !x.archiviato_il).sort((a, b) => a.ordine - b.ordine),
    }))
    .sort(
    (a, b) => (a.luogo?.nome ?? "").localeCompare(b.luogo?.nome ?? "") || a.nome.localeCompare(b.nome),
  );
}

// Link per aprire il luogo in Google Maps: quello salvato, altrimenti una
// ricerca per nome e indirizzo
export function linkMappa(indirizzo: string | null, nome: string | null, link: string | null): string | null {
  if (link) return link;
  const q = [nome, indirizzo].filter(Boolean).join(", ");
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

// Accetta solo link https (Maps o altri servizi di mappe)
export function leggiLinkMappa(v: string | null): string | null {
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}
