import type { Contesto } from "@/lib/contesto";

type Ctx = Contesto & { societa: NonNullable<Contesto["societa"]> };

// Tre liste della società, tutte modificabili:
// - fase: tipo della fase della seduta (è il suo nome)
// - esercizio: tipologia dell'esercizio
// - aspetto: su cosa si lavora, diviso in tecnico / tattico / fisico
export type Ambito = "fase" | "esercizio" | "aspetto";
export type GruppoAspetto = "tecnico" | "tattico" | "fisico" | "portiere";
export type Categoria = { id: string; nome: string; colore: string; icona: string | null; archiviata: boolean; ambito: Ambito; gruppo: GruppoAspetto | null };

export const GRUPPI_ASPETTO: { id: GruppoAspetto; nome: string; icona: string }[] = [
  { id: "tecnico", nome: "Tecnici", icona: "sport-shoe" },
  { id: "tattico", nome: "Tattici", icona: "brain" },
  { id: "fisico", nome: "Fisici", icona: "activity" },
  { id: "portiere", nome: "Tecnica del portiere", icona: "guantone" },
];

// Voci di partenza (metodologia FIGC - Settore Giovanile e Scolastico)
const BASE: Record<Ambito, { nome: string; colore?: string; gruppo?: GruppoAspetto; icona?: string }[]> = {
  fase: [
    { nome: "Attivazione", colore: "#f59e0b", icona: "flame" },
    { nome: "Fase centrale", colore: "#2563eb", icona: "target" },
    { nome: "Partita finale", colore: "#dc2626", icona: "trophy" },
    { nome: "Defaticamento", colore: "#64748b", icona: "wind" },
    { nome: "Altro", colore: "#94a3b8", icona: "ellipsis" },
  ],
  esercizio: [
    { nome: "Tecnico analitico", colore: "#2563eb", icona: "circle-dot" },
    { nome: "Tecnica in movimento", colore: "#0284c7", icona: "footprints" },
    { nome: "Possesso palla", colore: "#0891b2", icona: "repeat" },
    { nome: "Situazionale", colore: "#7c3aed", icona: "swords" },
    { nome: "Partita a tema", colore: "#dc2626", icona: "shirt" },
    { nome: "Tattico", colore: "#059669", icona: "network" },
    { nome: "Coordinativo", colore: "#d946ef", icona: "person-running" },
    { nome: "Fisico / condizionale", colore: "#ea580c", icona: "dumbbell" },
    { nome: "Portieri", colore: "#16a34a", icona: "porta" },
    { nome: "Gioco", colore: "#84cc16", icona: "sparkles" },
  ],
  aspetto: [
    ...[["Conduzione", "route"], ["Dribbling e finta", "shuffle"], ["Passaggio", "arrow-right-left"], ["Ricezione e controllo", "magnet"], ["Tiro", "tiro"], ["Colpo di testa", "testa"], ["Protezione della palla", "shield"], ["Contrasto e intercetto", "shield-x"], ["Rimessa laterale", "due-mani"]].map(([nome, icona]) => ({ nome, icona, gruppo: "tecnico" as const })),
    ...[["Smarcamento", "move-up-right"], ["Marcamento", "user-check"], ["Ampiezza", "move-horizontal"], ["Profondità", "move-vertical"], ["Sostegno e scaglionamento", "triangle"], ["Mobilità", "orbit"], ["Possesso e circolazione", "refresh-cw"], ["Costruzione dal basso", "arrow-up-from-line"], ["Finalizzazione", "crosshair"], ["Pressing e temporeggiamento", "shrink"], ["Copertura e diagonali", "shield-half"], ["Densità ed equilibrio", "layout-grid"], ["Transizione positiva", "trending-up"], ["Transizione negativa", "trending-down"], ["Palle inattive", "flag"]].map(([nome, icona]) => ({ nome, icona, gruppo: "tattico" as const })),
    ...[["Resistenza", "heart-pulse"], ["Forza", "hand-fist"], ["Velocità e rapidità", "zap"], ["Mobilità articolare", "bone"], ["Coordinazione", "person-arms-spread"], ["Equilibrio", "scale"], ["Agilità e cambi di direzione", "traffic-cone"], ["Reazione", "timer"], ["Orientamento e ritmo", "compass"]].map(([nome, icona]) => ({ nome, icona, gruppo: "fisico" as const })),
    ...[
      ["Posizione di attesa", "hourglass"],
      ["Spostamenti", "chevrons-left-right"],
      ["Piazzamento", "locate-fixed"],
      ["Presa", "grab"],
      ["Tuffo", "tuffo"],
      ["Deviazione e respinta", "corner-up-left"],
      ["Uscita alta", "arrow-big-up-dash"],
      ["Uscita bassa e uno contro uno", "arrow-big-down-dash"],
      ["Rimessa con le mani", "send"],
      ["Rinvio e gioco con i piedi", "rocket"],
    ].map(([nome, icona]) => ({ nome, icona, gruppo: "portiere" as const })),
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
      BASE[ambito].map((c, i) => ({ societa_id: ctx.societa.id, ambito, nome: c.nome, colore: c.colore ?? "#64748b", icona: c.icona ?? null, gruppo: c.gruppo ?? null, ordine: i })),
    ),
  );
  return leggi(ctx);
}

async function leggi(ctx: Ctx): Promise<Categoria[]> {
  const { data } = await ctx.supabase
    .from("categoria_lavoro")
    .select("id, nome, colore, icona, ambito, gruppo, archiviato_il")
    .eq("societa_id", ctx.societa.id)
    .order("ordine");
  return (data ?? []).map((c) => ({
    id: c.id as string,
    nome: c.nome as string,
    colore: c.colore as string,
    icona: (c.icona as string | null) ?? null,
    ambito: c.ambito as Ambito,
    gruppo: (c.gruppo as GruppoAspetto | null) ?? null,
    archiviata: Boolean(c.archiviato_il),
  }));
}

export const diAmbito = (l: Categoria[], a: Ambito, anche?: string | null) => l.filter((c) => c.ambito === a && (!c.archiviata || c.id === anche));

// Il catalogo che serve agli editor degli esercizi
export type Catalogo = { tipologie: Categoria[]; aspetti: Categoria[] };
export const catalogo = (l: Categoria[]): Catalogo => ({ tipologie: l.filter((c) => c.ambito === "esercizio"), aspetti: l.filter((c) => c.ambito === "aspetto") });
