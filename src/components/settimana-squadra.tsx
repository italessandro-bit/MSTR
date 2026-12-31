import Link from "next/link";
import { CasaTrasferta, titoloPartita } from "@/components/partita-ui";

export type AttivitaSettimana = {
  id: string;
  tipo: "partita" | "allenamento" | "evento";
  data: string; // AAAA-MM-GG
  ora: string | null;
  ora_fine?: string | null;
  stato: string;
  luogo: string | null;
  avversario?: string | null;
  in_casa?: boolean | null;
  competizione?: string | null;
  // Disponibili: rosa e staff del giorno meno le assenze preavvisate
  disponibili?: { ragazzi: number; totRagazzi: number; mister: number; totMister: number } | null;
};

const giorno = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });
const numero = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });

// I 7 giorni a partire da oggi, in formato AAAA-MM-GG.
export function prossimiSetteGiorni(oggi: string): string[] {
  const base = Date.parse(`${oggi}T00:00:00Z`);
  return Array.from({ length: 7 }, (_, i) => new Date(base + i * 86400000).toISOString().slice(0, 10));
}

// Elenco giorno per giorno delle attività della squadra (prossimi 7 giorni,
// oppure i giorni di un mese nel calendario).
export function SettimanaSquadra({
  giorni,
  attivita,
  societa,
  oggi,
  titolo = "Prossimi 7 giorni",
}: {
  societa: string;
  giorni: string[];
  attivita: AttivitaSettimana[];
  oggi: string;
  titolo?: string;
}) {
  const totale = attivita.length;
  const domani = new Date(Date.parse(`${oggi}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-end justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{titolo}</h2>
        <span className="text-xs text-slate-500">
          {totale === 0 ? "Nessuna attività" : `${totale} ${totale === 1 ? "attività" : "attività"}`}
        </span>
      </div>
      <ol className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {giorni.map((g, i) => {
          const delGiorno = attivita
            .filter((a) => a.data === g)
            .sort((a, b) => (a.ora ?? "99").localeCompare(b.ora ?? "99"));
          const d = new Date(`${g}T00:00:00Z`);
          const etichetta = g === oggi ? "Oggi" : g === domani ? "Domani" : giorno.format(d);
          return (
            <li key={g} id={`g-${g}`} className={`flex scroll-mt-4 gap-3 px-3 py-2.5 ${i > 0 ? "border-t border-slate-100" : ""} ${g < oggi ? "opacity-60" : ""}`}>
              <div className={`w-14 shrink-0 ${g === oggi ? "text-emerald-700" : "text-slate-700"}`}>
                <p className="text-sm font-bold capitalize leading-tight">{etichetta}</p>
                <p className="text-xs text-slate-500">{numero.format(d)}</p>
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                {delGiorno.length === 0 ? (
                  <p className="py-1 text-sm text-slate-400">—</p>
                ) : (
                  delGiorno.map((a) => <Voce key={a.id} a={a} societa={societa} />)
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Voce({ a, societa }: { a: AttivitaSettimana; societa: string }) {
  const partita = a.tipo === "partita";
  const href = partita ? `/partite/${a.id}` : `/allenamenti/${a.id}`;
  const annullata = a.stato === "annullata";
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 active:scale-[0.99] ${
        partita ? "border-slate-800 bg-slate-900 text-white" : "border-sky-200 bg-sky-50 text-sky-950"
      } ${annullata ? "opacity-50" : ""}`}
    >
      {partita ? (
        <CasaTrasferta inCasa={a.in_casa !== false} scuro />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 3h4l4.5 15h-13Z" strokeLinejoin="round" />
            <path d="M3 21h18" strokeLinecap="round" />
          </svg>
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {partita ? titoloPartita(societa, a.avversario ?? "Avversario", a.in_casa !== false) : "Allenamento"}
        </span>
        <span className={`block truncate text-xs ${partita ? "text-slate-300" : "text-sky-800"}`}>
          {[
            a.ora_fine ? `${a.ora?.slice(0, 5)}–${a.ora_fine.slice(0, 5)}` : a.ora?.slice(0, 5),
            partita ? (a.competizione ?? "Amichevole") : null,
            a.luogo,
            annullata ? "annullato" : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      {a.disponibili && !annullata ? (
        <span className="flex shrink-0 gap-2.5 text-center" title="Disponibili (assenze preavvisate escluse)">
          <Conteggio n={a.disponibili.ragazzi} tot={a.disponibili.totRagazzi} testo="ragazzi" scuro={partita} />
          <Conteggio n={a.disponibili.mister} tot={a.disponibili.totMister} testo="mister" scuro={partita} />
        </span>
      ) : null}
    </Link>
  );
}

function Conteggio({ n, tot, testo, scuro }: { n: number; tot: number; testo: string; scuro: boolean }) {
  const mancano = n < tot;
  return (
    <span className="block leading-tight">
      <span className="block text-base font-black tabular-nums">
        {n}
        <span className={`text-[11px] font-semibold ${scuro ? "text-slate-400" : "text-sky-700/70"}`}>/{tot}</span>
      </span>
      <span
        className={`block text-[10px] font-semibold ${
          mancano ? (scuro ? "text-amber-300" : "text-amber-700") : scuro ? "text-slate-300" : "text-sky-800"
        }`}
      >
        {testo}
      </span>
    </span>
  );
}
