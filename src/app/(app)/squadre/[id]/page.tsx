import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Intestazione } from "@/components/ui";
import { SettimanaSquadra, prossimiSetteGiorni } from "@/components/settimana-squadra";
import { caricaAttivitaSquadra } from "@/lib/attivita-squadra";
import { richiediSocieta } from "@/lib/contesto";
import { oggiIso } from "@/lib/formato";

// Home della squadra: menu delle aree e i prossimi 7 giorni.
export default async function PaginaSquadra({ params, searchParams }: PageProps<"/squadre/[id]">) {
  const { id } = await params;
  // I vecchi collegamenti alla rosa (?vista=...) portano alla nuova pagina
  const { vista } = await searchParams;
  if (typeof vista === "string") redirect(`/squadre/${id}/rosa?vista=${encodeURIComponent(vista)}`);

  const ctx = await richiediSocieta();
  const oggi = oggiIso();
  const giorni = prossimiSetteGiorni(oggi);

  const [{ data: squadra }, { data: config }, { data: membri }, attivita] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("squadra_stagione")
      .select("livello, fascia_eta, categoria (nome)")
      .eq("squadra_id", id)
      .eq("stagione_id", ctx.stagione.id)
      .maybeSingle(),
    ctx.supabase
      .from("appartenenza")
      .select("tipo, persona_id")
      .eq("squadra_id", id)
      .is("archiviato_il", null)
      .lte("data_inizio", oggi)
      .or(`data_fine.is.null,data_fine.gte.${oggi}`),
    caricaAttivitaSquadra(ctx.supabase, id, giorni[0], giorni[6]),
  ]);
  if (!squadra) notFound();

  const conta = (tipo: string) => new Set((membri ?? []).filter((m) => m.tipo === tipo).map((m) => m.persona_id)).size;
  const ragazzi = conta("giocatore");
  const mister = conta("staff");
  const categoria = (config?.categoria as unknown as { nome: string } | null)?.nome;
  const sottotitolo = [categoria, config?.livello, config?.fascia_eta, `Stagione ${ctx.stagione.nome}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Intestazione titolo={squadra.nome} sottotitolo={sottotitolo} indietro={{ href: "/", testo: "Squadre" }} />

      <nav aria-label="Aree della squadra" className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Area href={`/squadre/${id}/presenze`} titolo="Presenze" dettaglio="Assenze e avvisi" tono="bg-emerald-100 text-emerald-700">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M3 9h18M8 2v4M16 2v4M8 14l2 2 4-4" />
        </Area>
        <Area href={`/squadre/${id}/calendario`} titolo="Calendario" dettaglio="Mese per mese" tono="bg-sky-100 text-sky-700">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M3 9h18M8 2v4M16 2v4" />
          <path d="M7.5 13h.01M12 13h.01M16.5 13h.01M7.5 17h.01M12 17h.01" strokeWidth="2.6" />
        </Area>
        <Area
          href={`/squadre/${id}/rosa`}
          titolo="Rosa"
          dettaglio={`${ragazzi} ragazzi · ${mister} mister`}
          tono="bg-amber-100 text-amber-700"
        >
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M16 14.2c2.8-.4 5 1.8 5 4.8" />
        </Area>
        <Area href={`/squadre/${id}/tattiche`} titolo="Tattiche" dettaglio="Come giochiamo" tono="bg-violet-100 text-violet-700">
          <circle cx="6" cy="6" r="2" />
          <path d="M16 4l4 4M20 4l-4 4" />
          <circle cx="18" cy="18" r="2" />
          <path d="M6 8v3a4 4 0 0 0 4 4h4" />
          <path d="M12 12l2 3-3 1" />
        </Area>
      </nav>

      <SettimanaSquadra societa={ctx.societa.nome} giorni={giorni} oggi={oggi} attivita={attivita} />
    </>
  );
}

function Area({
  href,
  titolo,
  dettaglio,
  tono,
  children,
}: {
  href: string;
  titolo: string;
  dettaglio: string;
  tono: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-2 py-3 text-center shadow-sm active:scale-[0.98]"
    >
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tono}`}>
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {children}
        </svg>
      </span>
      <span className="text-sm font-bold leading-tight">{titolo}</span>
      <span className="text-[11px] leading-tight text-slate-500">{dettaglio}</span>
    </Link>
  );
}
