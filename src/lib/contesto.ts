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
};

// Chi è l'utente, a quale società appartiene e qual è la stagione attiva.
export const caricaContesto = cache(async (): Promise<Contesto> => {
  const supabase = await creaClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/login");

  const { data: ruoli } = await supabase
    .from("ruolo_assegnato")
    .select("ruolo, squadra_id, societa:societa_id (id, nome)")
    .eq("utente_id", claims.sub)
    .is("archiviato_il", null);

  const primo = ruoli?.[0];
  const societa = (primo?.societa as unknown as { id: string; nome: string } | null) ?? null;

  let stagione: Contesto["stagione"] = null;
  if (societa) {
    const { data: s } = await supabase
      .from("stagione")
      .select("id, nome, data_inizio, data_fine")
      .eq("societa_id", societa.id)
      .eq("stato", "attiva")
      .maybeSingle();
    stagione = s;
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
  };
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
