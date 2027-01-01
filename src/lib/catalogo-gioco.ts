import type { Contesto } from "@/lib/contesto";
import { celleValide } from "@/lib/campo";
import { CLASSIFICAZIONE_BASE, testoOpzioneBase, zoneOpzioneBase, type Catalogo, type Dimensione } from "@/lib/piano-gara";

type Ctx = Contesto & { societa: NonNullable<Contesto["societa"]> };

// Carica la classificazione del gioco della società. Alla prima apertura,
// se chi la apre può gestire la società, crea quella di partenza.
// Le voci tolte restano nel catalogo, segnate come archiviate, per poter
// leggere le schede già compilate; dove si sceglie si usano solo le attive.
export async function caricaCatalogo(ctx: Ctx): Promise<Catalogo> {
  const catalogo = await leggi(ctx);
  if (catalogo.length > 0 || !ctx.puoGestire) return catalogo;
  await semina(ctx);
  return leggi(ctx);
}

async function leggi(ctx: Ctx): Promise<Catalogo> {
  const [{ data: dim }, { data: opz }] = await Promise.all([
    ctx.supabase
      .from("dimensione_gioco")
      .select("id, fase, nome, aiuto, multipla, ordine, archiviato_il")
      .eq("societa_id", ctx.societa.id)
      .order("ordine"),
    ctx.supabase
      .from("opzione_gioco")
      .select("id, dimensione_id, testo, zone, ordine, archiviato_il")
      .eq("societa_id", ctx.societa.id)
      .order("ordine"),
  ]);
  return (dim ?? []).map(
    (d): Dimensione => ({
      id: d.id as string,
      fase: d.fase as Dimensione["fase"],
      nome: d.nome as string,
      aiuto: (d.aiuto as string | null) ?? null,
      multipla: Boolean(d.multipla),
      archiviata: Boolean(d.archiviato_il),
      opzioni: (opz ?? [])
        .filter((o) => o.dimensione_id === d.id)
        .map((o) => ({
          id: o.id as string,
          testo: o.testo as string,
          archiviata: Boolean(o.archiviato_il),
          zone: celleValide(o.zone),
        })),
    }),
  );
}

async function semina(ctx: Ctx) {
  for (const [fase, dimensioni] of Object.entries(CLASSIFICAZIONE_BASE)) {
    for (const [i, d] of dimensioni.entries()) {
      const { data: nuova, error } = await ctx.supabase
        .from("dimensione_gioco")
        .insert({
          societa_id: ctx.societa.id,
          fase,
          nome: d.nome,
          aiuto: d.aiuto ?? null,
          multipla: Boolean(d.multipla),
          ordine: (i + 1) * 10,
        })
        .select("id")
        .single();
      if (error || !nuova) return;
      await ctx.supabase.from("opzione_gioco").insert(
        d.opzioni.map((o, j) => ({
          societa_id: ctx.societa.id,
          dimensione_id: nuova.id,
          testo: testoOpzioneBase(o),
          zone: zoneOpzioneBase(o),
          ordine: (j + 1) * 10,
        })),
      );
    }
  }
}
