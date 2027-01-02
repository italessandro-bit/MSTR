// Dettagli degli eventi del Bordocampo: liste brevi, da scegliere con un tocco.

export type Gruppo = { chiave: string; titolo: string; voci: string[] };

// Gol (fatti e subiti)
export const DETTAGLI_GOL: Gruppo[] = [
  {
    chiave: "azione",
    titolo: "Tipo di azione",
    voci: ["Azione manovrata", "Contropiede", "Recupero alto", "Calcio d'angolo", "Punizione", "Rigore", "Respinta su rigore", "Rimessa laterale", "Errore avversario", "Mischia"],
  },
  { chiave: "conclusione", titolo: "Conclusione", voci: ["Destro", "Sinistro", "Testa", "Altro"] },
  { chiave: "tiro", titolo: "Come", voci: ["Di prima", "Dopo controllo", "Dopo dribbling", "Pallonetto", "Tap-in", "Ribattuta", "Tiro da fermo"] },
  { chiave: "zona", titolo: "Da dove", voci: ["Area piccola", "Area di rigore", "Fuori area"] },
];

export const MOTIVI_GIALLO = [
  "Fallo di gioco",
  "Fallo tattico",
  "Proteste",
  "Simulazione",
  "Comportamento antisportivo",
  "Perdita di tempo",
  "Fallo di mano",
  "Ripetute infrazioni",
  "Distanza non rispettata",
  "Entrata o uscita senza permesso",
];
export const MOTIVI_ROSSO = [
  "Grave fallo di gioco",
  "Condotta violenta",
  "Chiara occasione da gol",
  "Mani su occasione da gol",
  "Linguaggio offensivo",
  "Sputo",
  "Altro",
];
export const MOTIVI_STAFF = ["Proteste", "Comportamento non corretto", "Fuori dall'area tecnica", "Linguaggio offensivo", "Altro"];
export const RUOLI_STAFF_AVVERSARIO = ["Allenatore", "Vice allenatore", "Dirigente", "Preparatore", "Massaggiatore", "Altro"];

export const MOTIVI_CAMBIO = ["Scelta tattica", "Stanchezza", "Infortunio", "Ammonito", "Minutaggio", "Rendimento", "Richiesta del giocatore"];

export const DETTAGLI_INFORTUNIO: Gruppo[] = [
  { chiave: "zona", titolo: "Dove", voci: ["Caviglia", "Ginocchio", "Coscia", "Polpaccio", "Inguine", "Piede", "Schiena", "Testa", "Spalla o braccio", "Altro"] },
  { chiave: "esito", titolo: "Esito", voci: ["Riprende a giocare", "Deve uscire"] },
];

// Colori per le maglie
export const COLORI_MAGLIA = [
  "#dc2626",
  "#2563eb",
  "#f8fafc",
  "#0f172a",
  "#16a34a",
  "#facc15",
  "#f97316",
  "#7c3aed",
  "#0ea5e9",
  "#ec4899",
  "#7f1d1d",
  "#64748b",
];
// Testo leggibile sopra una maglia
export function testoSu(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 150 ? "#0f172a" : "#ffffff";
}

// Come è finito un rigore non segnato
export const ESITI_RIGORE = ["Parato", "Fuori", "Palo o traversa"];
