// Traduce gli errori del database in messaggi comprensibili.
type ErroreDb = { code?: string; message?: string; details?: string } | null | undefined;

export function messaggioErrore(errore: ErroreDb): string {
  if (!errore) return "Si è verificato un errore imprevisto.";
  const testo = `${errore.message ?? ""} ${errore.details ?? ""}`;
  switch (errore.code) {
    case "23P01":
      return "Questo giocatore appartiene già a un'altra squadra in quel periodo. Per spostarlo usa \"Trasferisci\" dalla sua scheda.";
    case "23505":
      if (testo.includes("squadra_nome")) return "Esiste già una squadra attiva con questo nome.";
      if (testo.includes("persona_cf")) return "Questo codice fiscale è già associato a un'altra persona.";
      if (testo.includes("stagione")) return "Esiste già una stagione con questo nome.";
      return "Questo dato esiste già.";
    case "23514":
      if (testo.includes("data_fine")) return "La data di fine non può essere precedente alla data di inizio.";
      if (testo.includes("numero_maglia")) return "Il numero di maglia deve essere tra 0 e 99.";
      if (testo.includes("codice_fiscale")) return "Il codice fiscale deve avere 16 caratteri (lettere maiuscole e numeri).";
      return "Alcuni dati non sono validi. Controlla i campi e riprova.";
    case "42501":
      return "Non hai i permessi per questa operazione.";
    case "P0001":
      return errore.message ?? "Operazione non consentita.";
    default:
      return "Si è verificato un errore. Riprova; se il problema continua, segnalalo.";
  }
}
