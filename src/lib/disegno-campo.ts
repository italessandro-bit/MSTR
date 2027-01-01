// Come si disegna un campo: tipo di segnature (linee) e aspetto del fondo.
// Entrambi hanno un valore automatico (dal formato e dal fondo del campo)
// che si può cambiare. Misure delle segnature in metri, da regolamento dove
// esiste (a 11, a 5 futsal) o tipiche dei campi giovanili (a 9, a 7).

export type Fondo = "erba_naturale" | "erba_sintetica" | "terra" | "sabbia" | "palestra" | "altro";
export type Aspetto = "erba_naturale" | "erba_sintetica" | "terra" | "sabbia" | "palestra" | "neutro";
export type TipoLinee = "a11" | "a9" | "a7_due_aree" | "a7_area" | "a5_curva" | "a5_squadrata" | "senza_aree" | "nessuna";

export const FONDI: Fondo[] = ["erba_naturale", "erba_sintetica", "terra", "sabbia", "palestra", "altro"];
export const NOMI_FONDO: Record<Fondo, string> = {
  erba_naturale: "Erba naturale",
  erba_sintetica: "Erba sintetica",
  terra: "Terra",
  sabbia: "Sabbia",
  palestra: "Palestra / indoor (parquet, resina)",
  altro: "Altro",
};

export const NOMI_ASPETTO: Record<Aspetto, string> = {
  erba_naturale: "Erba naturale (strisce del taglio)",
  erba_sintetica: "Erba sintetica (verde uniforme)",
  terra: "Terra battuta",
  sabbia: "Sabbia",
  palestra: "Parquet / palestra",
  neutro: "Neutro",
};

export const NOMI_LINEE: Record<TipoLinee, string> = {
  a11: "Calcio a 11 (regolamentari)",
  a9: "Calcio a 9: area grande e piccola",
  a7_due_aree: "Calcio a 7: area grande e piccola",
  a7_area: "Calcio a 7: sola area squadrata",
  a5_curva: "Calcio a 5: area curva (futsal)",
  a5_squadrata: "Calcio a 5: area squadrata",
  senza_aree: "Senza aree (metà campo e cerchio)",
  nessuna: "Solo perimetro",
};

export const ASPETTI = Object.keys(NOMI_ASPETTO) as Aspetto[];
export const TIPI_LINEE = Object.keys(NOMI_LINEE) as TipoLinee[];

export const leggiColore = (v: unknown): string | null => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : null);

// Colori tipici dei fondi indoor in resina (null = parquet in legno)
export const COLORI_INDOOR: { colore: string | null; nome: string }[] = [
  { colore: null, nome: "Parquet" },
  { colore: "#2563eb", nome: "Blu" },
  { colore: "#15803d", nome: "Verde" },
  { colore: "#b45309", nome: "Arancio" },
  { colore: "#b91c1c", nome: "Rosso" },
  { colore: "#64748b", nome: "Grigio" },
];

// Descrizione breve di ogni aspetto, sotto la sua immagine
export const DESCRIZIONE_ASPETTO: Record<Aspetto, string> = {
  erba_naturale: "Erba naturale",
  erba_sintetica: "Erba sintetica",
  terra: "Terra",
  sabbia: "Sabbia",
  palestra: "Palestra / indoor",
  neutro: "Altro",
};

// Dal fondo scelto per aspetto al fondo del campo
export const fondoDaAspetto = (a: Aspetto): Fondo => (a === "neutro" ? "altro" : a);

export const leggiFondo = (v: unknown): Fondo | null => (FONDI.includes(v as Fondo) ? (v as Fondo) : null);
export const leggiAspetto = (v: unknown): Aspetto | null => (ASPETTI.includes(v as Aspetto) ? (v as Aspetto) : null);
export const leggiLinee = (v: unknown): TipoLinee | null => (TIPI_LINEE.includes(v as TipoLinee) ? (v as TipoLinee) : null);

// Formato di gioco: quello del campo, altrimenti dedotto dalle misure
export function formatoDi(formato: number | null | undefined, lunghezza: number): number {
  if (formato) return formato;
  if (lunghezza >= 90) return 11;
  if (lunghezza >= 65) return 9;
  if (lunghezza >= 45) return 7;
  return 5;
}

export function lineeAutomatiche(formato: number): TipoLinee {
  if (formato >= 11) return "a11";
  if (formato >= 9) return "a9";
  if (formato >= 6) return "a7_due_aree";
  return "a5_curva";
}

export function aspettoAutomatico(fondo: Fondo | null | undefined): Aspetto {
  if (!fondo) return "erba_naturale";
  return fondo === "altro" ? "neutro" : fondo;
}

// Segnature di un tipo di linee (metri)
export type Segnature = {
  cerchio: number | null; // raggio del cerchio di centrocampo
  metaCampo: boolean;
  porta: number; // larghezza della porta
  dischetto: number | null; // distanza del rigore dalla linea di porta
  secondoDischetto?: number; // futsal: tiro libero dai 10 m
  grande?: { w: number; h: number }; // area di rigore squadrata
  piccola?: { w: number; h: number }; // area di porta
  curva?: number; // area curva: raggio dei quarti di cerchio dai pali
  lunetta?: boolean; // arco fuori dall'area di rigore
};

export const SEGNATURE: Record<TipoLinee, Segnature> = {
  a11: { cerchio: 9.15, metaCampo: true, porta: 7.32, dischetto: 11, grande: { w: 40.32, h: 16.5 }, piccola: { w: 18.32, h: 5.5 }, lunetta: true },
  a9: { cerchio: 6, metaCampo: true, porta: 6, dischetto: 9, grande: { w: 30, h: 13 }, piccola: { w: 14, h: 4.5 } },
  a7_due_aree: { cerchio: 6, metaCampo: true, porta: 5, dischetto: 9, grande: { w: 24, h: 11 }, piccola: { w: 11, h: 4 } },
  a7_area: { cerchio: 6, metaCampo: true, porta: 5, dischetto: 9, grande: { w: 20, h: 11 } },
  a5_curva: { cerchio: 3, metaCampo: true, porta: 3, dischetto: 6, secondoDischetto: 10, curva: 6 },
  a5_squadrata: { cerchio: 3, metaCampo: true, porta: 3, dischetto: 6, grande: { w: 12, h: 6 } },
  senza_aree: { cerchio: 6, metaCampo: true, porta: 5, dischetto: null },
  nessuna: { cerchio: null, metaCampo: false, porta: 5, dischetto: null },
};

// Segnature adattate al campo: le misure sono fisse, ma non possono uscire
// dal campo (un campo molto piccolo le riduce)
export function segnatureDelCampo(tipo: TipoLinee, W: number, L: number): Segnature {
  const s = SEGNATURE[tipo];
  const k = Math.min(1, (W * 0.9) / Math.max(s.grande?.w ?? 0, (s.curva ?? 0) * 2 + s.porta, s.porta), (L * 0.32) / Math.max(s.grande?.h ?? 1, s.curva ?? 1, s.dischetto ?? 1));
  const x = (n: number) => n * k;
  return {
    ...s,
    cerchio: s.cerchio ? Math.min(s.cerchio, W * 0.2, L * 0.15) : null,
    porta: x(s.porta),
    dischetto: s.dischetto ? x(s.dischetto) : null,
    secondoDischetto: s.secondoDischetto ? Math.min(x(s.secondoDischetto), L / 2 - 1) : undefined,
    grande: s.grande ? { w: x(s.grande.w), h: x(s.grande.h) } : undefined,
    piccola: s.piccola ? { w: x(s.piccola.w), h: x(s.piccola.h) } : undefined,
    curva: s.curva ? x(s.curva) : undefined,
  };
}
