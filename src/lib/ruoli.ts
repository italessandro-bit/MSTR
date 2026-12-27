export const RUOLI = ["Portiere", "Difensore", "Centrocampista", "Attaccante"] as const;
export type Ruolo = (typeof RUOLI)[number];

// Posizioni in campo, con le sigle in uso nei videogiochi di calcio.
export const POSIZIONI: { gruppo: Ruolo; voci: { sigla: string; nome: string }[] }[] = [
  { gruppo: "Portiere", voci: [{ sigla: "POR", nome: "Portiere" }] },
  {
    gruppo: "Difensore",
    voci: [
      { sigla: "TD", nome: "Terzino destro" },
      { sigla: "TDA", nome: "Terzino destro di spinta" },
      { sigla: "DC", nome: "Difensore centrale" },
      { sigla: "TS", nome: "Terzino sinistro" },
      { sigla: "TSA", nome: "Terzino sinistro di spinta" },
    ],
  },
  {
    gruppo: "Centrocampista",
    voci: [
      { sigla: "CDC", nome: "Centrocampista difensivo" },
      { sigla: "CC", nome: "Centrocampista centrale" },
      { sigla: "COC", nome: "Centrocampista offensivo" },
      { sigla: "ED", nome: "Esterno destro" },
      { sigla: "ES", nome: "Esterno sinistro" },
    ],
  },
  {
    gruppo: "Attaccante",
    voci: [
      { sigla: "AD", nome: "Ala destra" },
      { sigla: "AS", nome: "Ala sinistra" },
      { sigla: "SP", nome: "Seconda punta" },
      { sigla: "AT", nome: "Attaccante centrale" },
    ],
  },
];

export const SIGLE: string[] = POSIZIONI.flatMap((g) => g.voci.map((v) => v.sigla));

export function ruoloValido(valore: string | null): Ruolo | null {
  return RUOLI.find((r) => r === valore) ?? null;
}

// Mantiene l'ordine di preferenza scelto, toglie doppioni e valori estranei.
export function posizioniValide(valori: FormDataEntryValue[]): string[] {
  const valide = new Set(SIGLE);
  const risultato: string[] = [];
  for (const v of valori) {
    if (typeof v === "string" && valide.has(v) && !risultato.includes(v)) risultato.push(v);
  }
  return risultato;
}

export function ordineRuolo(ruolo: string | null | undefined): number {
  const i = RUOLI.findIndex((r) => r === ruolo);
  return i === -1 ? RUOLI.length : i;
}
