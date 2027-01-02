"use client";

import { Camera, Loader2, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { leggiDistinta } from "@/app/bordocampo/azioni";
import { moduliPer } from "@/lib/bordocampo/moduli";
import type { PostoAvversario, VoceDistinta } from "@/lib/bordocampo/stato";
import type { Misure } from "@/lib/seduta";
import { CampoPartita, type Pedina } from "./campo";
import { testoSu } from "@/lib/bordocampo/dettagli";

// Distinta avversaria: si fotografa (o si scrive), si controllano numeri e
// cognomi, poi si mette ogni titolare nella sua posizione del modulo.

type Riga = VoceDistinta & { portiere?: boolean };

// Riduce la foto (lato lungo 1600 px, JPEG) prima di inviarla
async function riduci(file: File): Promise<{ dati: string; tipo: string }> {
  const bitmap = await createImageBitmap(file);
  const scala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scala);
  canvas.height = Math.round(bitmap.height * scala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { dati: url.slice(url.indexOf(",") + 1), tipo: "image/jpeg" };
}

export function DistintaAvversaria({
  avversario,
  formato,
  modulo,
  posti,
  distinta,
  misure,
  colore,
  onChiudi,
  onSalva,
}: {
  avversario: string;
  formato: number;
  modulo: string;
  posti: PostoAvversario[];
  distinta: VoceDistinta[];
  misure: Misure;
  colore: string;
  onChiudi: () => void;
  onSalva: (modulo: string, posti: PostoAvversario[], distinta: VoceDistinta[]) => void;
}) {
  const moduli = moduliPer(formato);
  const [righe, setRighe] = useState<Riga[]>(distinta);
  const [mod, setMod] = useState(modulo || moduli[0].nome);
  const [numeri, setNumeri] = useState<(number | null)[]>(posti.map((p) => p.numero));
  const [scelto, setScelto] = useState<number | null>(null);
  const [lettura, setLettura] = useState<"no" | "in_corso">("no");
  const [errore, setErrore] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const schema = moduli.find((m) => m.nome === mod) ?? moduli[0];
  const titolari = righe.filter((r) => r.titolare);
  const cognomeDi = (n: number | null) => righe.find((r) => r.numero === n)?.cognome ?? "";

  // Mette i titolari nei posti: il portiere in porta, gli altri nell'ordine della distinta
  const disponi = (lista: Riga[]) => {
    const tit = lista.filter((r) => r.titolare);
    const portiere = tit.find((r) => r.portiere) ?? tit[0];
    const altri = tit.filter((r) => r !== portiere);
    let k = 0;
    setNumeri(schema.posti.map((p) => (p.sigla === "POR" ? (portiere?.numero ?? null) : (altri[k++]?.numero ?? null))));
  };

  const fotografa = async (file: File) => {
    setErrore(null);
    setLettura("in_corso");
    try {
      const { dati, tipo } = await riduci(file);
      const esito = await leggiDistinta(dati, tipo, formato);
      if (!esito.ok) {
        setErrore(esito.errore);
        return;
      }
      const nuove: Riga[] = esito.giocatori.map((g) => ({
        numero: g.numero,
        cognome: g.cognome + (g.capitano ? " (C)" : ""),
        titolare: g.titolare,
        portiere: g.portiere,
      }));
      setRighe(nuove);
      disponi(nuove);
    } catch {
      setErrore("Non sono riuscito a leggere la foto.");
    } finally {
      setLettura("no");
    }
  };

  // Tocco su un titolare mentre un posto è selezionato: lo mette lì (scambiando se serve)
  const assegna = (numero: number) => {
    if (scelto === null) return;
    setNumeri((attuali) => {
      const nuovi = [...attuali];
      const prima = nuovi.indexOf(numero);
      if (prima >= 0) nuovi[prima] = nuovi[scelto] ?? null;
      nuovi[scelto] = numero;
      return nuovi;
    });
    setScelto(null);
  };

  const pedine: Pedina[] = schema.posti.map((p, i) => ({
    chiave: `d${i}`,
    squadra: "loro",
    x: 100 - p.x,
    y: 100 - p.y,
    colore,
    testoColore: testoSu(colore),
    testo: numeri[i] !== null && numeri[i] !== undefined ? String(numeri[i]) : "+",
    vuota: numeri[i] === null || numeri[i] === undefined,
    etichetta: cognomeDi(numeri[i] ?? null).slice(0, 11) || undefined,
    selezionata: scelto === i,
    // due posizioni toccate di fila si scambiano i numeri
    onTocca: () => {
      if (scelto === null) return setScelto(i);
      if (scelto !== i)
        setNumeri((attuali) => {
          const nuovi = [...attuali];
          [nuovi[scelto], nuovi[i]] = [nuovi[i] ?? null, nuovi[scelto] ?? null];
          return nuovi;
        });
      setScelto(null);
    },
  }));

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5">
        <p className="font-bold">Formazione di {avversario}</p>
        <button type="button" onClick={onChiudi} className="text-sm font-semibold text-slate-500">
          Chiudi
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-28 pt-3">
        <input
          ref={input}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void fotografa(f);
          }}
        />
        <button
          type="button"
          disabled={lettura === "in_corso"}
          onClick={() => input.current?.click()}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-base font-bold text-white disabled:opacity-70"
        >
          {lettura === "in_corso" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
          {lettura === "in_corso" ? "Sto leggendo la distinta…" : righe.length ? "Fotografa di nuovo" : "Fotografa la distinta"}
        </button>
        {errore ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{errore}</p> : null}

        {/* Modulo e posizioni */}
        <p className="mb-1.5 mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Modulo</p>
        <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1">
          {moduli.map((m) => (
            <button
              key={m.nome}
              type="button"
              onClick={() => {
                setMod(m.nome);
                setScelto(null);
              }}
              className={`min-h-9 shrink-0 rounded-full border px-3 text-sm font-bold ${mod === m.nome ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}
            >
              {m.nome}
            </button>
          ))}
        </div>
        <CampoPartita misure={misure} pedine={pedine} className="mx-auto mt-2 max-h-[55svh] w-full rounded-xl" />
        <p className="mt-1.5 text-center text-xs text-slate-500">
          {scelto !== null
            ? "Ora tocca un giocatore dell'elenco, oppure un'altra posizione per scambiarli."
            : "Tocca una posizione, poi il giocatore che ci gioca (o un'altra posizione per scambiarli)."}
        </p>

        {/* Titolari e riserve */}
        {[
          { titolo: `Titolari (${titolari.length})`, lista: titolari },
          { titolo: "Riserve", lista: righe.filter((r) => !r.titolare) },
        ].map((g) => (
          <div key={g.titolo}>
            <p className="mb-1.5 mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">{g.titolo}</p>
            {g.lista.length === 0 ? <p className="text-sm text-slate-500">Nessuno.</p> : null}
            <div className="grid grid-cols-2 gap-1.5">
              {g.lista.map((r) => {
                const inCampo = numeri.includes(r.numero);
                return (
                  <div key={r.numero} className={`flex items-center gap-1 rounded-xl border bg-white pr-1 ${scelto !== null ? "border-emerald-500" : "border-slate-300"}`}>
                    <button type="button" onClick={() => assegna(r.numero)} className="flex min-h-11 flex-1 items-center gap-2 px-1.5 text-left text-sm font-semibold">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${inCampo ? "" : "opacity-60"}`}
                        style={{ backgroundColor: colore, color: testoSu(colore) }}
                      >
                        {r.numero}
                      </span>
                      <span className="truncate">{r.cognome || "—"}</span>
                    </button>
                    <button
                      type="button"
                      title={r.titolare ? "Sposta tra le riserve" : "Sposta tra i titolari"}
                      onClick={() => setRighe((rr) => rr.map((x) => (x.numero === r.numero ? { ...x, titolare: !x.titolare } : x)))}
                      className="rounded-lg px-1.5 py-1 text-[11px] font-bold text-slate-500"
                    >
                      {r.titolare ? "↓ ris." : "↑ tit."}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <AggiungiRiga
          occupati={righe.map((r) => r.numero)}
          onAggiungi={(numero, cognome) => setRighe((rr) => [...rr, { numero, cognome, titolare: rr.filter((x) => x.titolare).length < formato }].sort((a, b) => a.numero - b.numero))}
        />
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={() => {
            const nuovi = schema.posti.map((p, i) => ({ ...p, numero: numeri[i] ?? null }));
            onSalva(
              schema.nome,
              nuovi,
              righe.map(({ numero, cognome, titolare }) => ({ numero, cognome, titolare })),
            );
          }}
          className="min-h-14 w-full rounded-2xl bg-slate-900 text-base font-bold text-white"
        >
          Salva formazione avversaria
        </button>
      </div>
    </div>
  );
}

function AggiungiRiga({ occupati, onAggiungi }: { occupati: number[]; onAggiungi: (numero: number, cognome: string) => void }) {
  const [numero, setNumero] = useState("");
  const [cognome, setCognome] = useState("");
  const n = Number(numero);
  const valido = numero !== "" && Number.isInteger(n) && n >= 0 && n <= 99 && !occupati.includes(n);
  return (
    <div className="mt-3 flex gap-1.5">
      <input
        value={numero}
        onChange={(e) => setNumero(e.target.value.replace(/\D/g, "").slice(0, 2))}
        inputMode="numeric"
        placeholder="N°"
        aria-label="Numero"
        className="w-14 rounded-xl border border-slate-300 bg-white px-2 py-2 text-center text-base"
      />
      <input
        value={cognome}
        onChange={(e) => setCognome(e.target.value)}
        placeholder="Cognome"
        aria-label="Cognome"
        className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base"
      />
      <button
        type="button"
        disabled={!valido}
        onClick={() => {
          onAggiungi(n, cognome.trim());
          setNumero("");
          setCognome("");
        }}
        className="flex items-center gap-1 rounded-xl bg-emerald-700 px-3 text-sm font-bold text-white disabled:opacity-40"
      >
        <Plus className="h-4 w-4" /> Aggiungi
      </button>
    </div>
  );
}
