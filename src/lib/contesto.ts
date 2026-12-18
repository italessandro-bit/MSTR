import { cache } from "react";
import { redirect } from "next/navigation";
import { creaClient } from "@/lib/supabase/server";

export type Contesto = {
  supabase: Awaited<ReturnType<typeof creaClient>>;
  utenteId: string;
  email: string | null;
  societa: { id: string; nome: string } | null;
  stagione: { id: string; nome: string; data_inizio: string; data_fine: string } | null;
  puoGestire: boolean;
  erroreDb: string | null;
};

function erroreLettura(cosa: string, e: { code?: string; message?: string }) {
  return new Error(`Impossibile leggere ${cosa} (codice ${e.code ?? "?"}): ${e.message ?? ""}`);
}

// Chi è l'utente, a quale società appartiene e qual è la stagione attiva.
export const caricaContesto = cache(async (): Promise<Contesto> => {
  const supabase = await creaClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/login");

  // Le letture sono separate (niente tabelle collegate nella stessa richiesta):
  // ruolo_assegnato ha due collegamenti che passano da societa_id e la
  // richiesta combinata risulterebbe ambigua.
  try {
  const { data: ruoli, error: erroreRuoli } = await supabase
    .from("ruolo_assegnato")
    .select("ruolo, squadra_id, societa_id")
    .eq("utente_id", claims.sub)
    .is("archiviato_il", null);
  if (erroreRuoli) throw erroreLettura("i ruoli dell'utente", erroreRuoli);

  let societa: Contesto["societa"] = null;
  let stagione: Contesto["stagione"] = null;
  const societaId = ruoli?.[0]?.societa_id as string | undefined;
  if (societaId) {
    const { data: s, error: erroreSocieta } = await supabase
      .from("societa")
      .select("id, nome")
      .eq("id", societaId)
      .maybeSingle();
    if (erroreSocieta) throw erroreLettura("la società", erroreSocieta);
    societa = s;

    const { data: st, error: erroreStagione } = await supabase
      .from("stagione")
      .select("id, nome, data_inizio, data_fine")
      .eq("societa_id", societaId)
      .eq("stato", "attiva")
      .maybeSingle();
    if (erroreStagione) throw erroreLettura("la stagione", erroreStagione);
    stagione = st;
  }

  const puoGestire = (ruoli ?? []).some(
    (r) =>
      r.squadra_id === null &&
      ["amministratore", "responsabile_tecnico", "segreteria"].includes(r.ruolo as string),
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
