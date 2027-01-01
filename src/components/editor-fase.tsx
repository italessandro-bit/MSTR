"use client";

import { useState } from "react";
import { Allegati } from "@/components/allegati";
import { CampoMetri, DisegnoElemento, ZoneOccupate, unitaVista } from "@/components/campo-metri";
import { EditorEsercizio } from "@/components/editor-esercizio";
import { COLORI_PARTI } from "@/lib/configurazioni";
import {
  COLORI_SQUADRE,
  MAX_ESERCIZI,
  NOMI_SQUADRE,
  esercizioVuoto,
  misuraTesto,
  type Esercizio,
  type Gruppo,
  type Misure,
  type Organizzazione,
  type Rettangolo,
} from "@/lib/seduta";
import { salvaInLibreria } from "@/app/(app)/azioni";
import { adattaDaLibreria, type VoceLibreria } from "@/lib/libreria";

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

// Una fase della seduta è un blocco di tempo: quanti esercizi si fanno in
// contemporanea, come si dividono i ragazzi e, per ogni esercizio, chi lo
// segue, lo spazio, i materiali, i movimenti, link e immagini.
// Tutto viaggia nel modulo come JSON: "organizzazione" ed "esercizi".
export function EditorFase({
  organizzazioneIniziale,
  eserciziIniziali,
  misure,
  porzione,
  ragazzi,
  occupate = [],
  staff = [],
  libreria = [],
  societaId,
}: {
  organizzazioneIniziale: Organizzazione;
  eserciziIniziali: Esercizio[];
  misure: Misure;
  porzione: Rettangolo | null;
  ragazzi: Ragazzo[]; // disponibili nel giorno dell'allenamento
  occupate?: { area: Rettangolo; colore?: string; n?: number }[]; // zone occupate dal preparatore in questa fase
  staff?: string[]; // mister e collaboratori, per "chi segue"
  libreria?: VoceLibreria[];
  societaId: string;
}) {
  const [org, setOrg] = useState<Organizzazione>(organizzazioneIniziale);
  const [esercizi, setEsercizi] = useState<Esercizio[]>(
    eserciziIniziali.length ? eserciziIniziali : [esercizioVuoto(misure, porzione)],
  );
  const [aperto, setAperto] = useState(eserciziIniziali.length > 1 ? -1 : 0);
  const [libreriaAperta, setLibreriaAperta] = useState<number | null>(null);
  const [cerca, setCerca] = useState("");
  const [esito, setEsito] = useState<Record<number, string>>({});

  // Quanti esercizi si usano: uno solo se non si lavora a stazioni o gruppi
  const quanti = org.tipo === "stazioni" ? esercizi.length : 1;
  const visibili = esercizi.slice(0, quanti);
  const cambiaEsercizio = (i: number, campi: Partial<Esercizio>) => setEsercizi((l) => l.map((x, j) => (j === i ? { ...x, ...campi } : x)));

  const nome = (id: string) => ragazzi.find((r) => r.id === id)?.nome ?? "—";
  const assegnati = new Set(
    org.tipo === "insieme" ? [] : [...org.gruppi.flatMap((g) => g.persone), ...(org.tipo === "squadre" ? org.jollyPersone : [])],
  );
  const liberi = ragazzi.filter((r) => !assegnati.has(r.id));

  function cambiaQuanti(n: number) {
    n = Math.max(1, Math.min(MAX_ESERCIZI, n));
    if (n === quanti) return;
    if (n === 1) {
      setOrg({ tipo: "insieme" });
      setAperto(0);
      return;
    }
    // gli esercizi in più restano (tornano se si risale), quelli nuovi sono vuoti
    setEsercizi((l) => (l.length >= n ? l.slice(0, n) : [...l, ...Array.from({ length: n - l.length }, () => esercizioVuoto(misure, porzione))]));
    setOrg(org.tipo === "stazioni" ? { ...org, gruppi: [] } : { tipo: "stazioni", rotazione: 8, ruotano: true, gruppi: [] });
  }

  function faiGruppi() {
    if (org.tipo === "stazioni") {
      const g = dividi(ragazzi, quanti);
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

  async function mettiInLibreria(i: number) {
    setEsito((x) => ({ ...x, [i]: "Salvataggio…" }));
    const r = await salvaInLibreria(visibili[i]);
    if ("errore" in r) setEsito((x) => ({ ...x, [i]: r.errore }));
    else {
      cambiaEsercizio(i, { libreria: r.id });
      setEsito((x) => ({ ...x, [i]: r.nuovo ? "Salvato nella libreria ✓" : "Aggiornato nella libreria ✓" }));
    }
  }

  const intero = { x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza };
  const u = unitaVista(intero);
  const etichetta = (i: number) => (quanti > 1 ? (org.tipo === "stazioni" && org.ruotano ? `Stazione ${i + 1}` : `Esercizio ${i + 1}`) : "Esercizio");
  const trovati = libreria.filter((x) => !cerca.trim() || x.titolo.toLowerCase().includes(cerca.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <input type="hidden" name="organizzazione" value={JSON.stringify(org)} />
      <input type="hidden" name="esercizi" value={JSON.stringify(visibili)} />

      {/* Quanti esercizi e come si lavora */}
      <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
        <legend className="px-1 text-sm font-bold">Esercizi in questa fase</legend>
        <div className="flex items-center gap-3">
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-300">
            <button type="button" onClick={() => cambiaQuanti(quanti - 1)} disabled={quanti <= 1} className="h-11 w-11 text-xl font-bold disabled:opacity-30" aria-label="Uno in meno">
              −
            </button>
            <span className="w-10 text-center text-xl font-black tabular-nums">{quanti}</span>
            <button type="button" onClick={() => cambiaQuanti(quanti + 1)} disabled={quanti >= MAX_ESERCIZI} className="h-11 w-11 text-xl font-bold disabled:opacity-30" aria-label="Uno in più">
              +
            </button>
          </div>
          <p className="text-xs text-slate-600">
            {quanti === 1 ? "Un esercizio per tutto il tempo della fase" : `${quanti} esercizi nello stesso tempo, in spazi diversi`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(quanti === 1
            ? [
                { id: "insieme", nome: "Tutti insieme", aiuto: "Tutto il gruppo nello stesso esercizio" },
                { id: "squadre", nome: "Squadre", aiuto: "N squadre più eventuali jolly" },
              ]
            : [
                { id: "ruotano", nome: "Stazioni", aiuto: "I gruppi ruotano da un esercizio all'altro" },
                { id: "fissi", nome: "Gruppi fissi", aiuto: "Ogni gruppo resta sul suo esercizio" },
              ]
          ).map((t) => {
            const attivo =
              t.id === "ruotano"
                ? org.tipo === "stazioni" && org.ruotano
                : t.id === "fissi"
                  ? org.tipo === "stazioni" && !org.ruotano
                  : org.tipo === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === "insieme") setOrg({ tipo: "insieme" });
                  else if (t.id === "squadre") setOrg({ tipo: "squadre", numero: 2, jolly: 0, gruppi: [], jollyPersone: [] });
                  else if (org.tipo === "stazioni") setOrg({ ...org, ruotano: t.id === "ruotano" });
                }}
                className={`rounded-xl border p-2 text-left ${attivo ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700" : "border-slate-200 bg-white"}`}
              >
                <span className="block text-sm font-bold">{t.nome}</span>
                <span className="block text-[11px] leading-tight text-slate-500">{t.aiuto}</span>
              </button>
            );
          })}
        </div>

        {org.tipo === "stazioni" && org.ruotano ? (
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
            <p className="self-end pb-2 text-xs text-slate-600">Giro completo {org.rotazione * quanti} min</p>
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
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: org.tipo === "squadre" ? COLORI_SQUADRE[i] : COLORI_PARTI[i % COLORI_PARTI.length] }}
                      />
                      {org.tipo === "stazioni" ? `${g.nome} · ${org.ruotano ? "parte da" : "esercizio"} ${i + 1}` : g.nome} ({g.persone.length})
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

      {/* Lo spazio della fase: tutti gli esercizi sul campo */}
      {quanti > 1 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="mb-2 text-sm font-bold">Spazio della fase</p>
          <div className="flex gap-3">
            <CampoMetri misure={misure} mostraConfini className="w-28 shrink-0 rounded-xl">
              <ZoneOccupate zone={occupate} u={u} />
              {visibili.map((e, i) => {
                const c = COLORI_PARTI[i % COLORI_PARTI.length];
                const a = e.area;
                return a ? (
                  <g key={i} onClick={() => setAperto(i)} className="cursor-pointer">
                    <rect x={a.x} y={a.y} width={a.w} height={a.h} fill={c} fillOpacity={0.25} stroke={c} strokeWidth={u * 0.3} />
                    <circle cx={a.x + a.w / 2} cy={a.y + a.h / 2} r={u * 1.6} fill="#0f172a" stroke={c} strokeWidth={u * 0.3} />
                    <text x={a.x + a.w / 2} y={a.y + a.h / 2 + u * 0.6} textAnchor="middle" fontSize={u * 1.8} fontWeight={800} fill="white">
                      {i + 1}
                    </text>
                  </g>
                ) : null;
              })}
            </CampoMetri>
            <ul className="min-w-0 flex-1 space-y-1 text-xs">
              {visibili.map((e, i) => (
                <li key={i}>
                  <button type="button" onClick={() => setAperto(i)} className="flex w-full items-start gap-1.5 text-left">
                    <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full" style={{ background: COLORI_PARTI[i % COLORI_PARTI.length] }} />
                    <span className="min-w-0">
                      <b className="block truncate">{e.titolo || etichetta(i)}</b>
                      <span className="block text-slate-500">
                        {e.area ? misuraTesto(e.area) : "spazio da definire"}
                        {e.mister ? ` · ${e.mister}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Esercizi */}
      <div className="space-y-2">
        {visibili.map((e, i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white">
            <button type="button" onClick={() => setAperto(aperto === i ? -1 : i)} className="flex w-full items-center gap-2 p-3 text-left">
              {quanti > 1 ? <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: COLORI_PARTI[i % COLORI_PARTI.length] }} /> : null}
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                  {etichetta(i)}
                  {e.libreria ? " · dalla libreria" : ""}
                </span>
                <span className="block truncate font-bold">{e.titolo || "Senza titolo"}</span>
                {e.mister ? <span className="block truncate text-xs text-slate-600">Segue: {e.mister}</span> : null}
              </span>
              <span className="text-slate-400">{aperto === i ? "▾" : "▸"}</span>
            </button>
            {aperto === i ? (
              <div className="space-y-3 border-t border-slate-100 p-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLibreriaAperta(libreriaAperta === i ? null : i)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
                  >
                    📚 Prendi dalla libreria
                  </button>
                  <button
                    type="button"
                    onClick={() => mettiInLibreria(i)}
                    disabled={!e.titolo.trim()}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-40"
                    title={e.titolo.trim() ? undefined : "Dai prima un titolo all'esercizio"}
                  >
                    {e.libreria ? "↻ Aggiorna nella libreria" : "＋ Salva nella libreria"}
                  </button>
                  {esito[i] ? <span className="self-center text-xs font-semibold text-slate-600">{esito[i]}</span> : null}
                </div>
                {libreriaAperta === i ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <input value={cerca} onChange={(ev) => setCerca(ev.target.value)} placeholder="Cerca nella libreria" className={classiInput} />
                    {trovati.length === 0 ? (
                      <p className="text-xs text-slate-500">{libreria.length ? "Nessun esercizio trovato." : "La libreria è vuota: salva il primo esercizio."}</p>
                    ) : (
                      <ul className="max-h-72 space-y-1 overflow-y-auto">
                        {trovati.map((x) => (
                          <li key={x.id}>
                            <button
                              type="button"
                              onClick={() => {
                                if (e.elementi.length && !confirm(`Sostituire "${e.titolo || etichetta(i)}" con "${x.titolo}"?`)) return;
                                setEsercizi((l) => l.map((y, j) => (j === i ? adattaDaLibreria(x, misure, y.area ?? porzione, y.mister) : y)));
                                setLibreriaAperta(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg bg-white p-1.5 text-left"
                            >
                              <CampoMetri misure={x.campo} vista={x.area ?? undefined} className="w-10 shrink-0 rounded">
                                {x.elementi.map((el, k) => (
                                  <DisegnoElemento key={k} e={el} u={unitaVista(x.area ?? { x: 0, y: 0, w: x.campo.larghezza, h: x.campo.lunghezza })} />
                                ))}
                              </CampoMetri>
                              <span className="min-w-0">
                                <b className="block truncate text-sm">{x.titolo}</b>
                                <span className="block truncate text-xs text-slate-500">
                                  {x.categoria ?? ""}
                                  {x.area ? ` · ${misuraTesto(x.area)}` : ""}
                                </span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
                <input
                  value={e.titolo}
                  onChange={(ev) => cambiaEsercizio(i, { titolo: ev.target.value })}
                  placeholder="Titolo (es. Rondo 4 contro 2)"
                  className={classiInput}
                />
                <label className="block text-xs font-medium text-slate-600">
                  Chi segue il lavoro
                  <input
                    list="staff-fase"
                    value={e.mister ?? ""}
                    onChange={(ev) => cambiaEsercizio(i, { mister: ev.target.value || undefined })}
                    placeholder="Mister o collaboratore"
                    className={`${classiInput} mt-0.5`}
                  />
                </label>
                <EditorEsercizio valore={e} onChange={(nuovo) => setEsercizi((l) => l.map((x, j) => (j === i ? nuovo : x)))} porzione={porzione}
                  occupate={[
                    ...occupate,
                    ...visibili.flatMap((x, k) => (k !== i && x.area ? [{ area: x.area, colore: COLORI_PARTI[k % COLORI_PARTI.length], n: k + 1 }] : [])),
                  ]}
                />
                <textarea
                  value={e.descrizione}
                  onChange={(ev) => cambiaEsercizio(i, { descrizione: ev.target.value })}
                  rows={3}
                  placeholder="Descrizione: regole, varianti, punti chiave per il mister"
                  className={classiInput}
                />
                <Allegati
                  societaId={societaId}
                  cartella="sedute"
                  link={e.link ?? []}
                  onLink={(link) => cambiaEsercizio(i, { link })}
                  immagini={e.immagini ?? []}
                  onImmagini={(immagini) => cambiaEsercizio(i, { immagini })}
                />
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <datalist id="staff-fase">
        {staff.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </div>
  );
}
