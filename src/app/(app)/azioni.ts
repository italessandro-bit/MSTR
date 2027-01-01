"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Esito } from "@/components/modulo-azione";
import { caricaContesto, richiediSocieta } from "@/lib/contesto";
import { messaggioErrore } from "@/lib/errori";
import { intero, testo } from "@/lib/formato";
import { posizioniValide, ruoloValido } from "@/lib/ruoli";
import { profiloDaModulo, profiloVuoto } from "@/lib/piano-gara";
import { caricaCatalogo } from "@/lib/catalogo-gioco";
import { uno } from "@/lib/dati";
import { oggiIso } from "@/lib/formato";
import { leggiLinkMappa } from "@/lib/luoghi";
import { leggiParti } from "@/lib/configurazioni";
import { perLibreria } from "@/lib/libreria";
import { GRUPPI_ASPETTO } from "@/lib/categorie-lavoro";
import { leggiAspetto, leggiColore, leggiFondo, leggiLinee } from "@/lib/disegno-campo";
import { leggiPreparatori } from "@/lib/preparatore";
import { giornoDellaData, leggiSettimana, NOMI_GIORNI, settimanaDelProgramma } from "@/lib/settimana";
import {
  arrotonda,
  leggiConfini,
  leggiEsercizi,
  leggiEsercizio,
  misureDefault,
  ORGANIZZAZIONE_ATTUALE,
  leggiRettangolo,
  misureCampo,
  type Esercizio,
  type Rettangolo,
  type Misure,
} from "@/lib/seduta";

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
  redirect(`/squadre/${squadraId}/rosa${tipo === "staff" ? "?vista=staff" : ""}`);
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
  redirect(`/squadre/${squadra}/rosa`);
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

// ---------------------------------------------------------------------
// Partite
// ---------------------------------------------------------------------
const TIPI_COMPETIZIONE = ["campionato", "torneo", "coppa"] as const;
type Ctx = Awaited<ReturnType<typeof richiediSocieta>>;

// Crea la competizione (se non esiste già con quel nome) e vi iscrive la squadra
async function nuovaCompetizione(
  ctx: Ctx,
  squadraId: string,
  nome: string,
  tipoScelto: string | null,
): Promise<{ id: string } | { errore: string }> {
  const tipo = TIPI_COMPETIZIONE.find((t) => t === tipoScelto) ?? "campionato";
  const { data: esistente } = await ctx.supabase
    .from("competizione")
    .select("id")
    .eq("stagione_id", ctx.stagione.id)
    .ilike("nome", nome.replace(/[%_\\]/g, "\\$&"))
    .is("archiviato_il", null)
    .maybeSingle();
  let id = esistente?.id as string | undefined;
  if (!id) {
    const { data: creata, error } = await ctx.supabase
      .from("competizione")
      .insert({ societa_id: ctx.societa.id, stagione_id: ctx.stagione.id, nome, tipo })
      .select("id")
      .single();
    if (error) return { errore: messaggioErrore(error) };
    id = creata.id as string;
  }
  const errore = await iscriviSquadra(ctx, squadraId, id);
  return errore ? { errore } : { id };
}

async function iscriviSquadra(ctx: Ctx, squadraId: string, competizioneId: string): Promise<string | null> {
  const { data: gia } = await ctx.supabase
    .from("iscrizione_competizione")
    .select("id, archiviato_il")
    .eq("competizione_id", competizioneId)
    .eq("squadra_id", squadraId)
    .maybeSingle();
  if (gia && !gia.archiviato_il) return null;
  const { error } = gia
    ? await ctx.supabase.from("iscrizione_competizione").update({ archiviato_il: null }).eq("id", gia.id)
    : await ctx.supabase
        .from("iscrizione_competizione")
        .insert({ societa_id: ctx.societa.id, competizione_id: competizioneId, squadra_id: squadraId });
  return error ? messaggioErrore(error) : null;
}

// Competizione scelta nel modulo partita: "" = amichevole, "nuova" = da creare
async function risolviCompetizione(
  ctx: Ctx,
  squadraId: string,
  dati: FormData,
): Promise<{ id: string | null } | { errore: string }> {
  const scelta = testo(dati.get("competizione_id"));
  if (!scelta) return { id: null };
  if (scelta !== "nuova") {
    const errore = await iscriviSquadra(ctx, squadraId, scelta);
    return errore ? { errore } : { id: scelta };
  }
  const nome = testo(dati.get("competizione_nome"));
  if (!nome) return { errore: "Scrivi il nome della nuova competizione." };
  return nuovaCompetizione(ctx, squadraId, nome, testo(dati.get("competizione_tipo")));
}

function datiFormato(dati: FormData) {
  return {
    giocatori: intero(dati.get("giocatori_per_parte")) ?? 11,
    tempi: intero(dati.get("numero_tempi")) ?? 2,
    durata: intero(dati.get("durata_tempo_min")) ?? 40,
    rientri: dati.get("rientri_ammessi") === "on",
    maxCambi: intero(dati.get("max_sostituzioni")),
  };
}

function controllaFormato(f: ReturnType<typeof datiFormato>): string | null {
  if (f.giocatori < 3 || f.giocatori > 11) return "I giocatori per parte devono essere tra 3 e 11.";
  if (f.tempi < 1 || f.tempi > 6) return "I tempi devono essere tra 1 e 6.";
  if (f.durata < 5 || f.durata > 60) return "La durata di un tempo deve essere tra 5 e 60 minuti.";
  if (f.maxCambi !== null && (f.maxCambi < 0 || f.maxCambi > 30))
    return "Il numero massimo di sostituzioni deve essere tra 0 e 30.";
  return null;
}

// Dove si gioca: in casa il campo (con configurazione e parte), in
// trasferta il testo libero
async function doveSiGioca(ctx: Awaited<ReturnType<typeof richiediSocieta>>, dati: FormData) {
  const inCasa = dati.get("in_casa") !== "trasferta";
  const campo = inCasa ? testo(dati.get("campo")) : null;
  let configurazione = campo ? testo(dati.get("configurazione")) : null;
  let parte: number | null = null;
  if (configurazione) {
    const { data: c } = await ctx.supabase.from("configurazione_campo").select("campo_id, parti").eq("id", configurazione).maybeSingle();
    const n = Number(dati.get("parte"));
    if (!c || c.campo_id !== campo) configurazione = null;
    else if (Number.isInteger(n) && n >= 0 && n < (Array.isArray(c.parti) ? c.parti.length : 0)) parte = n;
  }
  return {
    campo_id: campo,
    configurazione_id: configurazione,
    parte: configurazione ? parte : null,
    luogo: campo ? null : testo(dati.get("luogo")),
  };
}

export async function creaPartita(squadraId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const data = testo(dati.get("data"));
  const avversario = testo(dati.get("avversario"));
  if (!data || !avversario) return { errore: "Data e avversario sono obbligatori." };
  const f = datiFormato(dati);
  const problema = controllaFormato(f);
  if (problema) return { errore: problema };
  const comp = await risolviCompetizione(ctx, squadraId, dati);
  if ("errore" in comp) return { errore: comp.errore };

  const { data: id, error } = await ctx.supabase.rpc("crea_partita", {
    p_squadra: squadraId,
    p_data: data,
    p_ora: testo(dati.get("ora")),
    p_luogo: null,
    p_avversario: avversario,
    p_in_casa: dati.get("in_casa") !== "trasferta",
    p_competizione_nome: null,
    p_competizione_tipo: null,
    p_giocatori_per_parte: f.giocatori,
    p_numero_tempi: f.tempi,
    p_durata_tempo_min: f.durata,
    p_rientri_ammessi: f.rientri,
    p_max_sostituzioni: f.maxCambi,
  });
  if (error) return { errore: messaggioErrore(error) };
  const { error: e3 } = await ctx.supabase.from("attivita").update(await doveSiGioca(ctx, dati)).eq("id", id);
  if (e3) return { errore: messaggioErrore(e3) };
  if (comp.id) {
    const { error: e2 } = await ctx.supabase.from("partita").update({ competizione_id: comp.id }).eq("attivita_id", id);
    if (e2) return { errore: messaggioErrore(e2) };
  }
  aggiorna();
  redirect(`/partite/${id}`);
}

export async function aggiornaPartita(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const data = testo(dati.get("data"));
  const avversario = testo(dati.get("avversario"));
  if (!data || !avversario) return { errore: "Data e avversario sono obbligatori." };
  const f = datiFormato(dati);
  const problema = controllaFormato(f);
  if (problema) return { errore: problema };

  const { data: att, error: e1 } = await ctx.supabase
    .from("attivita")
    .update({ data, ora: testo(dati.get("ora")), ...(await doveSiGioca(ctx, dati)) })
    .eq("id", attivitaId)
    .select("squadra_id")
    .single();
  if (e1) return { errore: messaggioErrore(e1) };
  const comp = dati.has("competizione_id") ? await risolviCompetizione(ctx, att.squadra_id as string, dati) : null;
  if (comp && "errore" in comp) return { errore: comp.errore };
  const { error: e2 } = await ctx.supabase
    .from("partita")
    .update({
      avversario,
      in_casa: dati.get("in_casa") !== "trasferta",
      giocatori_per_parte: f.giocatori,
      numero_tempi: f.tempi,
      durata_tempo_min: f.durata,
      rientri_ammessi: f.rientri,
      max_sostituzioni: f.maxCambi,
      ...(comp ? { competizione_id: comp.id } : {}),
    })
    .eq("attivita_id", attivitaId);
  if (e2) return { errore: messaggioErrore(e2) };
  aggiorna();
  return { messaggio: "Partita aggiornata." };
}

export async function annullaPartita(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const annulla = dati.get("annulla") === "si";
  const { error } = await ctx.supabase
    .from("attivita")
    .update({ stato: annulla ? "annullata" : "programmata" })
    .eq("id", attivitaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: annulla ? "Partita annullata." : "Partita ripristinata." };
}

// Salva l'elenco dei convocati e i numeri di maglia per la partita
export async function salvaConvocati(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const scelti = new Set(dati.getAll("convocati").filter((v): v is string => typeof v === "string"));
  const candidati = dati.getAll("candidati").filter((v): v is string => typeof v === "string");

  const { data: esistenti, error: e0 } = await ctx.supabase
    .from("partecipazione")
    .select("persona_id")
    .eq("attivita_id", attivitaId);
  if (e0) return { errore: messaggioErrore(e0) };
  const giaPresenti = new Set((esistenti ?? []).map((r) => r.persona_id as string));

  const righe = candidati
    .filter((id) => scelti.has(id) || giaPresenti.has(id))
    .map((id) => {
      const numero = intero(dati.get(`maglia_${id}`));
      return {
        societa_id: ctx.societa.id,
        attivita_id: attivitaId,
        persona_id: id,
        convocato: scelti.has(id),
        numero_maglia: numero !== null && numero >= 0 && numero <= 99 ? numero : null,
      };
    });

  const doppi = righe
    .filter((r) => r.convocato && r.numero_maglia !== null)
    .map((r) => r.numero_maglia)
    .filter((n, i, arr) => arr.indexOf(n) !== i);
  if (doppi.length > 0)
    return { errore: `Numero di maglia assegnato a più convocati: ${[...new Set(doppi)].join(", ")}.` };

  if (righe.length > 0) {
    const { error } = await ctx.supabase
      .from("partecipazione")
      .upsert(righe, { onConflict: "attivita_id,persona_id" });
    if (error) return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: `Convocati salvati: ${scelti.size}.` };
}

// Aggiunge alla lista un giocatore di un'altra squadra (resta della sua squadra)
export async function aggiungiConvocatoEsterno(
  attivitaId: string,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  const ctx = await richiediSocieta();
  const persona = testo(dati.get("persona"));
  if (!persona) return { errore: "Scegli il giocatore." };
  const { error } = await ctx.supabase.from("partecipazione").upsert(
    { societa_id: ctx.societa.id, attivita_id: attivitaId, persona_id: persona, convocato: true },
    { onConflict: "attivita_id,persona_id" },
  );
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Giocatore aggiunto ai convocati." };
}

// ---------------------------------------------------------------------
// Società: luoghi e campi
// ---------------------------------------------------------------------
const TIPI_LUOGO = ["centro_sportivo", "stadio", "oratorio", "palestra", "altro"] as const;

export async function creaLuogo(_: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Il nome del luogo è obbligatorio." };
  const tipo = TIPI_LUOGO.find((t) => t === testo(dati.get("tipo"))) ?? "centro_sportivo";
  const { data, error } = await ctx.supabase
    .from("luogo")
    .insert({
      societa_id: ctx.societa.id,
      nome,
      tipo,
      indirizzo: testo(dati.get("indirizzo")),
      link_mappa: leggiLinkMappa(testo(dati.get("link_mappa"))),
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { errore: "Esiste già un luogo con questo nome." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  redirect(`/societa/luoghi/${data.id}`);
}

export async function aggiornaLuogo(luogoId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Il nome del luogo è obbligatorio." };
  const tipo = TIPI_LUOGO.find((t) => t === testo(dati.get("tipo"))) ?? "centro_sportivo";
  const { error } = await ctx.supabase
    .from("luogo")
    .update({
      nome,
      tipo,
      indirizzo: testo(dati.get("indirizzo")),
      link_mappa: leggiLinkMappa(testo(dati.get("link_mappa"))),
      note: testo(dati.get("note")),
    })
    .eq("id", luogoId);
  if (error) {
    if (error.code === "23505") return { errore: "Esiste già un luogo con questo nome." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: "Luogo aggiornato." };
}

function metri(v: FormDataEntryValue | null, min: number, max: number): number | null {
  const n = Number(String(v ?? "").replace(",", "."));
  return String(v ?? "").trim() && Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null;
}

function datiCampo(dati: FormData) {
  return {
    nome: testo(dati.get("nome")),
    fondo: leggiFondo(testo(dati.get("fondo"))),
    linee: leggiLinee(testo(dati.get("linee"))),
    aspetto: leggiAspetto(testo(dati.get("aspetto"))),
    colore: leggiColore(testo(dati.get("colore"))),
    formato_massimo: intero(dati.get("formato_massimo")),
    lunghezza_m: metri(dati.get("lunghezza_m"), 10, 130),
    larghezza_m: metri(dati.get("larghezza_m"), 5, 100),
    confini: leggiConfini({
      alto: dati.get("confine_alto"),
      basso: dati.get("confine_basso"),
      sinistra: dati.get("confine_sinistra"),
      destra: dati.get("confine_destra"),
    }),
    note: testo(dati.get("note")),
  };
}

export async function creaCampo(luogoId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const campo = datiCampo(dati);
  if (!campo.nome) return { errore: "Il nome del campo è obbligatorio." };
  const { error } = await ctx.supabase
    .from("campo")
    .insert({ societa_id: ctx.societa.id, luogo_id: luogoId, ...campo });
  if (error) {
    if (error.code === "23505") return { errore: "In questo luogo esiste già un campo con questo nome." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: `Campo "${campo.nome}" aggiunto.` };
}

export async function aggiornaCampo(campoId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const campo = datiCampo(dati);
  if (!campo.nome) return { errore: "Il nome del campo è obbligatorio." };
  const { error } = await ctx.supabase.from("campo").update(campo).eq("id", campoId);
  if (error) {
    if (error.code === "23505") return { errore: "In questo luogo esiste già un campo con questo nome." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: "Campo aggiornato." };
}

// Dove sono usati dei campi da oggi in poi: allenamenti e partite in
// calendario e programmi ancora attivi
async function usoDeiCampi(ctx: Awaited<ReturnType<typeof richiediSocieta>>, campi: string[]) {
  if (!campi.length) return { attivita: 0, programmi: 0 };
  const oggi = oggiIso();
  const [{ count }, { data: programmi }] = await Promise.all([
    ctx.supabase
      .from("attivita")
      .select("id", { count: "exact", head: true })
      .in("campo_id", campi)
      .is("archiviato_il", null)
      .neq("stato", "annullata")
      .gte("data", oggi),
    ctx.supabase.from("programma_allenamento").select("campo_id, settimana").is("archiviato_il", null).gte("data_fine", oggi),
  ]);
  const usati = (programmi ?? []).filter(
    (p) =>
      (Array.isArray(p.settimana) && p.settimana.length
        ? (p.settimana as { campo?: string }[]).some((g) => g.campo && campi.includes(g.campo))
        : campi.includes(p.campo_id as string)),
  ).length;
  return { attivita: count ?? 0, programmi: usati };
}

function testoUso(u: { attivita: number; programmi: number }, cosa: string) {
  const parti = [
    u.attivita ? `${u.attivita} ${u.attivita === 1 ? "allenamento o partita" : "allenamenti o partite"} in calendario` : null,
    u.programmi ? `${u.programmi} ${u.programmi === 1 ? "programma di allenamento" : "programmi di allenamento"}` : null,
  ].filter(Boolean);
  return `${cosa} è usato da ${parti.join(" e ")}. Sposta prima quelli su un altro campo (o interrompi i programmi), poi eliminalo.`;
}

// Elimina un campo: sparisce da scelte ed elenchi (resta nello storico delle
// attività passate). Non si può se è usato da qui in avanti.
export async function eliminaCampo(campoId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const uso = await usoDeiCampi(ctx, [campoId]);
  if (uso.attivita || uso.programmi) return { errore: testoUso(uso, "Il campo") };
  const { error } = await ctx.supabase.from("campo").update({ archiviato_il: new Date().toISOString() }).eq("id", campoId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Campo eliminato." };
}

export async function ripristinaCampo(campoId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase.from("campo").update({ archiviato_il: null }).eq("id", campoId);
  if (error) {
    if (error.code === "23505") return { errore: "C'è già un campo con questo nome: rinominalo prima." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: "Campo ripristinato." };
}

// Elimina un centro sportivo con tutti i suoi campi
export async function eliminaLuogo(luogoId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: campi } = await ctx.supabase.from("campo").select("id").eq("luogo_id", luogoId).is("archiviato_il", null);
  const uso = await usoDeiCampi(ctx, (campi ?? []).map((c) => c.id as string));
  if (uso.attivita || uso.programmi) return { errore: testoUso(uso, "Un campo di questo luogo") };
  const ora = new Date().toISOString();
  const { error } = await ctx.supabase.from("campo").update({ archiviato_il: ora }).eq("luogo_id", luogoId).is("archiviato_il", null);
  if (error) return { errore: messaggioErrore(error) };
  const { error: e2 } = await ctx.supabase.from("luogo").update({ archiviato_il: ora }).eq("id", luogoId);
  if (e2) return { errore: messaggioErrore(e2) };
  aggiorna();
  redirect("/societa/luoghi");
}

// Ripristina un luogo con i campi eliminati insieme a lui
export async function ripristinaLuogo(luogoId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: l } = await ctx.supabase.from("luogo").select("archiviato_il").eq("id", luogoId).single();
  const { error } = await ctx.supabase.from("luogo").update({ archiviato_il: null }).eq("id", luogoId);
  if (error) {
    if (error.code === "23505") return { errore: "C'è già un luogo con questo nome: rinominalo prima." };
    return { errore: messaggioErrore(error) };
  }
  if (l?.archiviato_il) {
    await ctx.supabase.from("campo").update({ archiviato_il: null }).eq("luogo_id", luogoId).eq("archiviato_il", l.archiviato_il);
  }
  aggiorna();
  return { messaggio: "Luogo ripristinato." };
}

// ---------------------------------------------------------------------
// Libreria degli esercizi
// ---------------------------------------------------------------------
// Dalla fase di un allenamento: salva l'esercizio nella libreria (o
// aggiorna quello da cui viene). Chiamata dal browser, non da un modulo.
export async function salvaInLibreria(grezzo: unknown): Promise<{ id: string; nuovo: boolean } | { errore: string }> {
  const ctx = await richiediSocieta();
  if (!ctx.puoGestire) return { errore: "Non puoi modificare la libreria." };
  const def = misureDefault(11);
  const e = leggiEsercizio(grezzo, def);
  if (!e.titolo.trim()) return { errore: "Dai un titolo all'esercizio." };
  if (e.libreria) {
    const { data, error } = await ctx.supabase.from("esercizio").update(perLibreria(e)).eq("id", e.libreria).is("archiviato_il", null).select("id");
    if (error) return { errore: messaggioErrore(error) };
    if (data?.length) {
      aggiorna();
      return { id: e.libreria, nuovo: false };
    }
  }
  const { data, error } = await ctx.supabase
    .from("esercizio")
    .insert({ societa_id: ctx.societa.id, ...perLibreria(e) })
    .select("id")
    .single();
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { id: data.id as string, nuovo: true };
}

function esercizioDalModulo(dati: FormData) {
  let grezzo: unknown = null;
  try {
    grezzo = JSON.parse(String(dati.get("esercizio") ?? "null"));
  } catch {
    return null;
  }
  const def = misureDefault(11);
  return leggiEsercizio(grezzo, def);
}

export async function creaEsercizio(_: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const titolo = testo(dati.get("titolo"));
  if (!titolo) return { errore: "Dai un titolo all'esercizio." };
  const m = misureDefault(Number(dati.get("formato")) || 11);
  const { data, error } = await ctx.supabase
    .from("esercizio")
    .insert({
      societa_id: ctx.societa.id,
      titolo,
      categoria_id: testo(dati.get("categoria_id")),
      campo: { lunghezza: m.lunghezza, larghezza: m.larghezza },
    })
    .select("id")
    .single();
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/societa/esercizi/${data.id}`);
}

export async function salvaEsercizio(esercizioId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const e = esercizioDalModulo(dati);
  if (!e) return { errore: "Dati non validi: ricarica la pagina e riprova." };
  if (!e.titolo.trim()) return { errore: "Dai un titolo all'esercizio." };
  const { error } = await ctx.supabase
    .from("esercizio")
    .update(perLibreria(e))
    .eq("id", esercizioId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Esercizio salvato." };
}

export async function eliminaEsercizio(esercizioId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase.from("esercizio").update({ archiviato_il: new Date().toISOString() }).eq("id", esercizioId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect("/societa/esercizi");
}

// ---------------------------------------------------------------------
// Configurazioni dei campi
// ---------------------------------------------------------------------
async function datiConfigurazione(ctx: Awaited<ReturnType<typeof richiediSocieta>>, campoId: string, dati: FormData) {
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Dai un nome alla configurazione." };
  const uso = dati.get("uso") === "partita" ? "partita" : "allenamento";
  let grezze: unknown;
  try {
    grezze = JSON.parse(String(dati.get("parti") ?? "[]"));
  } catch {
    return { errore: "Dati non validi: ricarica la pagina e riprova." };
  }
  const parti = leggiParti(grezze, await misureDelCampo(ctx, campoId));
  if (!parti.length) return { errore: "Disegna almeno una parte sul campo." };
  return { valori: { nome, uso, parti: uso === "partita" ? parti : parti.map((p) => ({ ...p, formato: null })) } };
}

export async function creaConfigurazione(campoId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const d = await datiConfigurazione(ctx, campoId, dati);
  if (d.errore) return { errore: d.errore };
  const { error } = await ctx.supabase
    .from("configurazione_campo")
    .insert({ societa_id: ctx.societa.id, campo_id: campoId, ordine: Date.now() % 1000000, ...d.valori });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: `Configurazione "${d.valori!.nome}" aggiunta.` };
}

export async function salvaConfigurazione(configurazioneId: string, campoId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const d = await datiConfigurazione(ctx, campoId, dati);
  if (d.errore) return { errore: d.errore };
  const { error } = await ctx.supabase.from("configurazione_campo").update(d.valori!).eq("id", configurazioneId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Configurazione salvata." };
}

export async function eliminaConfigurazione(configurazioneId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase
    .from("configurazione_campo")
    .update({ archiviato_il: new Date().toISOString() })
    .eq("id", configurazioneId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Configurazione eliminata." };
}

// ---------------------------------------------------------------------
// Allenamenti
// ---------------------------------------------------------------------
function orari(dati: FormData): { inizio: string | null; fine: string | null; errore?: string } {
  const inizio = testo(dati.get("ora"));
  const fine = testo(dati.get("ora_fine"));
  if (!inizio || !fine) return { inizio, fine, errore: "Indica l'orario di inizio e di fine." };
  if (fine <= inizio) return { inizio, fine, errore: "L'orario di fine deve essere dopo quello di inizio." };
  return { inizio, fine };
}

// Porzione di campo inviata dal modulo, nelle misure del campo scelto
async function porzioneDelCampo(ctx: Awaited<ReturnType<typeof richiediSocieta>>, campoId: string, dati: FormData): Promise<Rettangolo | null> {
  let grezza: unknown = null;
  try {
    grezza = JSON.parse(String(dati.get("porzione") ?? "null"));
  } catch {
    return null;
  }
  if (!grezza) return null;
  const { data: c } = await ctx.supabase.from("campo").select("lunghezza_m, larghezza_m, formato_massimo").eq("id", campoId).maybeSingle();
  const m = misureCampo(c as { lunghezza_m: number; larghezza_m: number; formato_massimo: number } | null);
  const r = leggiRettangolo(grezza, m);
  return r ? arrotonda(r, m) : null;
}

// Porzione del modulo e, se viene da una configurazione del campo, quale
async function porzioneEScelta(ctx: Awaited<ReturnType<typeof richiediSocieta>>, campo: string, dati: FormData) {
  const porzione = await porzioneDelCampo(ctx, campo, dati);
  const sc = porzione
    ? sceltaValida(misureCampo((await campiConMisure(ctx)).find((c) => c.id === campo) ?? null), dati.get("configurazione"), dati.get("parte"))
    : { configurazione_id: null, parte: null };
  return { porzione, ...sc };
}

async function misureDelCampo(ctx: Awaited<ReturnType<typeof richiediSocieta>>, campoId: string | null) {
  if (!campoId) return misureCampo(null);
  const { data: c } = await ctx.supabase.from("campo").select("lunghezza_m, larghezza_m, formato_massimo").eq("id", campoId).maybeSingle();
  return misureCampo(c as { lunghezza_m: number; larghezza_m: number; formato_massimo: number } | null);
}

async function campiConMisure(ctx: Awaited<ReturnType<typeof richiediSocieta>>) {
  const { data } = await ctx.supabase
    .from("campo")
    .select("id, lunghezza_m, larghezza_m, formato_massimo, configurazione_campo (id, nome, uso, parti, ordine, archiviato_il)");
  return (data ?? []) as {
    id: string;
    lunghezza_m: number | null;
    larghezza_m: number | null;
    formato_massimo: number | null;
    configurazione_campo: { id: string; nome: string; uso: string; parti: unknown; ordine: number; archiviato_il: string | null }[];
  }[];
}

// Configurazione e parte valide per il campo (altrimenti niente: porzione a mano)
function sceltaValida(m: Misure, configurazione: unknown, parte: unknown) {
  const c = typeof configurazione === "string" ? m.configurazioni?.find((x) => x.id === configurazione) : null;
  const n = Number(parte);
  if (!c || parte === "" || parte === null || !Number.isInteger(n) || n < 0 || n >= c.parti.length) return { configurazione_id: null, parte: null };
  return { configurazione_id: c.id, parte: n };
}

// Giorno della settimana tipo del programma per una data
async function giornoDelProgramma(ctx: Awaited<ReturnType<typeof richiediSocieta>>, programmaId: string, data: string) {
  const { data: p } = await ctx.supabase
    .from("programma_allenamento")
    .select("settimana, giorni, ora_inizio, ora_fine, campo_id, porzione, preparatore")
    .eq("id", programmaId)
    .maybeSingle();
  if (!p) return null;
  const settimana = settimanaDelProgramma(p as Parameters<typeof settimanaDelProgramma>[0], await campiConMisure(ctx));
  return settimana.find((g) => g.giorno === giornoDellaData(data)) ?? null;
}

// Settimana tipo inviata dal modulo, controllata
async function settimanaDalModulo(ctx: Awaited<ReturnType<typeof richiediSocieta>>, dati: FormData) {
  let grezza: unknown;
  try {
    grezza = JSON.parse(String(dati.get("settimana") ?? "[]"));
  } catch {
    return { errore: "Dati non validi: ricarica la pagina e riprova." };
  }
  const campi = await campiConMisure(ctx);
  const settimana = leggiSettimana(grezza, campi);
  if (!settimana.length) return { errore: "Scegli almeno un giorno della settimana." };
  for (const g of settimana) {
    const nome = NOMI_GIORNI[g.giorno];
    if (!g.campo || !campi.some((c) => c.id === g.campo)) return { errore: `${nome}: scegli il luogo e il campo.` };
    if (g.fine <= g.ora) return { errore: `${nome}: l'orario di fine deve essere dopo quello di inizio.` };
  }
  return {
    settimana: settimana.map((g) => {
      const m = misureCampo(campi.find((c) => c.id === g.campo) ?? null);
      const sc = g.porzione ? sceltaValida(m, g.configurazione, g.parte) : { configurazione_id: null, parte: null };
      return {
        giorno: g.giorno,
        ora: g.ora,
        fine: g.fine,
        campo: g.campo,
        porzione: g.porzione ? arrotonda(g.porzione, m) : null,
        configurazione: sc.configurazione_id,
        parte: sc.parte,
        preparatori: { atletico: g.preparatori.atletico, portieri: g.preparatori.portieri },
      };
    }),
  };
}

function testoEsitoProgramma(e: { aggiornati: number; creati: number; tolti: number; annullati: number; personalizzati?: number }) {
  return [
    e.aggiornati ? `${e.aggiornati} aggiornati` : null,
    e.creati ? `${e.creati} aggiunti` : null,
    e.tolti ? `${e.tolti} tolti` : null,
    e.annullati ? `${e.annullati} annullati perché avevano già la seduta` : null,
    e.personalizzati ? `${e.personalizzati} modificati a mano lasciati come sono` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

export async function creaProgramma(squadraId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const s = await settimanaDalModulo(ctx, dati);
  if (s.errore) return { errore: s.errore };
  const dal = testo(dati.get("dal"));
  const al = testo(dati.get("al"));
  if (!dal || !al) return { errore: "Indica il periodo." };
  if (al < dal) return { errore: "La data di fine deve essere dopo quella di inizio." };
  const { data: esito, error } = await ctx.supabase.rpc("salva_settimana_programma", {
    p_programma: null,
    p_squadra: squadraId,
    p_settimana: s.settimana,
    p_dal: dal,
    p_al: al,
  });
  if (error) {
    if (testo(error.message)?.includes("data_fine")) return { errore: "Il periodo può durare al massimo circa un anno." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: `Programma creato: ${(esito as { creati: number }).creati} allenamenti in calendario.` };
}

export async function creaAllenamento(squadraId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const data = testo(dati.get("data"));
  if (!data) return { errore: "Indica la data." };
  const o = orari(dati);
  if (o.errore) return { errore: o.errore };
  const campo = testo(dati.get("campo"));
  if (!campo) return { errore: "Scegli il campo." };
  const { data: creato, error } = await ctx.supabase
    .from("attivita")
    .insert({
      societa_id: ctx.societa.id,
      squadra_id: squadraId,
      tipo: "allenamento",
      data,
      ora: o.inizio,
      ora_fine: o.fine,
      campo_id: campo,
      ...(await porzioneEScelta(ctx, campo, dati)),
      note: testo(dati.get("note")),
    })
    .select("id")
    .single();
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/allenamenti/${creato.id}`);
}

// Modifica la settimana tipo di un programma da una data in poi. Il passato
// non cambia; gli allenamenti modificati a mano restano come sono.
export async function modificaProgramma(programmaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const s = await settimanaDalModulo(ctx, dati);
  if (s.errore) return { errore: s.errore };
  const al = testo(dati.get("al"));
  const dal = testo(dati.get("dal"));
  if (!al || !dal) return { errore: "Indica la fine del programma e da quando valgono le modifiche." };
  const { data: esito, error } = await ctx.supabase.rpc("salva_settimana_programma", {
    p_programma: programmaId,
    p_squadra: null,
    p_settimana: s.settimana,
    p_dal: dal,
    p_al: al,
  });
  if (error) {
    if (error.message.includes("prima del suo inizio")) return { errore: "La fine del programma non può essere prima del suo inizio." };
    if (error.message.includes("data_fine")) return { errore: "Il programma può durare al massimo circa un anno." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  const t = testoEsitoProgramma(esito as Parameters<typeof testoEsitoProgramma>[0]);
  return { messaggio: t ? `Settimana tipo salvata: ${t}.` : "Settimana tipo salvata." };
}

export async function interrompiProgramma(programmaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const dal = testo(dati.get("dal"));
  if (!dal) return { errore: "Indica da quando interrompere." };
  const { data: annullate, error } = await ctx.supabase.rpc("interrompi_programma_allenamenti", {
    p_programma: programmaId,
    p_dal: dal,
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: `Programma interrotto: ${annullate} allenamenti annullati.` };
}

// Modifica o sposta una singola seduta (data, orario, campo, porzione, note).
// Se fa parte di un programma resta nel programma, ma se è diversa da come
// il programma l'aveva prevista diventa "personalizzata": le modifiche
// successive del programma non la toccano.
export async function aggiornaAllenamento(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const data = testo(dati.get("data"));
  if (!data) return { errore: "Indica la data." };
  const o = orari(dati);
  if (o.errore) return { errore: o.errore };
  const campo = testo(dati.get("campo"));
  if (!campo) return { errore: "Scegli il campo." };
  const { porzione, ...sc } = await porzioneEScelta(ctx, campo, dati);
  const { data: att } = await ctx.supabase.from("attivita").select("data_programma, programma_id").eq("id", attivitaId).single();
  const previsto =
    att?.programma_id && att.data_programma ? await giornoDelProgramma(ctx, att.programma_id as string, att.data_programma as string) : null;
  const personalizzato = att?.programma_id
    ? !previsto ||
      data !== att.data_programma ||
      o.inizio !== previsto.ora ||
      o.fine !== previsto.fine ||
      campo !== previsto.campo ||
      JSON.stringify(porzione) !== JSON.stringify(previsto.porzione)
    : false;
  const { error } = await ctx.supabase
    .from("attivita")
    .update({
      data,
      ora: o.inizio,
      ora_fine: o.fine,
      campo_id: campo,
      porzione,
      ...sc,
      personalizzato,
      note: testo(dati.get("note")),
    })
    .eq("id", attivitaId)
    .eq("tipo", "allenamento");
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return {
    messaggio: personalizzato
      ? "Allenamento aggiornato. Resta nel programma, con le sue caratteristiche."
      : "Allenamento aggiornato.",
  };
}

// Riporta un allenamento modificato a come lo prevede il suo programma
export async function ripristinaDaProgramma(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: att, error } = await ctx.supabase.from("attivita").select("data_programma, programma_id").eq("id", attivitaId).single();
  if (error) return { errore: messaggioErrore(error) };
  if (!att.programma_id || !att.data_programma) return { errore: "Questo allenamento non fa parte di un programma." };
  const g = await giornoDelProgramma(ctx, att.programma_id as string, att.data_programma as string);
  if (!g) return { errore: "Questo giorno non è più nella settimana tipo del programma." };
  const { error: e2 } = await ctx.supabase
    .from("attivita")
    .update({
      data: att.data_programma,
      ora: g.ora,
      ora_fine: g.fine,
      campo_id: g.campo,
      porzione: g.porzione,
      configurazione_id: g.porzione ? g.configurazione : null,
      parte: g.porzione ? g.parte : null,
      personalizzato: false,
    })
    .eq("id", attivitaId);
  if (e2) return { errore: messaggioErrore(e2) };
  aggiorna();
  return { messaggio: "Allenamento riportato come da programma." };
}

// Annulla o ripristina una qualsiasi attività (allenamento o partita)
export async function annullaAttivita(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const annulla = dati.get("annulla") === "si";
  const { error } = await ctx.supabase
    .from("attivita")
    .update({ stato: annulla ? "annullata" : "programmata" })
    .eq("id", attivitaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: annulla ? "Annullato." : "Ripristinato." };
}

// Elimina una partita dal calendario: viene archiviata (non cancellata),
// sparisce da elenchi e calendari ma resta recuperabile.
export async function eliminaPartita(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  if (dati.get("conferma") !== "on") return { errore: "Spunta la conferma per eliminare la partita." };
  const { data: att, error } = await ctx.supabase
    .from("attivita")
    .update({ archiviato_il: new Date().toISOString() })
    .eq("id", attivitaId)
    .eq("tipo", "partita")
    .select("squadra_id")
    .single();
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/squadre/${att.squadra_id}/partite`);
}

// ---------------------------------------------------------------------
// Assenze preavvisate
// ---------------------------------------------------------------------
const MOTIVI_VALIDI = ["malattia", "infortunio", "scuola", "famiglia", "vacanza", "altro"];
const SEGNALAZIONI_VALIDE = ["famiglia", "giocatore", "staff", "altro"];

export async function segnaAssenza(personaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const inizio = testo(dati.get("data_inizio"));
  const fine = testo(dati.get("data_fine")) ?? inizio;
  const motivo = testo(dati.get("motivo")) ?? "altro";
  const segnalataDa = testo(dati.get("segnalata_da")) ?? "staff";
  if (!inizio || !fine) return { errore: "Indica il giorno dell'assenza." };
  if (fine < inizio) return { errore: "Il giorno di fine non può essere prima di quello di inizio." };
  if (!MOTIVI_VALIDI.includes(motivo) || !SEGNALAZIONI_VALIDE.includes(segnalataDa))
    return { errore: "Scegli motivo e chi l'ha segnalata." };

  const { error } = await ctx.supabase.from("assenza").insert({
    societa_id: ctx.societa.id,
    persona_id: personaId,
    data_inizio: inizio,
    data_fine: fine,
    motivo,
    segnalata_da: segnalataDa,
    note: testo(dati.get("note")),
    // preparatore assente: chi lo sostituisce (dallo staff o un nome)
    sostituto_id: /^[0-9a-f-]{36}$/.test(testo(dati.get("sostituto_id")) ?? "") ? testo(dati.get("sostituto_id")) : null,
    sostituto_nome: testo(dati.get("sostituto_id")) ? null : (testo(dati.get("sostituto_nome"))?.slice(0, 80) ?? null),
  });
  if (error) {
    if (error.code === "23514") return { errore: "Periodo non valido (al massimo un anno)." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: "Assenza segnata." };
}

// Toglie un'assenza (archiviata, resta nel registro modifiche)
export async function togliAssenza(assenzaId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase
    .from("assenza")
    .update({ archiviato_il: new Date().toISOString() })
    .eq("id", assenzaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Assenza tolta." };
}

// ---------------------------------------------------------------------
// Campionati, tornei e coppe della squadra
// ---------------------------------------------------------------------
export async function creaCompetizione(squadraId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Scrivi il nome." };
  const esito = await nuovaCompetizione(ctx, squadraId, nome, testo(dati.get("tipo")));
  if ("errore" in esito) return esito;
  aggiorna();
  return { messaggio: `"${nome}" aggiunto.` };
}

export async function modificaCompetizione(competizioneId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  const tipo = TIPI_COMPETIZIONE.find((t) => t === dati.get("tipo"));
  if (!nome || !tipo) return { errore: "Scrivi il nome e scegli il tipo." };
  const { error } = await ctx.supabase.from("competizione").update({ nome, tipo }).eq("id", competizioneId);
  if (error) {
    if (error.code === "23505") return { errore: "Esiste già una competizione con questo nome." };
    return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: "Salvato." };
}

// Sposta in un'altra competizione le partite di questa squadra
export async function spostaPartiteCompetizione(
  squadraId: string,
  competizioneId: string,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  const ctx = await richiediSocieta();
  const destinazione = testo(dati.get("destinazione"));
  if (!destinazione) return { errore: "Scegli dove spostare le partite." };
  const { data: att, error: e1 } = await ctx.supabase
    .from("attivita")
    .select("id")
    .eq("squadra_id", squadraId)
    .eq("tipo", "partita");
  if (e1) return { errore: messaggioErrore(e1) };
  const ids = (att ?? []).map((a) => a.id as string);
  if (destinazione !== "amichevole") {
    const errore = await iscriviSquadra(ctx, squadraId, destinazione);
    if (errore) return { errore };
  }
  const { data: spostate, error } = await ctx.supabase
    .from("partita")
    .update({ competizione_id: destinazione === "amichevole" ? null : destinazione })
    .eq("competizione_id", competizioneId)
    .in("attivita_id", ids)
    .select("attivita_id");
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: `Spostate ${spostate?.length ?? 0} partite.` };
}

// Toglie la competizione dalla squadra; se nessun'altra squadra la usa, la elimina (archivia)
export async function eliminaCompetizione(squadraId: string, competizioneId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { count: partite } = await ctx.supabase
    .from("partita")
    .select("attivita_id, attivita!inner (squadra_id, archiviato_il)", { count: "exact", head: true })
    .eq("competizione_id", competizioneId)
    .eq("attivita.squadra_id", squadraId)
    .is("attivita.archiviato_il", null);
  if (partite) return { errore: "Ci sono ancora partite: spostale prima in un'altra competizione." };

  const ora = new Date().toISOString();
  const { error: e1 } = await ctx.supabase
    .from("iscrizione_competizione")
    .update({ archiviato_il: ora })
    .eq("competizione_id", competizioneId)
    .eq("squadra_id", squadraId);
  if (e1) return { errore: messaggioErrore(e1) };

  const [{ count: altreIscrizioni }, { count: altrePartite }] = await Promise.all([
    ctx.supabase
      .from("iscrizione_competizione")
      .select("id", { count: "exact", head: true })
      .eq("competizione_id", competizioneId)
      .is("archiviato_il", null),
    ctx.supabase
      .from("partita")
      .select("attivita_id, attivita!inner (archiviato_il)", { count: "exact", head: true })
      .eq("competizione_id", competizioneId)
      .is("attivita.archiviato_il", null),
  ]);
  if (!altreIscrizioni && !altrePartite) {
    const { error } = await ctx.supabase.from("competizione").update({ archiviato_il: ora }).eq("id", competizioneId);
    if (error) return { errore: messaggioErrore(error) };
  }
  aggiorna();
  return { messaggio: "Eliminato." };
}

// ---------------------------------------------------------------------
// Tattiche della squadra e piano gara
// ---------------------------------------------------------------------
export async function creaTattica(squadraId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  const giocatori = intero(dati.get("giocatori_per_parte")) ?? 11;
  if (!nome) return { errore: "Dai un nome alla tattica." };
  const { count } = await ctx.supabase
    .from("tattica")
    .select("id", { count: "exact", head: true })
    .eq("squadra_id", squadraId)
    .eq("principale", true)
    .is("archiviato_il", null);
  const { data: t, error } = await ctx.supabase
    .from("tattica")
    .insert({
      societa_id: ctx.societa.id,
      squadra_id: squadraId,
      nome,
      giocatori_per_parte: Math.min(11, Math.max(3, giocatori)),
      principale: !count,
      profilo: profiloVuoto(),
    })
    .select("id")
    .single();
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/squadre/${squadraId}/tattiche/${t.id}`);
}

export async function salvaTattica(tatticaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Dai un nome alla tattica." };
  const giocatori = intero(dati.get("giocatori_per_parte"));
  const { error } = await ctx.supabase
    .from("tattica")
    .update({
      nome,
      ...(giocatori ? { giocatori_per_parte: Math.min(11, Math.max(3, giocatori)) } : {}),
      profilo: profiloDaModulo(dati, "noi", await caricaCatalogo(ctx)),
    })
    .eq("id", tatticaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Tattica salvata." };
}

export async function rendiPrincipale(squadraId: string, tatticaId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error: e1 } = await ctx.supabase
    .from("tattica")
    .update({ principale: false })
    .eq("squadra_id", squadraId)
    .eq("principale", true);
  if (e1) return { errore: messaggioErrore(e1) };
  const { error } = await ctx.supabase.from("tattica").update({ principale: true }).eq("id", tatticaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Ora è la tattica principale." };
}

export async function eliminaTattica(squadraId: string, tatticaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  if (dati.get("conferma") !== "on") return { errore: "Spunta la conferma per eliminare la tattica." };
  const { error } = await ctx.supabase
    .from("tattica")
    .update({ archiviato_il: new Date().toISOString(), principale: false })
    .eq("id", tatticaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/squadre/${squadraId}/tattiche`);
}

async function salvaPiano(attivitaId: string, campi: Record<string, unknown>): Promise<Esito> {
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase
    .from("piano_gara")
    .upsert({ attivita_id: attivitaId, societa_id: ctx.societa.id, ...campi }, { onConflict: "attivita_id" });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return undefined;
}

// Scheda dell'avversario: una per squadra e avversario, condivisa tra
// Tattiche > Avversari e i piani gara di tutte le partite contro di lui
export async function salvaSchedaAvversario(squadraId: string, nome: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const profilo = profiloDaModulo(dati, "avv", await caricaCatalogo(ctx));
  const { error } = await ctx.supabase
    .from("scheda_avversario")
    .upsert(
      { societa_id: ctx.societa.id, squadra_id: squadraId, nome: nome.trim().replace(/\s+/g, " "), profilo },
      { onConflict: "squadra_id,chiave" },
    );
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Scheda avversario salvata." };
}

// Sceglie la nostra tattica per la partita: se ne fa una copia modificabile
export async function applicaTattica(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const tatticaId = testo(dati.get("tattica_id"));
  if (!tatticaId) return { errore: "Scegli una tattica." };
  const { data: t, error } = await ctx.supabase.from("tattica").select("profilo").eq("id", tatticaId).single();
  if (error) return { errore: messaggioErrore(error) };
  return (await salvaPiano(attivitaId, { tattica_id: tatticaId, noi: t.profilo })) ?? { messaggio: "Tattica applicata." };
}

export async function salvaNoi(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  return (await salvaPiano(attivitaId, { noi: profiloDaModulo(dati, "noi", await caricaCatalogo(ctx)) })) ?? { messaggio: "Salvato per questa partita." };
}

export async function salvaNotePiano(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  return (await salvaPiano(attivitaId, { note: testo(dati.get("note")) })) ?? { messaggio: "Note salvate." };
}

// ---------------------------------------------------------------------
// Classificazione del gioco (domande e risposte della società)
// ---------------------------------------------------------------------
const FASI_GIOCO = ["condizioni", "costruzione", "sviluppo", "conclusione", "difesa", "transizione_difensiva", "transizione_offensiva"];

export async function aggiungiDomanda(fase: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Scrivi la domanda." };
  if (!FASI_GIOCO.includes(fase)) return { errore: "Fase non valida." };
  const { data: ultima } = await ctx.supabase
    .from("dimensione_gioco")
    .select("ordine")
    .eq("societa_id", ctx.societa.id)
    .eq("fase", fase)
    .order("ordine", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await ctx.supabase.from("dimensione_gioco").insert({
    societa_id: ctx.societa.id,
    fase,
    nome,
    multipla: dati.get("multipla") === "si",
    ordine: ((ultima?.ordine as number | undefined) ?? 0) + 10,
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Domanda aggiunta." };
}

export async function modificaDomanda(id: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "La domanda non può essere vuota." };
  const { error } = await ctx.supabase
    .from("dimensione_gioco")
    .update({ nome, aiuto: testo(dati.get("aiuto")), multipla: dati.get("multipla") === "si" })
    .eq("id", id);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Salvato." };
}

// Toglie (archivia) o rimette una domanda o una risposta
export async function archiviaVoceGioco(
  tabella: "dimensione_gioco" | "opzione_gioco",
  id: string,
  togli: boolean,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase
    .from(tabella)
    .update({ archiviato_il: togli ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return undefined;
}

export async function aggiungiRisposta(dimensioneId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const t = testo(dati.get("testo"));
  if (!t) return { errore: "Scrivi la risposta." };
  const { data: ultima } = await ctx.supabase
    .from("opzione_gioco")
    .select("ordine")
    .eq("dimensione_id", dimensioneId)
    .order("ordine", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await ctx.supabase.from("opzione_gioco").insert({
    societa_id: ctx.societa.id,
    dimensione_id: dimensioneId,
    testo: t,
    ordine: ((ultima?.ordine as number | undefined) ?? 0) + 10,
  });
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return undefined;
}

export async function modificaRisposta(id: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const t = testo(dati.get("testo"));
  if (!t) return { errore: "La risposta non può essere vuota." };
  const { error } = await ctx.supabase
    .from("opzione_gioco")
    .update({ testo: t })
    .eq("id", id);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return undefined;
}

// Sposta una domanda o una risposta di un posto più su (scambia l'ordine con la precedente)
export async function spostaSuVoceGioco(
  tabella: "dimensione_gioco" | "opzione_gioco",
  id: string,
  _: Esito,
  dati: FormData,
): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const gruppo = tabella === "dimensione_gioco" ? "fase" : "dimensione_id";
  const { data: voce } = await ctx.supabase.from(tabella).select(`ordine, ${gruppo}`).eq("id", id).single();
  if (!voce) return { errore: "Voce non trovata." };
  const v = voce as unknown as Record<string, unknown>;
  const { data: prima } = await ctx.supabase
    .from(tabella)
    .select("id, ordine")
    .eq("societa_id", ctx.societa.id)
    .eq(gruppo, v[gruppo] as string)
    .is("archiviato_il", null)
    .lt("ordine", v.ordine as number)
    .order("ordine", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!prima) return undefined;
  const a = await ctx.supabase.from(tabella).update({ ordine: prima.ordine }).eq("id", id);
  const b = await ctx.supabase.from(tabella).update({ ordine: v.ordine }).eq("id", prima.id);
  if (a.error || b.error) return { errore: messaggioErrore(a.error ?? b.error) };
  aggiorna();
  return undefined;
}

// ---------------------------------------------------------------------
// Seduta di allenamento: porzione di campo, fasi, categorie dei lavori
// ---------------------------------------------------------------------
async function misureAllenamento(ctx: Awaited<ReturnType<typeof richiediSocieta>>, attivitaId: string) {
  const { data } = await ctx.supabase
    .from("attivita")
    .select("campo (lunghezza_m, larghezza_m, formato_massimo, fondo, linee, aspetto, colore, confini)")
    .eq("id", attivitaId)
    .single();
  return misureCampo(uno(data?.campo as unknown) as { lunghezza_m: number; larghezza_m: number; formato_massimo: number } | null);
}

// Il tipo della fase è anche il suo nome
async function datiFase(ctx: Awaited<ReturnType<typeof richiediSocieta>>, dati: FormData) {
  const durata = intero(dati.get("durata_min"));
  const categoria_id = testo(dati.get("categoria_id"));
  const { data: tipo } = categoria_id
    ? await ctx.supabase.from("categoria_lavoro").select("nome").eq("id", categoria_id).eq("ambito", "fase").maybeSingle()
    : { data: null };
  return {
    titolo: (tipo?.nome as string | undefined) ?? null,
    categoria_id,
    durata_min: durata && durata >= 1 && durata <= 240 ? durata : 15,
  };
}

export async function aggiungiFase(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const f = await datiFase(ctx, dati);
  if (!f.titolo) return { errore: "Scegli il tipo di fase (attivazione, fase centrale…)." };
  const { data: ultima } = await ctx.supabase
    .from("fase_allenamento")
    .select("ordine")
    .eq("attivita_id", attivitaId)
    .is("archiviato_il", null)
    .order("ordine", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: nuova, error } = await ctx.supabase
    .from("fase_allenamento")
    .insert({ ...f, societa_id: ctx.societa.id, attivita_id: attivitaId, ordine: ((ultima?.ordine as number) ?? -1) + 1 })
    .select("id")
    .single();
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/allenamenti/${attivitaId}/fasi/${nuova.id}`);
}

export async function salvaFase(faseId: string, attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const f = await datiFase(ctx, dati);
  if (!f.titolo) return { errore: "Scegli il tipo di fase." };
  const m = await misureAllenamento(ctx, attivitaId);
  let esercizi: Esercizio[] = [];
  try {
    esercizi = leggiEsercizi(JSON.parse(String(dati.get("esercizi") ?? "[]")), m);
  } catch {
    return { errore: "Dati della fase non validi: ricarica la pagina e riprova." };
  }
  const organizzazione = ORGANIZZAZIONE_ATTUALE;
  // Del campo si salvano solo le misure (fondo e confini stanno sul campo)
  const misure = (c: Misure) => ({ lunghezza: c.lunghezza, larghezza: c.larghezza });
  esercizi = esercizi.map((e) => ({ ...e, campo: misure(e.campo), stazioni: e.stazioni.map((st) => ({ ...st, campo: misure(st.campo) })) }));
  const { error } = await ctx.supabase
    .from("fase_allenamento")
    .update({ ...f, note: testo(dati.get("note")), organizzazione, esercizi })
    .eq("id", faseId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Fase salvata." };
}

export async function togliFase(faseId: string, attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase.from("fase_allenamento").update({ archiviato_il: new Date().toISOString() }).eq("id", faseId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  redirect(`/allenamenti/${attivitaId}`);
}

// Duplica una fase (in fondo alla seduta)
export async function duplicaFase(faseId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: f, error } = await ctx.supabase
    .from("fase_allenamento")
    .select("attivita_id, titolo, categoria_id, durata_min, organizzazione, esercizi, note")
    .eq("id", faseId)
    .single();
  if (error) return { errore: messaggioErrore(error) };
  const { data: ultima } = await ctx.supabase
    .from("fase_allenamento")
    .select("ordine")
    .eq("attivita_id", f.attivita_id)
    .is("archiviato_il", null)
    .order("ordine", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error: e2 } = await ctx.supabase
    .from("fase_allenamento")
    .insert({ ...f, societa_id: ctx.societa.id, titolo: `${f.titolo} (copia)`.slice(0, 120), ordine: ((ultima?.ordine as number) ?? 0) + 1 });
  if (e2) return { errore: messaggioErrore(e2) };
  aggiorna();
  return { messaggio: "Fase duplicata in fondo alla seduta." };
}

export async function spostaSuFase(faseId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: f } = await ctx.supabase.from("fase_allenamento").select("ordine, attivita_id").eq("id", faseId).single();
  if (!f) return { errore: "Fase non trovata." };
  const { data: prima } = await ctx.supabase
    .from("fase_allenamento")
    .select("id, ordine")
    .eq("attivita_id", f.attivita_id)
    .is("archiviato_il", null)
    .lt("ordine", f.ordine)
    .order("ordine", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!prima) return undefined;
  const a = await ctx.supabase.from("fase_allenamento").update({ ordine: prima.ordine }).eq("id", faseId);
  const b = await ctx.supabase.from("fase_allenamento").update({ ordine: f.ordine }).eq("id", prima.id);
  if (a.error || b.error) return { errore: messaggioErrore(a.error ?? b.error) };
  aggiorna();
  return undefined;
}

const colore = (v: FormDataEntryValue | null) => {
  const c = testo(v);
  return c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#64748b";
};

const icona = (v: FormDataEntryValue | null) => {
  const c = testo(v);
  return c && /^[a-z0-9-]{1,40}$/.test(c) ? c : null;
};

// Ogni icona una volta sola tra le voci attive (e i gruppi di aspetti)
async function iconaGiaUsata(ctx: Awaited<ReturnType<typeof richiediSocieta>>, ic: string | null, tranne?: string) {
  if (!ic) return null;
  const gruppo = GRUPPI_ASPETTO.find((g) => g.icona === ic);
  if (gruppo) return `gli aspetti ${gruppo.nome.toLowerCase()}`;
  let q = ctx.supabase.from("categoria_lavoro").select("nome").eq("societa_id", ctx.societa.id).eq("icona", ic).is("archiviato_il", null);
  if (tranne) q = q.neq("id", tranne);
  const { data } = await q.limit(1).maybeSingle();
  return (data?.nome as string | undefined) ?? null;
}

export async function aggiungiCategoria(_: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Scrivi il nome." };
  const ambito = ["fase", "esercizio", "aspetto"].includes(String(dati.get("ambito"))) ? String(dati.get("ambito")) : "esercizio";
  const gruppo = ambito === "aspetto" && ["tecnico", "tattico", "fisico"].includes(String(dati.get("gruppo"))) ? String(dati.get("gruppo")) : null;
  if (ambito === "aspetto" && !gruppo) return { errore: "Scegli se l'aspetto è tecnico, tattico o fisico." };
  const usata = await iconaGiaUsata(ctx, icona(dati.get("icona")));
  if (usata) return { errore: `Questa icona è già usata da «${usata}»: scegline un'altra.` };
  let q = ctx.supabase.from("categoria_lavoro").select("ordine").eq("societa_id", ctx.societa.id).eq("ambito", ambito);
  if (gruppo) q = q.eq("gruppo", gruppo);
  const { data: ultima } = await q.order("ordine", { ascending: false }).limit(1).maybeSingle();
  const { error } = await ctx.supabase
    .from("categoria_lavoro")
    .insert({ societa_id: ctx.societa.id, ambito, gruppo, nome, colore: colore(dati.get("colore")), icona: icona(dati.get("icona")), ordine: ((ultima?.ordine as number) ?? -1) + 1 });
  if (error) return { errore: error.code === "23505" ? "C'è già una voce con questo nome." : messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Aggiunto." };
}

export async function modificaCategoria(id: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const nome = testo(dati.get("nome"));
  if (!nome) return { errore: "Il nome non può essere vuoto." };
  const usata = await iconaGiaUsata(ctx, icona(dati.get("icona")), id);
  if (usata) return { errore: `Questa icona è già usata da «${usata}»: scegline un'altra.` };
  const { error } = await ctx.supabase.from("categoria_lavoro").update({ nome, colore: colore(dati.get("colore")), icona: icona(dati.get("icona")) }).eq("id", id);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return undefined;
}

export async function archiviaCategoria(id: string, togli: boolean, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { error } = await ctx.supabase
    .from("categoria_lavoro")
    .update({ archiviato_il: togli ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return undefined;
}

export async function spostaSuCategoria(id: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: c } = await ctx.supabase.from("categoria_lavoro").select("ordine, ambito, gruppo").eq("id", id).single();
  if (!c) return { errore: "Voce non trovata." };
  let q = ctx.supabase
    .from("categoria_lavoro")
    .select("id, ordine")
    .eq("societa_id", ctx.societa.id)
    .eq("ambito", c.ambito)
    .is("archiviato_il", null)
    .lt("ordine", c.ordine);
  if (c.gruppo) q = q.eq("gruppo", c.gruppo);
  const { data: prima } = await q.order("ordine", { ascending: false }).limit(1).maybeSingle();
  if (!prima) return undefined;
  const a = await ctx.supabase.from("categoria_lavoro").update({ ordine: prima.ordine }).eq("id", id);
  const b = await ctx.supabase.from("categoria_lavoro").update({ ordine: c.ordine }).eq("id", prima.id);
  if (a.error || b.error) return { errore: messaggioErrore(a.error ?? b.error) };
  aggiorna();
  return undefined;
}

// ---------------------------------------------------------------------
// Preparatori dell'allenamento
// ---------------------------------------------------------------------
export async function salvaPreparatori(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  const ctx = await richiediSocieta();
  const { data: att } = await ctx.supabase.from("attivita").select("campo_id").eq("id", attivitaId).single();
  let p;
  try {
    p = leggiPreparatori(JSON.parse(String(dati.get("preparatori") ?? "{}")), await misureDelCampo(ctx, att?.campo_id ?? null));
  } catch {
    return { errore: "Dati non validi: ricarica la pagina e riprova." };
  }
  const { error } = await ctx.supabase
    .from("attivita")
    .update({ preparatore: { atletico: p.atletico, portieri: p.portieri, manuale: true } })
    .eq("id", attivitaId);
  if (error) return { errore: messaggioErrore(error) };
  aggiorna();
  return { messaggio: "Preparatori salvati." };
}

// Torna ai preparatori della settimana tipo per questo allenamento
export async function preparatoriComeDaProgramma(attivitaId: string, _: Esito, dati: FormData): Promise<Esito> {
  void dati;
  const ctx = await richiediSocieta();
  const { data: att, error } = await ctx.supabase.from("attivita").select("data, data_programma, programma_id").eq("id", attivitaId).single();
  if (error) return { errore: messaggioErrore(error) };
  if (!att.programma_id) return { errore: "Questo allenamento non fa parte di un programma." };
  const g = await giornoDelProgramma(ctx, att.programma_id as string, (att.data_programma ?? att.data) as string);
  const { error: e2 } = await ctx.supabase
    .from("attivita")
    .update({ preparatore: g ? { atletico: g.preparatori.atletico, portieri: g.preparatori.portieri } : null })
    .eq("id", attivitaId);
  if (e2) return { errore: messaggioErrore(e2) };
  aggiorna();
  return { messaggio: "Preparatori come da settimana tipo." };
}
