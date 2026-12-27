import { cache } from "react";
import { redirect } from "next/navigation";
import { creaClient } from "@/lib/supabase/server";

export type Contesto = {
  supabase: Awaited<ReturnType<typeof creaClient>>;
  utenteId: string;
  email: string | null;
  societa: { id: string; nome: string } | null;
  stagione: {
    id: string;
    nome: string;
    data_inizio: string;
    data_fine: string;
  } | null;
  puoGestire: boolean;
  erroreDb: string | null;
};

function erroreLettura(cosa: string, e: { code?: string; message?: string }) {
  return new Error(
    `Impossibile leggere ${cosa} (codice ${e.code ?? "?"}): ${e.message ?? ""}`,
  );
}

// Chi è l'utente, a quale società appartiene e qual è la stagione attiva.
export const caricaContesto = cache(async (): Promise<Contesto> => {
  const supabase = await creaClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/login");

  try {
    // Una sola richiesta al database per ruoli, società e stagione attiva.
    // Il collegamento alla società è indicato per nome, perché ruolo_assegnato
    // ha due collegamenti che passano da societa_id.
    const { data: ruoli, error: erroreRuoli } = await supabase
      .from("ruolo_assegnato")
      .select(
        "ruolo, squadra_id, societa:societa!ruolo_assegnato_societa_id_fkey (id, nome, stagione (id, nome, data_inizio, data_fine, stato))",
      )
      .eq("utente_id", claims.sub)
      .is("archiviato_il", null);
    if (erroreRuoli) throw erroreLettura("i dati dell'utente", erroreRuoli);

    type SocietaLetta = {
      id: string;
      nome: string;
      stagione: {
        id: string;
        nome: string;
        data_inizio: string;
        data_fine: string;
        stato: string;
      }[];
    };
    const letta =
      (ruoli?.[0]?.societa as unknown as SocietaLetta | null) ?? null;
    const societa: Contesto["societa"] = letta
      ? { id: letta.id, nome: letta.nome }
      : null;
    const attiva = letta?.stagione.find((st) => st.stato === "attiva");
    const stagione: Contesto["stagione"] = attiva
      ? {
          id: attiva.id,
          nome: attiva.nome,
          data_inizio: attiva.data_inizio,
          data_fine: attiva.data_fine,
        }
      : null;

    const puoGestire = (ruoli ?? []).some(
      (r) =>
        r.squadra_id === null &&
        ["amministratore", "responsabile_tecnico", "segreteria"].includes(
          r.ruolo as string,
        ),
    );

    return {
      supabase,
      utenteId: claims.sub,
      email: (claims.email as string | undefined) ?? null,
      societa,
      stagione,
      puoGestire,
      erroreDb: null,
    };
  } catch (e) {
    return {
      supabase,
      utenteId: claims.sub,
      email: (claims.email as string | undefined) ?? null,
      societa: null,
      stagione: null,
      puoGestire: false,
      erroreDb: e instanceof Error ? e.message : String(e),
    };
  }
});

// Per le pagine che richiedono una società già configurata.
export async function richiediSocieta() {
  const ctx = await caricaContesto();
  if (!ctx.societa || !ctx.stagione) redirect("/");
  return ctx as Contesto & {
    societa: NonNullable<Contesto["societa"]>;
    stagione: NonNullable<Contesto["stagione"]>;
  };
}
