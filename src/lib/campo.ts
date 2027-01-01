// Griglia delle zone del campo, uguale in tutta l'app.
// Il campo è verticale e la squadra descritta attacca verso l'alto.
// 5 corridoi (fascia, mezzo spazio, centro, mezzo spazio, fascia) e
// 6 fasce orizzontali di circa 16 metri (la prima è la profondità dell'area).
export const COLONNE = 5;
export const RIGHE = 6;
export const CELLE = COLONNE * RIGHE;

export const NOMI_COLONNE = ["Fascia sinistra", "Mezzo spazio sinistro", "Centro", "Mezzo spazio destro", "Fascia destra"];

export function cella(riga: number, colonna: number): number {
  return riga * COLONNE + colonna;
}

// Tutte le celle delle righe e colonne indicate
export function zona(righe: number[], colonne: number[]): number[] {
  return righe.flatMap((r) => colonne.map((c) => cella(r, c))).sort((a, b) => a - b);
}

export function celleValide(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < CELLE))].sort((a, b) => a - b);
}
