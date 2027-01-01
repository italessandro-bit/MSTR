import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoEPorzione, Orario, SceltaGiorni } from "@/components/campi-allenamento";
import { leggiRettangolo, minutiTra, misuraTesto, misureCampo } from "@/lib/seduta";
import { EditorImpostazionePreparatore } from "@/components/editor-preparatore";
import { MappaOccupazioni } from "@/components/campo-metri";
import { leggiImpostazione, riassuntoImpostazione } from "@/lib/preparatore";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Etichetta, Intestazione, Vuoto } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { oggiIso } from "@/lib/formato";
import { caricaCampi, nomeCampo } from "@/lib/luoghi";
import { creaAllenamento, creaProgramma, interrompiProgramma, modificaProgramma } from "../../../azioni";

const GIORNI = ["", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
const giornoSettimana = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

type Seduta = {
  id: string;
  data: string;
  ora: string | null;
  ora_fine: string | null;
  stato: string;
  programma_id: string | null;
  personalizzato: boolean;
  campo: { nome: string; luogo: { nome: string } | null } | null;
};

type Programma = {
  id: string;
  campo_id: string | null;
  porzione: unknown;
  preparatore: unknown;
  giorni: number[];
  ora_inizio: string;
  ora_fine: string;
  data_inizio: string;
  data_fine: string;
  campo: { nome: string; lunghezza_m: number | null; larghezza_m: number | null; formato_massimo: number | null; luogo: { nome: string } | null } | null;
};

export default async function Allenamenti({ params }: PageProps<"/squadre/[id]/allenamenti">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const oggi = oggiIso();
  const traQuattroSettimane = new Date(Date.parse(`${oggi}T00:00:00Z`) + 27 * 86400000).toISOString().slice(0, 10);

  const [{ data: squadra }, campi, { data: sedute }, { data: programmi }] = await Promise.all([
    ctx.supabase.from("squadra").select("nome").eq("id", id).maybeSingle(),
    caricaCampi(ctx.supabase),
    ctx.supabase
      .from("attivita")
      .select("id, data, ora, ora_fine, stato, programma_id, personalizzato, campo (nome, luogo (nome))")
      .eq("squadra_id", id)
      .eq("tipo", "allenamento")
      .is("archiviato_il", null)
      .gte("data", oggi)
      .lte("data", traQuattroSettimane)
      .order("data")
      .order("ora"),
    ctx.supabase
      .from("programma_allenamento")
      .select("id, campo_id, porzione, preparatore, giorni, ora_inizio, ora_fine, data_inizio, data_fine, campo (nome, lunghezza_m, larghezza_m, formato_massimo, luogo (nome))")
      .eq("squadra_id", id)
      .is("archiviato_il", null)
      .gte("data_fine", oggi)
      .order("data_inizio"),
  ]);
  if (!squadra) notFound();
  const elenco = (sedute ?? []) as unknown as Seduta[];
  const attivi = (programmi ?? []) as unknown as Programma[];
  const senzaCampi = campi.length === 0;

  return (
    <>
      <Intestazione titolo="Allenamenti" sottotitolo={`${squadra.nome} · Stagione ${ctx.stagione.nome}`} />

      {senzaCampi ? (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Per programmare gli allenamenti servono luoghi e campi.{" "}
          <Link href="/societa/luoghi" className="font-semibold underline">
            Vai a Società → Luoghi e campi
          </Link>
        </div>
      ) : (
        <div className="mb-5 grid gap-2">
          <details className="rounded-2xl border border-slate-200 bg-white">
            <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-sky-800">
              + Programma ricorrente
              <span className="block text-xs font-normal text-slate-500">Es. martedì e giovedì per tutta la stagione</span>
            </summary>
            <div className="border-t border-slate-200 p-4">
              <ModuloAzione azione={creaProgramma.bind(null, id)} testoInvio="Crea programma">
                <SceltaGiorni />
                <Orario />
                <CampoEPorzione campi={campi} />
                <details className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <summary className="cursor-pointer list-none text-sm font-medium text-slate-700">Preparatore ▾</summary>
                  <div className="mt-2">
                    <EditorImpostazionePreparatore
                      misure={misureCampo(campi[0] ?? null)}
                      porzione={null}
                      durata={90}
                      ora={null}
                      iniziale={{ giorni: {}, occupazioni: [] }}
                    />
                  </div>
                </details>
                <div className="grid grid-cols-2 gap-3">
                  <Campo etichetta="Dal" name="dal" type="date" required defaultValue={oggi} />
                  <Campo etichetta="Al" name="al" type="date" required defaultValue={ctx.stagione.data_fine} />
                </div>
              </ModuloAzione>
            </div>
          </details>
          <details className="rounded-2xl border border-slate-200 bg-white">
            <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-sky-800">
              + Allenamento singolo
              <span className="block text-xs font-normal text-slate-500">Una seduta in più, fuori programma</span>
            </summary>
            <div className="border-t border-slate-200 p-4">
              <ModuloAzione azione={creaAllenamento.bind(null, id)} testoInvio="Crea allenamento">
                <Campo etichetta="Data" name="data" type="date" required defaultValue={oggi} />
                <Orario />
                <CampoEPorzione campi={campi} />
              </ModuloAzione>
            </div>
          </details>
        </div>
      )}

      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Prossime 4 settimane</h2>
      {elenco.length === 0 ? (
        <Vuoto>Nessun allenamento in calendario.</Vuoto>
      ) : (
        <ul className="mb-6 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {elenco.map((s) => (
            <li key={s.id}>
              <Link
                href={`/allenamenti/${s.id}`}
                className={`flex items-center gap-3 px-4 py-3 hover:bg-slate-50 ${s.stato === "annullata" ? "opacity-50" : ""}`}
              >
                <span className="w-24 shrink-0 text-sm font-bold capitalize">
                  {giornoSettimana.format(new Date(`${s.data}T00:00:00Z`))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {s.ora?.slice(0, 5)}–{s.ora_fine?.slice(0, 5)}
                  </span>
                  <span className="block truncate text-xs text-slate-600">{nomeCampo(s.campo)}</span>
                </span>
                {s.stato === "annullata" ? <Etichetta tono="ambra">Annullato</Etichetta> : null}
                {s.stato !== "annullata" && !s.programma_id ? <Etichetta>Singolo</Etichetta> : null}
                {s.stato !== "annullata" && s.personalizzato ? <Etichetta tono="ambra">Modificato</Etichetta> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {attivi.length > 0 ? (
        <>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Programmi attivi</h2>
          <ul className="space-y-2">
            {attivi.map((p) => {
              const porzione = leggiRettangolo(p.porzione, misureCampo(p.campo));
              return (
              <li key={p.id} className="rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-start gap-3 px-4 py-3">
                  <MappaOccupazioni misure={misureCampo(p.campo)} porzione={porzione} zone={[]} className="w-12 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {p.giorni.map((g) => GIORNI[g]).join(", ")} · {p.ora_inizio.slice(0, 5)}–{p.ora_fine.slice(0, 5)}
                  </p>
                  <p className="text-sm text-slate-600">
                    {nomeCampo(p.campo)}
                    {porzione ? ` · ${misuraTesto(porzione)}` : ""} · fino al{" "}
                    {new Date(`${p.data_fine}T00:00:00Z`).toLocaleDateString("it-IT", { timeZone: "UTC" })}
                  </p>
                  </div>
                </div>
                {ctx.puoGestire ? (
                  <details className="border-t border-slate-100">
                    <summary className="cursor-pointer list-none px-4 py-2.5 text-sm font-semibold text-sky-800">Modifica il programma</summary>
                    <div className="px-4 pb-4">
                      <ModuloAzione azione={modificaProgramma.bind(null, p.id)} testoInvio="Salva modifiche">
                        <SceltaGiorni valori={p.giorni} />
                        <Orario ora={p.ora_inizio} oraFine={p.ora_fine} />
                        <CampoEPorzione campi={campi} valore={p.campo_id} porzione={porzione} />
                        <details className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                          <summary className="cursor-pointer list-none text-sm font-medium text-slate-700">
                            Preparatore ▾ <span className="font-normal text-slate-500">{riassuntoImpostazione(leggiImpostazione(p.preparatore, misureCampo(p.campo)), p.giorni)}</span>
                          </summary>
                          <div className="mt-2">
                            <EditorImpostazionePreparatore
                              misure={misureCampo(p.campo)}
                              porzione={porzione}
                              durata={minutiTra(p.ora_inizio.slice(0, 5), p.ora_fine.slice(0, 5))}
                              ora={p.ora_inizio.slice(0, 5)}
                              iniziale={leggiImpostazione(p.preparatore, misureCampo(p.campo))}
                              giorni={p.giorni}
                            />
                            <p className="mt-2 text-xs text-slate-500">
                              Vale per gli allenamenti in cui il preparatore non è stato deciso a mano.
                            </p>
                          </div>
                        </details>
                        <div className="grid grid-cols-2 gap-3">
                          <Campo etichetta="Modifiche valide dal" name="dal" type="date" required defaultValue={oggi > p.data_inizio ? oggi : p.data_inizio} />
                          <Campo etichetta="Programma fino al" name="al" type="date" required defaultValue={p.data_fine} />
                        </div>
                        <p className="text-xs text-slate-500">
                          Dalla data scelta gli allenamenti del programma prendono giorni, orari, campo e parte di campo
                          nuovi: quelli dei giorni tolti spariscono (o vengono annullati se hai già preparato la seduta),
                          quelli dei giorni aggiunti vengono creati. Gli allenamenti passati non cambiano. Anche quelli
                          spostati a mano prendono l&apos;orario nuovo.
                        </p>
                      </ModuloAzione>
                    </div>
                  </details>
                ) : null}
                <details className="border-t border-slate-100">
                  <summary className="cursor-pointer list-none px-4 py-2.5 text-sm font-semibold text-red-700">
                    Interrompi il programma
                  </summary>
                  <div className="px-4 pb-4">
                    <ModuloAzione
                      azione={interrompiProgramma.bind(null, p.id)}
                      testoInvio="Interrompi"
                      variante="pericolo"
                    >
                      <p className="text-xs text-slate-500">
                        Gli allenamenti programmati da questa data in poi vengono annullati. Quelli già svolti restano.
                      </p>
                      <Campo etichetta="A partire dal" name="dal" type="date" required defaultValue={oggi} />
                    </ModuloAzione>
                  </div>
                </details>
              </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </>
  );
}
