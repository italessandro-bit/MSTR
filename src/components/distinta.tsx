"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { clientBrowser } from "@/lib/supabase/browser";

// Distinta di gara della nostra squadra: titolari e riserve con numero,
// capitano e vice, staff in panchina. Si modifica qui e si stampa.

export type GiocatoreDistinta = {
  partecipazione: string;
  nome: string;
  cognome: string;
  nascita: string | null;
  tessera: string | null;
  ruolo: string | null;
  numero: number | null;
  titolare: boolean;
  fascia: "capitano" | "vice" | null;
};
export type StaffDistinta = { nome: string; cognome: string; ruolo: string; tessera: string | null };

const dataIt = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("it-IT") : "");

export function EditorDistinta({
  attivitaId,
  puoModificare,
  intestazione,
  giocatoriIniziali,
  staff,
}: {
  attivitaId: string;
  puoModificare: boolean;
  intestazione: { societa: string; categoria: string; competizione: string | null; gara: string; data: string; ora: string | null };
  giocatoriIniziali: GiocatoreDistinta[];
  staff: StaffDistinta[];
}) {
  const [giocatori, setGiocatori] = useState(giocatoriIniziali);
  const [errore, setErrore] = useState<string | null>(null);

  const salva = (id: string, campi: Partial<Pick<GiocatoreDistinta, "numero" | "titolare" | "fascia">>) => {
    setGiocatori((gg) =>
      gg.map((g) => {
        if (g.partecipazione === id) return { ...g, ...campi };
        // una sola fascia di capitano e una di vice
        if (campi.fascia && g.fascia === campi.fascia) return { ...g, fascia: null };
        return g;
      }),
    );
    const db: Record<string, unknown> = {};
    if ("numero" in campi) db.numero_maglia = campi.numero;
    if ("titolare" in campi) db.titolare = campi.titolare;
    if ("fascia" in campi) db.fascia = campi.fascia;
    const sb = clientBrowser();
    void (async () => {
      if (campi.fascia) {
        await sb.from("partecipazione").update({ fascia: null }).eq("attivita_id", attivitaId).eq("fascia", campi.fascia).neq("id", id);
      }
      const { error } = await sb.from("partecipazione").update(db).eq("id", id);
      setErrore(error ? "Modifica non salvata: controlla la connessione." : null);
    })();
  };

  const ordina = (a: GiocatoreDistinta, b: GiocatoreDistinta) => (a.numero ?? 999) - (b.numero ?? 999) || a.cognome.localeCompare(b.cognome);
  const titolari = giocatori.filter((g) => g.titolare).sort(ordina);
  const riserve = giocatori.filter((g) => !g.titolare).sort(ordina);
  const numeriDoppi = new Set(giocatori.map((g) => g.numero).filter((n, i, a) => n !== null && a.indexOf(n) !== i));
  const senzaNumero = giocatori.filter((g) => g.numero === null).length;

  const tabella = (titolo: string, lista: GiocatoreDistinta[]) => (
    <section className="mt-4 print:mt-3">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-slate-600 print:text-black">
        {titolo} ({lista.length})
      </h2>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-slate-800 text-left text-xs uppercase text-slate-500 print:text-black">
            <th className="w-12 py-1">N°</th>
            <th className="py-1">Cognome e nome</th>
            <th className="hidden py-1 sm:table-cell print:table-cell">Nato il</th>
            <th className="hidden py-1 sm:table-cell print:table-cell">Tessera</th>
            <th className="w-10 py-1 text-center">C/VC</th>
            {puoModificare ? <th className="w-24 py-1 print:hidden" /> : null}
          </tr>
        </thead>
        <tbody>
          {lista.map((g) => (
            <tr key={g.partecipazione} className="border-b border-slate-200 print:border-slate-400">
              <td className="py-1.5">
                {puoModificare ? (
                  <input
                    defaultValue={g.numero ?? ""}
                    inputMode="numeric"
                    aria-label={`Numero di ${g.cognome}`}
                    onBlur={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                      const n = v === "" ? null : Number(v);
                      if (n !== g.numero) salva(g.partecipazione, { numero: n });
                    }}
                    className={`w-10 rounded-lg border px-1 py-1 text-center font-bold print:border-0 print:p-0 ${g.numero !== null && numeriDoppi.has(g.numero) ? "border-red-500 bg-red-50" : "border-slate-300"}`}
                  />
                ) : (
                  <b>{g.numero ?? ""}</b>
                )}
              </td>
              <td className="py-1.5 font-semibold">
                {g.cognome} {g.nome}
              </td>
              <td className="hidden py-1.5 sm:table-cell print:table-cell">{dataIt(g.nascita)}</td>
              <td className="hidden py-1.5 sm:table-cell print:table-cell">{g.tessera ?? ""}</td>
              <td className="py-1.5 text-center font-black">
                {puoModificare ? (
                  <button
                    type="button"
                    onClick={() => salva(g.partecipazione, { fascia: g.fascia === null ? "capitano" : g.fascia === "capitano" ? "vice" : null })}
                    className="min-h-8 w-9 rounded-lg border border-slate-300 print:border-0"
                    aria-label="Fascia"
                  >
                    {g.fascia === "capitano" ? "C" : g.fascia === "vice" ? "VC" : <span className="text-slate-300 print:hidden">–</span>}
                  </button>
                ) : g.fascia === "capitano" ? (
                  "C"
                ) : g.fascia === "vice" ? (
                  "VC"
                ) : null}
              </td>
              {puoModificare ? (
                <td className="py-1.5 text-right print:hidden">
                  <button
                    type="button"
                    onClick={() => salva(g.partecipazione, { titolare: !g.titolare })}
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold"
                  >
                    {g.titolare ? "In panchina" : "Titolare"}
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-3 print:max-w-none print:p-0">
      <div className="mb-3 flex items-center justify-between print:hidden">
        <Link href={`/partite/${attivitaId}`} className="flex items-center gap-1 text-sm font-semibold text-emerald-700">
          <ArrowLeft className="h-4 w-4" /> Partita
        </Link>
        <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white">
          <Printer className="h-4 w-4" /> Stampa / PDF
        </button>
      </div>

      {puoModificare ? (
        <div className="mb-3 space-y-1 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 print:hidden">
          <p>Scrivi i numeri, scegli i titolari e tocca C/VC per capitano e vice. Si salva da solo.</p>
          {senzaNumero ? <p className="font-semibold text-amber-800">{senzaNumero} giocatori senza numero.</p> : null}
          {numeriDoppi.size ? <p className="font-semibold text-red-700">Numeri ripetuti: {[...numeriDoppi].join(", ")}.</p> : null}
          {errore ? <p className="font-semibold text-red-700">{errore}</p> : null}
        </div>
      ) : null}

      <header className="border-b-2 border-slate-900 pb-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500 print:text-black">Distinta di gara</p>
        <h1 className="text-xl font-black">{intestazione.societa}</h1>
        <p className="text-sm">
          {intestazione.categoria}
          {intestazione.competizione ? ` · ${intestazione.competizione}` : ""}
        </p>
        <p className="mt-1 text-sm">
          <b>{intestazione.gara}</b> · {dataIt(intestazione.data)}
          {intestazione.ora ? ` ore ${intestazione.ora.slice(0, 5)}` : ""}
        </p>
      </header>

      {giocatori.length === 0 ? <p className="mt-6 text-center text-sm text-slate-600">Nessun convocato: prima indica i convocati della partita.</p> : null}
      {giocatori.length ? (
        <>
          {tabella("Titolari", titolari)}
          {tabella("Riserve", riserve)}
        </>
      ) : null}

      <section className="mt-5">
        <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-slate-600 print:text-black">Staff in panchina</h2>
        <table className="w-full border-collapse text-sm">
          <tbody>
            {staff.map((s, i) => (
              <tr key={i} className="border-b border-slate-200 print:border-slate-400">
                <td className="w-40 py-1.5 text-slate-600 print:text-black">{s.ruolo}</td>
                <td className="py-1.5 font-semibold">
                  {s.cognome} {s.nome}
                </td>
                <td className="py-1.5 text-right">{s.tessera ?? ""}</td>
              </tr>
            ))}
            {staff.length === 0 ? (
              <tr>
                <td className="py-1.5 text-slate-500">Nessuno staff assegnato alla squadra.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      <div className="mt-10 hidden grid-cols-2 gap-10 text-sm print:grid">
        <p className="border-t border-black pt-1">Il dirigente accompagnatore</p>
        <p className="border-t border-black pt-1">L&apos;allenatore</p>
      </div>
    </main>
  );
}
