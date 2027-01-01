import type { Contesto } from "@/lib/contesto";

type Ctx = Contesto & { societa: NonNullable<Contesto["societa"]> };

// Tre liste della società, tutte modificabili:
// - fase: tipo della fase della seduta (è il suo nome)
// - esercizio: tipologia dell'esercizio
// - aspetto: su cosa si lavora, diviso in tecnico / tattico / fisico
export type Ambito = "fase" | "esercizio" | "aspetto";
export type GruppoAspetto = "tecnico" | "tattico" | "fisico";
export type Categoria = { id: string; nome: string; colore: string; archiviata: boolean; ambito: Ambito; gruppo: GruppoAspetto | null };

export const GRUPPI_ASPETTO: { id: GruppoAspetto; nome: string; colore: string }[] = [
  { id: "tecnico", nome: "Tecnici", colore: "#2563eb" },
  { id: "tattico", nome: "Tattici", colore: "#059669" },
  { id: "fisico", nome: "Fisici", colore: "#ea580c" },
];

// Voci di partenza (metodologia FIGC - Settore Giovanile e Scolastico)
const BASE: Record<Ambito, { nome: string; colore?: string; gruppo?: GruppoAspetto }[]> = {
  fase: [
    { nome: "Attivazione", colore: "#f59e0b" },
    { nome: "Fase centrale", colore: "#2563eb" },
    { nome: "Partita finale", colore: "#dc2626" },
    { nome: "Defaticamento", colore: "#64748b" },
    { nome: "Altro", colore: "#94a3b8" },
  ],
  esercizio: [
    { nome: "Tecnico analitico", colore: "#2563eb" },
    { nome: "Tecnica in movimento", colore: "#0284c7" },
    { nome: "Possesso palla", colore: "#0891b2" },
    { nome: "Situazionale", colore: "#7c3aed" },
    { nome: "Partita a tema", colore: "#dc2626" },
    { nome: "Tattico", colore: "#059669" },
    { nome: "Coordinativo", colore: "#d946ef" },
    { nome: "Fisico / condizionale", colore: "#ea580c" },
    { nome: "Portieri", colore: "#16a34a" },
    { nome: "Gioco", colore: "#84cc16" },
  ],
  aspetto: [
    ...["Conduzione", "Dribbling e finta", "Passaggio", "Ricezione e controllo", "Tiro", "Colpo di testa", "Protezione della palla", "Contrasto e intercetto", "Rimessa laterale", "Tecnica del portiere"].map(
      (nome) => ({ nome, gruppo: "tecnico" as const }),
    ),
    ...[
      "Smarcamento",
      "Marcamento",
      "Ampiezza",
      "Profondità",
      "Sostegno e scaglionamento",
      "Mobilità",
      "Possesso e circolazione",
      "Costruzione dal basso",
      "Finalizzazione",
      "Pressing e temporeggiamento",
      "Copertura e diagonali",
      "Densità ed equilibrio",
      "Transizione positiva",
      "Transizione negativa",
      "Palle inattive",
    ].map((nome) => ({ nome, gruppo: "tattico" as const })),
    ...["Resistenza", "Forza", "Velocità e rapidità", "Mobilità articolare", "Coordinazione", "Equilibrio", "Agilità e cambi di direzione", "Reazione", "Orientamento e ritmo"].map(
      (nome) => ({ nome, gruppo: "fisico" as const }),
    ),
  ],
};

// Tutte le voci della società (anche quelle tolte, per leggere le sedute
// vecchie). Chi può gestire crea le voci di partenza delle liste vuote.
export async function caricaCategorie(ctx: Ctx): Promise<Categoria[]> {
  const elenco = await leggi(ctx);
  if (!ctx.puoGestire) return elenco;
  const mancano = (Object.keys(BASE) as Ambito[]).filter((a) => !elenco.some((c) => c.ambito === a));
  if (!mancano.length) return elenco;
  await ctx.supabase.from("categoria_lavoro").insert(
    mancano.flatMap((ambito) =>
      BASE[ambito].map((c, i) => ({ societa_id: ctx.societa.id, ambito, nome: c.nome, colore: c.colore ?? "#64748b", gruppo: c.gruppo ?? null, ordine: i })),
    ),
  );
  return leggi(ctx);
}

async function leggi(ctx: Ctx): Promise<Categoria[]> {
  const { data } = await ctx.supabase
    .from("categoria_lavoro")
    .select("id, nome, colore, ambito, gruppo, archiviato_il")
    .eq("societa_id", ctx.societa.id)
    .order("ordine");
  return (data ?? []).map((c) => ({
    id: c.id as string,
    nome: c.nome as string,
    colore: c.colore as string,
    ambito: c.ambito as Ambito,
    gruppo: (c.gruppo as GruppoAspetto | null) ?? null,
    archiviata: Boolean(c.archiviato_il),
  }));
}

export const diAmbito = (l: Categoria[], a: Ambito, anche?: string | null) => l.filter((c) => c.ambito === a && (!c.archiviata || c.id === anche));

// Il catalogo che serve agli editor degli esercizi
export type Catalogo = { tipologie: Categoria[]; aspetti: Categoria[] };
export const catalogo = (l: Categoria[]): Catalogo => ({ tipologie: l.filter((c) => c.ambito === "esercizio"), aspetti: l.filter((c) => c.ambito === "aspetto") });
