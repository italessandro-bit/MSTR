import type { Contesto } from "@/lib/contesto";
import { CATEGORIE_BASE } from "@/lib/seduta";

type Ctx = Contesto & { societa: NonNullable<Contesto["societa"]> };
export type Categoria = { id: string; nome: string; colore: string; archiviata: boolean };

// Categorie dei lavori della società (anche quelle tolte, per leggere le
// sedute vecchie). Alla prima apertura, chi può gestire crea quelle di partenza.
export async function caricaCategorie(ctx: Ctx): Promise<Categoria[]> {
  const elenco = await leggi(ctx);
  if (elenco.length > 0 || !ctx.puoGestire) return elenco;
  await ctx.supabase
    .from("categoria_lavoro")
    .insert(CATEGORIE_BASE.map((c, i) => ({ societa_id: ctx.societa.id, nome: c.nome, colore: c.colore, ordine: i })));
  return leggi(ctx);
}

async function leggi(ctx: Ctx): Promise<Categoria[]> {
  const { data } = await ctx.supabase
    .from("categoria_lavoro")
    .select("id, nome, colore, archiviato_il")
    .eq("societa_id", ctx.societa.id)
    .order("ordine");
  return (data ?? []).map((c) => ({
    id: c.id as string,
    nome: c.nome as string,
    colore: c.colore as string,
    archiviata: Boolean(c.archiviato_il),
  }));
}
