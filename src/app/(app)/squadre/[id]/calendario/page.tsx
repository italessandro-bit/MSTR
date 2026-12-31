import Link from "next/link";
import { notFound } from "next/navigation";
import { SettimanaSquadra } from "@/components/settimana-squadra";
import { Intestazione, Vuoto } from "@/components/ui";
import { lunediDi, spostaGiorni } from "@/lib/assenze";
import { caricaAttivitaSquadra } from "@/lib/attivita-squadra";
import { richiediSocieta } from "@/lib/contesto";
import { oggiIso } from "@/lib/formato";

const nomeMese = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });
const INTESTAZIONE = ["L", "M", "M", "G", "V", "S", "D"];

function meseVicino(mese: string, delta: number): string {
  const [a, m] = mese.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

// Calendario mensile della squadra: allenamenti e partite.
export default async function Calendario({ params, searchParams }: PageProps<"/squadre/[id]/calendario">) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await richiediSocieta();
  const oggi = oggiIso();
  const mese = typeof sp.mese === "string" && /^\d{4}-\d{2}$/.test(sp.mese) ? sp.mese : oggi.slice(0, 7);
  const primo = `${mese}-01`;
  const ultimo = spostaGiorni(`${meseVicino(mese, 1)}-01`, -1);

  const [{ data: squadra }, attivita] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    caricaAttivitaSquadra(ctx.supabase, id, primo, ultimo),
  ]);
  if (!squadra) notFound();

  // Settimane complete, da lunedì a domenica
  const celle: string[] = [];
  for (let g = lunediDi(primo); g <= ultimo || celle.length % 7 !== 0; g = spostaGiorni(g, 1)) celle.push(g);
  const valide = attivita.filter((a) => a.stato !== "annullata");
  const giorniConAttivita = [...new Set(attivita.map((a) => a.data))];
  const allenamenti = valide.filter((a) => a.tipo === "allenamento").length;
  const partite = valide.filter((a) => a.tipo === "partita").length;
  const link = (m: string) => `/squadre/${id}/calendario${m === oggi.slice(0, 7) ? "" : `?mese=${m}`}`;

  return (
    <>
      <Intestazione titolo="Calendario" sottotitolo={squadra.nome} indietro={{ href: `/squadre/${id}`, testo: squadra.nome }} />

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link replace href={link(meseVicino(mese, -1))} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold">
          ‹
        </Link>
        <div className="text-center">
          <p className="text-base font-bold capitalize">{nomeMese.format(new Date(`${primo}T00:00:00Z`))}</p>
          {mese !== oggi.slice(0, 7) ? (
            <Link replace href={link(oggi.slice(0, 7))} className="text-xs font-semibold text-emerald-700">
              Torna a oggi
            </Link>
          ) : (
            <p className="text-xs text-slate-500">
              {allenamenti} allenamenti · {partite} partite
            </p>
          )}
        </div>
        <Link replace href={link(meseVicino(mese, 1))} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold">
          ›
        </Link>
      </div>

      {/* Griglia del mese */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-7 text-center text-[11px] font-bold text-slate-400">
          {INTESTAZIONE.map((g, i) => (
            <span key={i} className="py-1">
              {g}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {celle.map((g) => {
            const delMese = g.slice(0, 7) === mese;
            const atts = valide.filter((a) => a.data === g);
            const partita = atts.find((a) => a.tipo === "partita");
            const allenamento = atts.some((a) => a.tipo === "allenamento");
            const contenuto = (
              <>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                    g === oggi ? "bg-emerald-700 text-white" : partita ? "bg-slate-900 text-white" : ""
                  }`}
                >
                  {Number(g.slice(8))}
                </span>
                <span className="flex h-2 items-center gap-0.5">
                  {allenamento ? <span className="h-1.5 w-1.5 rounded-full bg-sky-600" /> : null}
                  {partita ? <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> : null}
                </span>
              </>
            );
            const classi = `flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl ${
              delMese ? (atts.length ? "bg-slate-50 text-slate-900" : "text-slate-700") : "text-slate-300"
            }`;
            return delMese && atts.length ? (
              <a key={g} href={`#g-${g}`} className={`${classi} active:scale-95`}>
                {contenuto}
              </a>
            ) : (
              <span key={g} className={classi}>
                {contenuto}
              </span>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center gap-4 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-600" /> Allenamento
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Partita
          </span>
        </div>
      </div>

      {giorniConAttivita.length === 0 ? (
        <Vuoto>Nessuna attività in questo mese.</Vuoto>
      ) : (
        <SettimanaSquadra
          societa={ctx.societa.nome}
          giorni={giorniConAttivita}
          oggi={oggi}
          attivita={attivita}
          titolo="Attività del mese"
        />
      )}
    </>
  );
}
