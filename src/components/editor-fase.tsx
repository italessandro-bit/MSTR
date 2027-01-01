"use client";

import { useState } from "react";
import { EditorEsercizio } from "@/components/editor-esercizio";
import {
  COLORI_SQUADRE,
  NOMI_SQUADRE,
  TIPI_ORGANIZZAZIONE,
  esercizioVuoto,
  type Esercizio,
  type Gruppo,
  type Misure,
  type Organizzazione,
  type Rettangolo,
} from "@/lib/seduta";

export type Ragazzo = { id: string; nome: string; portiere: boolean };

const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Mescola (Fisher-Yates)
function mescola<T>(l: T[]): T[] {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Divide i ragazzi in k gruppi il più possibile uguali; i portieri per primi,
// così finiscono in gruppi diversi.
function dividi(ragazzi: Ragazzo[], k: number): string[][] {
  const ordine = [...mescola(ragazzi.filter((r) => r.portiere)), ...mescola(ragazzi.filter((r) => !r.portiere))];
  const gruppi: string[][] = Array.from({ length: k }, () => []);
  ordine.forEach((r, i) => gruppi[i % k].push(r.id));
  return gruppi;
}

// Organizzazione ed esercizi di una fase della seduta. Tutto viaggia nel
// modulo come JSON: "organizzazione" ed "esercizi".
export function EditorFase({
  organizzazioneIniziale,
  eserciziIniziali,
  misure,
  porzione,
  ragazzi,
  occupate = [],
}: {
  organizzazioneIniziale: Organizzazione;
  eserciziIniziali: Esercizio[];
  misure: Misure;
  porzione: Rettangolo | null;
  ragazzi: Ragazzo[]; // disponibili nel giorno dell'allenamento
  occupate?: { area: Rettangolo; colore?: string; n?: number }[]; // zone occupate dal preparatore in questa fase
}) {
  const [org, setOrg] = useState<Organizzazione>(organizzazioneIniziale);
  const [esercizi, setEsercizi] = useState<Esercizio[]>(
    eserciziIniziali.length ? eserciziIniziali : [esercizioVuoto(misure, porzione)],
  );
  const [aperto, setAperto] = useState(0);

  const nome = (id: string) => ragazzi.find((r) => r.id === id)?.nome ?? "—";
  const assegnati = new Set(
    org.tipo === "insieme" ? [] : [...org.gruppi.flatMap((g) => g.persone), ...(org.tipo === "squadre" ? org.jollyPersone : [])],
  );
  const liberi = ragazzi.filter((r) => !assegnati.has(r.id));

  function cambiaTipo(tipo: Organizzazione["tipo"]) {
    if (tipo === org.tipo) return;
    if (tipo === "insieme") setOrg({ tipo });
    else if (tipo === "stazioni") {
      if (esercizi.length < 2) setEsercizi((l) => [...l, esercizioVuoto(misure, porzione)]);
      setOrg({ tipo, rotazione: 8, gruppi: [] });
    } else setOrg({ tipo, numero: 2, jolly: 0, gruppi: [], jollyPersone: [] });
  }

  function faiGruppi() {
    if (org.tipo === "stazioni") {
      const g = dividi(ragazzi, esercizi.length);
      setOrg({ ...org, gruppi: g.map((persone, i) => ({ nome: `Gruppo ${i + 1}`, persone })) });
    } else if (org.tipo === "squadre") {
      // I jolly si scelgono tra i non portieri
      const movimento = mescola(ragazzi.filter((r) => !r.portiere));
      const jolly = movimento.slice(0, org.jolly).map((r) => r.id);
      const resto = ragazzi.filter((r) => !jolly.includes(r.id));
      const g = dividi(resto, org.numero);
      setOrg({ ...org, jollyPersone: jolly, gruppi: g.map((persone, i) => ({ nome: NOMI_SQUADRE[i], persone })) });
    }
  }

  // Sposta un ragazzo nel gruppo successivo (poi jolly, poi fuori)
  function sposta(id: string) {
    if (org.tipo === "insieme") return;
    const gruppi: Gruppo[] = org.gruppi.map((g) => ({ ...g, persone: g.persone.filter((p) => p !== id) }));
    const jollyPersone = org.tipo === "squadre" ? org.jollyPersone.filter((p) => p !== id) : [];
    const dove = org.gruppi.findIndex((g) => g.persone.includes(id));
    const eraJolly = org.tipo === "squadre" && org.jollyPersone.includes(id);
    const n = gruppi.length;
    if (eraJolly) {
      // da jolly a non assegnato
    } else if (dove === -1) {
      if (n) gruppi[0].persone.push(id);
    } else if (dove < n - 1) gruppi[dove + 1].persone.push(id);
    else if (org.tipo === "squadre" && org.jolly > 0) jollyPersone.push(id);
    if (org.tipo === "squadre") setOrg({ ...org, gruppi, jollyPersone });
    else setOrg({ ...org, gruppi });
  }

  // Fuori dalle stazioni c'è un solo esercizio (gli altri restano se si torna alle stazioni)
  const visibili = org.tipo === "stazioni" ? esercizi : esercizi.slice(0, 1);
  const giro = org.tipo === "stazioni" ? org.rotazione * esercizi.length : null;

  return (
    <div className="space-y-4">
      <input type="hidden" name="organizzazione" value={JSON.stringify(org)} />
      <input type="hidden" name="esercizi" value={JSON.stringify(visibili)} />

      {/* Organizzazione */}
      <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
        <legend className="px-1 text-sm font-bold">Come si lavora</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {TIPI_ORGANIZZAZIONE.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => cambiaTipo(t.id)}
              className={`rounded-xl border p-2 text-left ${org.tipo === t.id ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700" : "border-slate-200 bg-white"}`}
            >
              <span className="block text-sm font-bold">{t.nome}</span>
              <span className="block text-[11px] leading-tight text-slate-500">{t.aiuto}</span>
            </button>
          ))}
        </div>

        {org.tipo === "stazioni" ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Cambio ogni (min)</span>
              <input
                type="number"
                min={1}
                max={120}
                value={org.rotazione}
                onChange={(e) => setOrg({ ...org, rotazione: Math.max(1, Math.min(120, Number(e.target.value) || 1)) })}
                className={`${classiInput} mt-1`}
              />
            </label>
            <p className="self-end pb-2 text-xs text-slate-600">
              {esercizi.length} stazioni · giro completo {giro} min
            </p>
          </div>
        ) : null}

        {org.tipo === "squadre" ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Squadre</span>
              <select
                value={org.numero}
                onChange={(e) => setOrg({ ...org, numero: Number(e.target.value), gruppi: [] })}
                className={`${classiInput} mt-1`}
              >
                {[2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Jolly</span>
              <select
                value={org.jolly}
                onChange={(e) => setOrg({ ...org, jolly: Number(e.target.value), jollyPersone: [], gruppi: [] })}
                className={`${classiInput} mt-1`}
              >
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}

        {org.tipo !== "insieme" ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                {ragazzi.length} ragazzi disponibili.{" "}
                {org.gruppi.length ? "Tocca un nome per spostarlo nel gruppo dopo." : ""}
              </p>
              <button type="button" onClick={faiGruppi} disabled={!ragazzi.length} className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">
                {org.gruppi.length ? "Rifai" : org.tipo === "squadre" ? "Fai le squadre" : "Dividi in gruppi"}
              </button>
            </div>
            {org.gruppi.length ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {org.gruppi.map((g, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-2">
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-bold">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: org.tipo === "squadre" ? COLORI_SQUADRE[i] : "#64748b" }} />
                      {org.tipo === "stazioni" ? `${g.nome} · parte da ${i + 1}` : g.nome} ({g.persone.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {g.persone.map((p) => (
                        <button key={p} type="button" onClick={() => sposta(p)} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium">
                          {nome(p)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {org.tipo === "squadre" && org.jolly > 0 ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-2">
                    <p className="mb-1 text-xs font-bold">Jolly ({org.jollyPersone.length}/{org.jolly})</p>
                    <div className="flex flex-wrap gap-1">
                      {org.jollyPersone.map((p) => (
                        <button key={p} type="button" onClick={() => sposta(p)} className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-medium">
                          {nome(p)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {liberi.length ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-2">
                    <p className="mb-1 text-xs font-bold text-slate-500">Non assegnati</p>
                    <div className="flex flex-wrap gap-1">
                      {liberi.map((r) => (
                        <button key={r.id} type="button" onClick={() => sposta(r.id)} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                          {r.nome}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      {/* Esercizi (uno, o uno per stazione) */}
      <div className="space-y-2">
        {visibili.map((e, i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 p-3">
              <button type="button" onClick={() => setAperto(aperto === i ? -1 : i)} className="min-w-0 flex-1 text-left">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                  {org.tipo === "stazioni" ? `Stazione ${i + 1}` : "Esercizio"}
                </span>
                <span className="block truncate font-bold">{e.titolo || "Senza titolo"}</span>
              </button>
              {org.tipo === "stazioni" && esercizi.length > 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!confirm("Togliere questa stazione?")) return;
                    setEsercizi((l) => l.filter((_, j) => j !== i));
                    setAperto(-1);
                  }}
                  className="rounded-lg border border-red-200 px-2 py-1 text-xs font-bold text-red-700"
                >
                  Togli
                </button>
              ) : null}
              <span className="text-slate-400">{aperto === i ? "▾" : "▸"}</span>
            </div>
            {aperto === i ? (
              <div className="space-y-3 border-t border-slate-100 p-3">
                <input
                  value={e.titolo}
                  onChange={(ev) => setEsercizi((l) => l.map((x, j) => (j === i ? { ...x, titolo: ev.target.value } : x)))}
                  placeholder="Titolo (es. Rondo 4 contro 2)"
                  className={classiInput}
                />
                <EditorEsercizio valore={e} onChange={(nuovo) => setEsercizi((l) => l.map((x, j) => (j === i ? nuovo : x)))} porzione={porzione} occupate={occupate} />
                <textarea
                  value={e.descrizione}
                  onChange={(ev) => setEsercizi((l) => l.map((x, j) => (j === i ? { ...x, descrizione: ev.target.value } : x)))}
                  rows={3}
                  placeholder="Descrizione: regole, varianti, punti chiave per il mister"
                  className={classiInput}
                />
              </div>
            ) : null}
          </div>
        ))}
        {org.tipo === "stazioni" && esercizi.length < 6 ? (
          <button
            type="button"
            onClick={() => {
              setEsercizi((l) => [...l, esercizioVuoto(misure, porzione)]);
              setAperto(esercizi.length);
              setOrg({ ...org, gruppi: [] });
            }}
            className="w-full rounded-2xl border border-dashed border-slate-300 py-3 text-sm font-bold text-emerald-700"
          >
            + Stazione
          </button>
        ) : null}
      </div>
    </div>
  );
}
