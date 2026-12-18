"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Esito } from "@/components/modulo-azione";
import { caricaContesto, richiediSocieta } from "@/lib/contesto";
import { messaggioErrore } from "@/lib/errori";
import { intero, testo } from "@/lib/formato";
import { posizioniValide, ruoloValido } from "@/lib/ruoli";

function aggiorna() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------
// Prima configurazione
// ---------------------------------------------------------------------
export async function configuraSocieta(_: Esito, dati: FormData): Promise<Esito> {
  const ctx = await caricaContesto();
  const nomeSocieta = testo(dati.get("nome_societa"));
  const nomeStagione = testo(dati.get("nome_stagione"));
  const inizio = testo(dati.get("inizio"));
  const fine = testo(dati.get("fine"));
  if (!nomeSocieta || !nomeStagione || !inizio || !fine)
    return { errore: "Compila tutti i campi." };
  if (fine <= inizio) return { errore: "La fine della stagione deve essere dopo l'inizio." };

  const { error } = await ctx.supabase.rpc("crea_societa_iniziale", {
    p_nome_societa: nomeSocieta,
    p_nome_stagione: nomeStagione,
    p_inizio_stagione: inizio,
    p_fine_stagione: fine,
  });
  if (error?.message?.includes("già collegato")) {
    aggiorna();
    redirect("/");
  }
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect("/squadre/nuova");
}

// ---------------------------------------------------------------------
// Squadre
// ---------------------------------------------------------------------
export async function creaSquadra(_: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Il nome della squadra è obbligatorio." };
  const annoDa = intero(dati.get("anno_da"));
  const annoA = intero(dati.get("anno_a")) ?? annoDa;
  if (annoDa && annoA && annoA < annoDa)
    return { errore: "L'anno di nascita finale non può essere precedente a quello iniziale." };

  const { data: id, error } = await ctx.supabase.rpc("crea_squadra", {
    p_societa: ctx.societa.id,
    p_stagione: ctx.stagione.id,
    p_nome: nome,
    p_categoria: testo(dati.get("categoria")),
    p_livello: testo(dati.get("livello")),
    p_fascia_eta: testo(dati.get("fascia_eta")),
    p_anno_da: annoDa,
    p_anno_a: annoA,
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/squadre/${id}`);
}

// ---------------------------------------------------------------------
// Inserimento in rosa o nello staff
// ---------------------------------------------------------------------
export async function aggiungiAllaSquadra(
  squadraId: string,
  tipo: "giocatore" | "staff",
  personaId: string | null,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  const cognome = testo(dati.get("cognome"));
  if (!personaId && (!nome || !cognome)) return { errore: "Nome e cognome sono obbligatori." };
  const ruoloStaff = testo(dati.get("ruolo_staff"));
  if (tipo === "staff" && !ruoloStaff) return { errore: "Scegli il ruolo nello staff." };
  const numero = intero(dati.get("numero_maglia"));
  if (numero !== null && (numero < 0 || numero > 99))
    return { errore: "Il numero di maglia deve essere tra 0 e 99." };

  const { error } = await ctx.supabase.rpc("aggiungi_alla_squadra", {
    p_squadra: squadraId,
    p_tipo: tipo,
    p_persona: personaId,
    p_nome: nome,
    p_cognome: cognome,
    p_data_nascita: testo(dati.get("data_nascita")),
    p_data_inizio: testo(dati.get("data_inizio")),
    p_numero_maglia: numero,
    p_ruolo: tipo === "giocatore" ? ruoloValido(testo(dati.get("ruolo"))) : null,
    p_posizioni: tipo === "giocatore" ? posizioniValide(dati.getAll("posizioni")) : null,
    p_ruolo_staff: ruoloStaff,
    p_responsabile: dati.get("responsabile") === "on",
    p_natura: "principale",
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/squadre/${squadraId}${tipo === "staff" ? "?vista=staff" : ""}`);
}

// ---------------------------------------------------------------------
// Anagrafica
// ---------------------------------------------------------------------
export async function aggiornaPersona(personaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  const cognome = testo(dati.get("cognome"));
  if (!nome || !cognome) return { errore: "Nome e cognome sono obbligatori." };
  const cf = testo(dati.get("codice_fiscale"))?.toUpperCase() ?? null;

  const { error } = await ctx.supabase
    .from("persona")
    .update({
      nome,
      cognome,
      data_nascita: testo(dati.get("data_nascita")),
      sesso: testo(dati.get("sesso")),
      luogo_nascita: testo(dati.get("luogo_nascita")),
      codice_fiscale: cf,
      numero_tessera: testo(dati.get("numero_tessera")),
      email: testo(dati.get("email")),
      telefono: testo(dati.get("telefono")),
      note: testo(dati.get("note")),
    })
    .eq("id", personaId);
  if (error) return { errore: messaggioErrore(error) };

  if (dati.has("ruolo")) {
    const { error: e2 } = await ctx.supabase.from("profilo_giocatore").upsert({
      persona_id: personaId,
      societa_id: ctx.societa.id,
      ruolo: ruoloValido(testo(dati.get("ruolo"))),
      posizioni: posizioniValide(dati.getAll("posizioni")),
      piede: testo(dati.get("piede")),
    });
    if (e2) return { errore: messaggioErrore(e2) };
  }
  aggiorna();
  return { messaggio: "Dati salvati." };
}

// ---------------------------------------------------------------------
// Appartenenze
// ---------------------------------------------------------------------

// Correzione: modifica i dati dell'appartenenza senza creare storico sportivo.
export async function correggiAppartenenza(
  appartenenzaId: string,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  const ctx = await richiediSocieta();
  const numero = intero(dati.get("numero_maglia"));
  const aggiornamento: Record<string, unknown> = {
    data_inizio: testo(dati.get("data_inizio")),
  };
  if (dati.has("numero_maglia")) aggiornamento.numero_maglia = numero;
  if (dati.has("ruolo_staff")) aggiornamento.ruolo_staff_id = testo(dati.get("ruolo_staff"));
  if (dati.has("ruolo_staff")) aggiornamento.responsabile = dati.get("responsabile") === "on";
  if (!aggiornamento.data_inizio) return { errore: "La data di inizio è obbligatoria." };

  const { error } = await ctx.supabase
    .from("appartenenza")
    .update(aggiornamento)
    .eq("id", appartenenzaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Correzione salvata." };
}

// Uscita dalla rosa o dallo staff: chiude l'appartenenza, l'anagrafica resta.
export async function chiudiAppartenenza(
  appartenenzaId: string,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  const ctx = await richiediSocieta();
  const dataFine = testo(dati.get("data_fine"));
  const motivo = testo(dati.get("motivo"));
  if (!dataFine || !motivo) return { errore: "Indica data e motivo dell'uscita." };

  const { error } = await ctx.supabase
    .from("appartenenza")
    .update({ data_fine: dataFine, motivo_chiusura: motivo })
    .eq("id", appartenenzaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Uscita registrata. Lo storico resta consultabile." };
}

// Trasferimento reale ad altra squadra.
export async function trasferisci(
  appartenenzaId: string,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  const ctx = await richiediSocieta();
  const destinazione = testo(dati.get("squadra"));
  const dataTrasferimento = testo(dati.get("data"));
  if (!destinazione || !dataTrasferimento)
    return { errore: "Scegli la squadra e la data del trasferimento." };

  const { error } = await ctx.supabase.rpc("trasferisci", {
    p_appartenenza: appartenenzaId,
    p_squadra_destinazione: destinazione,
    p_data: dataTrasferimento,
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Trasferimento registrato." };
}

// ---------------------------------------------------------------------
// Nuovo giocatore dall'anagrafica, con la sua squadra
// ---------------------------------------------------------------------
export async function creaGiocatore(_: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  const cognome = testo(dati.get("cognome"));
  const squadra = testo(dati.get("squadra"));
  if (!nome || !cognome) return { errore: "Nome e cognome sono obbligatori." };
  if (!squadra) return { errore: "Scegli la squadra del giocatore." };
  const numero = intero(dati.get("numero_maglia"));
  if (numero !== null && (numero < 0 || numero > 99))
    return { errore: "Il numero di maglia deve essere tra 0 e 99." };

  const { error } = await ctx.supabase.rpc("aggiungi_alla_squadra", {
    p_squadra: squadra,
    p_tipo: "giocatore",
    p_persona: null,
    p_nome: nome,
    p_cognome: cognome,
    p_data_nascita: testo(dati.get("data_nascita")),
    p_data_inizio: testo(dati.get("data_inizio")),
    p_numero_maglia: numero,
    p_ruolo: ruoloValido(testo(dati.get("ruolo"))),
    p_posizioni: posizioniValide(dati.getAll("posizioni")),
    p_ruolo_staff: null,
    p_responsabile: false,
    p_natura: "principale",
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/squadre/${squadra}`);
}

// Assegna una squadra a una persona che al momento non ne ha
export async function assegnaSquadra(personaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const squadra = testo(dati.get("squadra"));
  if (!squadra) return { errore: "Scegli la squadra." };
  const { error } = await ctx.supabase.rpc("aggiungi_alla_squadra", {
    p_squadra: squadra,
    p_tipo: "giocatore",
    p_persona: personaId,
    p_nome: null,
    p_cognome: null,
    p_data_nascita: null,
    p_data_inizio: testo(dati.get("data_inizio")),
    p_numero_maglia: intero(dati.get("numero_maglia")),
    p_ruolo: null,
    p_posizioni: null,
    p_ruolo_staff: null,
    p_responsabile: false,
    p_natura: "principale",
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Squadra assegnata." };
}
