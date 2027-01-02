"use server";

import Anthropic from "@anthropic-ai/sdk";
import { caricaContesto } from "@/lib/contesto";

// Lettura della foto della distinta avversaria: numeri, cognomi, titolari e staff.
// Serve la chiave ANTHROPIC_API_KEY nelle variabili d'ambiente del server.

export type GiocatoreDistinta = { numero: number; cognome: string; nome: string; titolare: boolean; portiere: boolean; capitano: boolean };
export type StaffDistinta = { ruolo: string; cognome: string; nome: string };
export type EsitoDistinta =
  | { ok: true; squadra: string; giocatori: GiocatoreDistinta[]; staff: StaffDistinta[] }
  | { ok: false; errore: string };

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["squadra", "giocatori", "staff"],
  properties: {
    squadra: { type: "string", description: "Nome della squadra della distinta, se scritto; altrimenti stringa vuota." },
    giocatori: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["numero", "cognome", "nome", "titolare", "portiere", "capitano"],
        properties: {
          numero: { type: "integer", description: "Numero di maglia." },
          cognome: { type: "string" },
          nome: { type: "string", description: "Nome di battesimo, stringa vuota se assente." },
          titolare: { type: "boolean", description: "true se è tra i titolari, false se è tra le riserve." },
          portiere: { type: "boolean", description: "true se indicato come portiere (P, POR, numero 1 titolare, ecc.)." },
          capitano: { type: "boolean", description: "true se indicato come capitano (C, K, cap.)." },
        },
      },
    },
    staff: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ruolo", "cognome", "nome"],
        properties: {
          ruolo: { type: "string", description: "Es. Allenatore, Dirigente, Massaggiatore, Assistente." },
          cognome: { type: "string" },
          nome: { type: "string" },
        },
      },
    },
  },
} as const;

const ISTRUZIONI = `Leggi la foto di una distinta di gara di calcio giovanile italiano (modulo FIGC, stampato o scritto a mano).
Estrai tutti i giocatori con numero di maglia, cognome e nome, distinguendo titolari e riserve: di solito i titolari sono le prime righe (11, 9, 7 o 5 a seconda del formato) o sono in una sezione separata; le riserve seguono.
Estrai anche lo staff (allenatore, dirigenti, massaggiatore…).
Se una riga è illeggibile, saltala. Non inventare nomi o numeri. Scrivi i cognomi con l'iniziale maiuscola.`;

export async function leggiDistinta(immagine: string, mediaType: string, formato: number): Promise<EsitoDistinta> {
  const ctx = await caricaContesto();
  if (!ctx.puoGestire) return { ok: false, errore: "Non hai i permessi per questa funzione." };
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, errore: "La lettura delle foto non è ancora attiva: manca la chiave del servizio sul server." };
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(mediaType) || immagine.length > 6_000_000) {
    return { ok: false, errore: "Foto non valida o troppo grande." };
  }

  const client = new Anthropic();
  try {
    const risposta = await client.beta.messages.create({
      model: "claude-opus-5-6",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA as unknown as Record<string, unknown> } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType as "image/jpeg", data: immagine } },
            { type: "text", text: `${ISTRUZIONI}\nLa partita è ${formato} contro ${formato}.` },
          ],
        },
      ],
    });
    if (risposta.stop_reason !== "end_turn") {
      return { ok: false, errore: "Non sono riuscito a leggere la distinta. Riprova con una foto più nitida." };
    }
    const testo = risposta.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const dati = JSON.parse(testo) as { squadra: string; giocatori: GiocatoreDistinta[]; staff: StaffDistinta[] };
    // numeri unici e sensati
    const visti = new Set<number>();
    const giocatori = dati.giocatori.filter((g) => {
      if (!Number.isInteger(g.numero) || g.numero < 0 || g.numero > 99 || visti.has(g.numero)) return false;
      visti.add(g.numero);
      return true;
    });
    if (!giocatori.length) return { ok: false, errore: "Nella foto non ho trovato giocatori. Inquadra tutta la distinta." };
    return { ok: true, squadra: dati.squadra, giocatori, staff: dati.staff };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { ok: false, errore: "Servizio occupato, riprova tra poco." };
    if (e instanceof Anthropic.APIError) return { ok: false, errore: `Errore del servizio di lettura (${e.status ?? "rete"}).` };
    return { ok: false, errore: "Non sono riuscito a leggere la distinta." };
  }
}
