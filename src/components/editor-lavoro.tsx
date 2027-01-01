"use client";

import { useState, type ReactNode } from "react";
import { Allegati } from "@/components/allegati";
import { GRUPPI_ASPETTO, type Catalogo, type Categoria } from "@/lib/categorie-lavoro";
import { EditorEsercizio } from "@/components/editor-esercizio";
import {
  COLORI_SQUADRE,
  MAX_JOLLY,
  MAX_SQUADRE,
  MAX_STAZIONI,
  NOMI_SQUADRE,
  stazioneVuota,
  TIPI_LAVORO,
  type Esercizio,
  type Gruppo,
  type Rettangolo,
  type Stazione,
} from "@/lib/seduta";

export type Ragazzo = { id: string; nome: string; portiere: boolean };
export type ZonaAltrui = { area: Rettangolo; colore?: string; n?: number };

export const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Mescola (Fisher-Yates)
export function mescola<T>(l: T[]): T[] {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Divide i ragazzi in k gruppi il più possibile uguali; i portieri per primi,
// così finiscono in gruppi diversi.
export function dividi(ragazzi: Ragazzo[], k: number): string[][] {
  const ordine = [...mescola(ragazzi.filter((r) => r.portiere)), ...mescola(ragazzi.filter((r) => !r.portiere))];
  const gruppi: string[][] = Array.from({ length: k }, () => []);
  ordine.forEach((r, i) => gruppi[i % k].push(r.id));
  return gruppi;
}

// − N +
export function Contatore({
  valore,
  min,
  max,
  onChange,
  nome,
}: {
  valore: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  nome: string;
}) {
  return (
    <div className="flex shrink-0 items-center overflow-hidden rounded-xl border border-slate-300 bg-white">
      <button type="button" onClick={() => onChange(valore - 1)} disabled={valore <= min} className="h-10 w-10 text-xl font-bold disabled:opacity-30" aria-label={`${nome}: uno in meno`}>
        −
      </button>
      <span className="w-9 text-center text-lg font-black tabular-nums">{valore}</span>
      <button type="button" onClick={() => onChange(valore + 1)} disabled={valore >= max} className="h-10 w-10 text-xl font-bold disabled:opacity-30" aria-label={`${nome}: uno in più`}>
        +
      </button>
    </div>
  );
}

// Ragazzi divisi in gruppi: toccando un nome passa al gruppo dopo
// (dall'ultimo torna tra i non assegnati)
export function Smistamento({
  ragazzi,
  gruppi,
  colori,
  onChange,
}: {
  ragazzi: Ragazzo[];
  gruppi: Gruppo[];
  colori: string[];
  onChange: (g: Gruppo[]) => void;
}) {
  const presenti = new Set(ragazzi.map((r) => r.id));
  const nome = (id: string) => ragazzi.find((r) => r.id === id)?.nome ?? "—";
  const assegnati = new Set(gruppi.flatMap((g) => g.persone));
  const liberi = ragazzi.filter((r) => !assegnati.has(r.id));
  function sposta(id: string) {
    const dove = gruppi.findIndex((g) => g.persone.includes(id));
    const nuovi = gruppi.map((g) => ({ ...g, persone: g.persone.filter((p) => p !== id) }));
    if (dove + 1 < nuovi.length) nuovi[dove + 1].persone.push(id);
    onChange(nuovi);
  }
  const chip = (id: string, attenuato = false) => (
    <button
      key={id}
      type="button"
      onClick={() => sposta(id)}
      className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${attenuato ? "bg-slate-100 text-slate-500" : "bg-slate-100"}`}
    >
      {nome(id)}
    </button>
  );
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-slate-500">Tocca un nome per spostarlo nel gruppo dopo.</p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {gruppi.map((g, i) => {
          const visti = g.persone.filter((p) => presenti.has(p));
          return (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-2">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-bold">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: colori[i % colori.length] }} />
                <span className="truncate">{g.nome}</span>
                <span className="text-slate-400">({visti.length})</span>
              </p>
              <div className="flex flex-wrap gap-1">{visti.map((p) => chip(p))}</div>
            </div>
          );
        })}
        {liberi.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-2">
            <p className="mb-1 text-xs font-bold text-slate-500">Non assegnati ({liberi.length})</p>
            <div className="flex flex-wrap gap-1">{liberi.map((r) => chip(r.id, true))}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Un esercizio: titolo, chi lo segue, le sue stazioni (ognuna con spazio,
// squadre, jolly e disegno), la rotazione, descrizione, link e immagini.
// ragazzi = null: esercizio della libreria (senza persone); staff = null: senza "chi segue".
export function EditorLavoro({
  valore,
  onChange,
  colore,
  numero,
  porzione,
  ragazzi,
  occupate = [],
  staff,
  durata,
  societaId,
  cartella,
  testa,
  catalogo,
}: {
  valore: Esercizio;
  onChange: (e: Esercizio) => void;
  colore: string;
  numero?: number;
  porzione: Rettangolo | null;
  ragazzi: Ragazzo[] | null;
  occupate?: ZonaAltrui[];
  staff: string[] | null;
  durata?: number;
  societaId: string;
  cartella: string;
  testa?: ReactNode;
  catalogo: Catalogo;
}) {
  const [attiva, setAttiva] = useState(0);
  const m = valore.stazioni.length;
  const k = Math.min(attiva, m - 1);
  const st = valore.stazioni[k];
  const quanti = ragazzi?.length ?? 0;
  const perStazione = m > 1 ? Math.round(quanti / m) : quanti;

  const cambia = (campi: Partial<Esercizio>) => onChange({ ...valore, ...campi });
  const cambiaStazione = (i: number, campi: Partial<Stazione>) =>
    cambia({ stazioni: valore.stazioni.map((x, j) => (j === i ? { ...x, ...campi } : x)) });

  function cambiaM(n: number) {
    n = Math.max(1, Math.min(MAX_STAZIONI, n));
    if (n === m) return;
    if (n < m) {
      const tolta = valore.stazioni[n];
      if ((tolta.elementi.length || tolta.titolo) && !confirm(`Togliere la stazione ${m}${tolta.titolo ? ` (${tolta.titolo})` : ""} con il suo disegno?`)) return;
    }
    const stazioni =
      n < m ? valore.stazioni.slice(0, n) : [...valore.stazioni, ...Array.from({ length: n - m }, () => stazioneVuota(valore.campo))];
    cambia({ stazioni, gruppi: [] });
    setAttiva(Math.min(k, n - 1));
  }

  const nomeStazione = (i: number) => `Stazione ${numero !== undefined ? `${numero}.` : ""}${i + 1}`;

  // Squadre della stazione (con i jolly come ultimo gruppo)
  const gruppiSquadre = (s: Stazione): Gruppo[] => [
    ...Array.from({ length: s.squadre }, (_, i) => ({
      nome: NOMI_SQUADRE[i],
      persone: s.composizione[i]?.persone ?? [],
    })),
    ...(s.jolly ? [{ nome: "Jolly", persone: s.jollyPersone }] : []),
  ];
  function faiSquadre() {
    if (!ragazzi) return;
    const jolly = mescola(ragazzi.filter((r) => !r.portiere))
      .slice(0, st.jolly)
      .map((r) => r.id);
    const resto = ragazzi.filter((r) => !jolly.includes(r.id));
    const g = dividi(resto, st.squadre);
    cambiaStazione(k, { composizione: g.map((persone, i) => ({ nome: NOMI_SQUADRE[i], persone })), jollyPersone: jolly });
  }

  // Le altre stazioni di questo esercizio si vedono tratteggiate
  const altre: ZonaAltrui[] = [
    ...occupate,
    ...valore.stazioni.flatMap((x, j) => (j !== k && x.area ? [{ area: x.area, colore, n: j + 1 }] : [])),
  ];

  return (
    <div className="space-y-3">
      {testa}
      <input
        value={valore.titolo}
        onChange={(ev) => cambia({ titolo: ev.target.value })}
        placeholder="Titolo dell'esercizio (es. Circuito tecnico, Rondo 4c2)"
        className={classiInput}
        aria-label="Titolo dell'esercizio"
      />
      <SceltaTipologia
        tipologie={catalogo.tipologie.filter((c) => !c.archiviata || c.id === valore.tipologia)}
        scelta={valore.tipologia}
        onChange={(tipologia) => onChange({ ...valore, tipologia })}
      />
      <SceltaAspetti aspetti={catalogo.aspetti} scelti={valore.aspetti} onChange={(aspetti) => cambia({ aspetti })} />
      {staff ? <SceltaMister staff={staff} scelti={valore.mister} onChange={(mister) => cambia({ mister })} /> : null}

      {/* Stazioni e rotazione */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
        <div className="flex items-center gap-3">
          <Contatore valore={m} min={1} max={MAX_STAZIONI} onChange={cambiaM} nome="Stazioni" />
          <p className="text-xs text-slate-600">
            <b className="block text-sm text-slate-900">{m === 1 ? "Una stazione" : `${m} stazioni`}</b>
            {m === 1 ? "Tutti lavorano nello stesso spazio" : "I gruppi ruotano da una stazione all'altra"}
          </p>
        </div>
        {m > 1 ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-1.5">
              Cambio ogni
              <input
                type="number"
                min={1}
                max={120}
                value={valore.rotazione}
                onChange={(ev) => cambia({ rotazione: Math.max(1, Math.min(120, Number(ev.target.value) || 1)) })}
                className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1"
              />
              min
            </label>
            <span className={`text-xs ${durata && valore.rotazione * m !== durata ? "font-semibold text-amber-700" : "text-slate-500"}`}>
              Giro completo {valore.rotazione * m}&apos;{durata && valore.rotazione * m !== durata ? ` · la fase dura ${durata}'` : ""}
            </span>
          </div>
        ) : null}
        {m > 1 && ragazzi ? (
          quanti ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  {quanti} ragazzi in {m} gruppi (circa {perStazione} per stazione)
                </p>
                <button
                  type="button"
                  onClick={() => cambia({ gruppi: dividi(ragazzi, m).map((persone, i) => ({ nome: `Gruppo ${i + 1}`, persone })) })}
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  {valore.gruppi.length ? "Rifai i gruppi" : "Dividi in gruppi"}
                </button>
              </div>
              {valore.gruppi.length ? (
                <Smistamento
                  ragazzi={ragazzi}
                  gruppi={valore.gruppi.map((g, i) => ({ ...g, nome: `Gruppo ${i + 1} · parte da ${i + 1}` }))}
                  colori={[colore]}
                  onChange={(g) => cambia({ gruppi: g.map((x, i) => ({ ...x, nome: `Gruppo ${i + 1}` })) })}
                />
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Assegna prima i ragazzi a questo esercizio per dividerli in gruppi.</p>
          )
        ) : null}
      </div>

      {/* Stazione per stazione */}
      {m > 1 ? (
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {valore.stazioni.map((x, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setAttiva(i)}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-left text-xs ${i === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              <span className="block font-bold">{nomeStazione(i)}</span>
              <span className={`block max-w-[7rem] truncate ${i === k ? "text-slate-300" : "text-slate-500"}`}>{x.titolo || (x.area ? "" : "da disegnare")}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className={m > 1 ? "space-y-3 rounded-xl border-2 p-2.5" : "space-y-3"} style={m > 1 ? { borderColor: colore } : undefined}>
        {m > 1 ? (
          <input
            value={st.titolo}
            onChange={(ev) => cambiaStazione(k, { titolo: ev.target.value })}
            placeholder={`Cosa si fa nella ${nomeStazione(k).toLowerCase()} (es. Tiro in porta)`}
            className={classiInput}
            aria-label="Nome della stazione"
          />
        ) : null}

        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
          {TIPI_LAVORO.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => cambiaStazione(k, { tipo: t.id, composizione: [], jollyPersone: [] })}
              className={`rounded-lg px-1 py-1.5 text-center ${st.tipo === t.id ? "bg-white shadow-sm" : "text-slate-600"}`}
            >
              <span className="block text-xs font-bold">{t.nome}</span>
              <span className="block text-[10px] leading-tight text-slate-500">{t.aiuto}</span>
            </button>
          ))}
        </div>

        {st.tipo === "gruppi" ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-1.5">
              Ragazzi per gruppo
              <select
                value={st.perGruppo}
                onChange={(ev) => cambiaStazione(k, { perGruppo: Number(ev.target.value) })}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1"
              >
                {Array.from({ length: 11 }, (_, i) => i + 2).map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            {perStazione > 0 ? (
              <span className="text-xs text-slate-600">
                Con {perStazione} ragazzi: {Math.max(1, Math.floor(perStazione / st.perGruppo))} gruppi
                {perStazione % st.perGruppo && perStazione > st.perGruppo ? ` (${perStazione % st.perGruppo} in più da sistemare)` : ""}
              </span>
            ) : null}
          </div>
        ) : null}

        {st.tipo === "squadre" ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium text-slate-600">
                Squadre
                <select
                  value={st.squadre}
                  onChange={(ev) => cambiaStazione(k, { squadre: Number(ev.target.value), composizione: [], jollyPersone: [] })}
                  className={`${classiInput} mt-0.5`}
                >
                  {Array.from({ length: MAX_SQUADRE }, (_, i) => i + 1).map((x) => (
                    <option key={x} value={x}>
                      {x === 1 ? "1 squadra" : `${x} squadre`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Jolly
                <select
                  value={st.jolly}
                  onChange={(ev) => cambiaStazione(k, { jolly: Number(ev.target.value), composizione: [], jollyPersone: [] })}
                  className={`${classiInput} mt-0.5`}
                >
                  {Array.from({ length: MAX_JOLLY + 1 }, (_, i) => i).map((x) => (
                    <option key={x} value={x}>
                      {x === 0 ? "Nessuno" : x}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {perStazione > 0 ? (
              <p className="text-xs text-slate-600">
                Con {perStazione} ragazzi: {st.squadre === 1 ? "una squadra" : `${st.squadre} squadre`} da {Math.floor(Math.max(0, perStazione - st.jolly) / st.squadre)}
                {(perStazione - st.jolly) % st.squadre ? ` (qualcuna da ${Math.floor((perStazione - st.jolly) / st.squadre) + 1})` : ""}
                {st.jolly ? ` + ${st.jolly} jolly` : ""}
              </p>
            ) : null}
          </>
        ) : null}
        {m === 1 && ragazzi && quanti > 0 && st.tipo === "squadre" ? (
          <div className="space-y-1.5">
            <button type="button" onClick={faiSquadre} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">
              {st.composizione.length ? "Rifai le squadre" : "Fai le squadre"}
            </button>
            {st.composizione.length || st.jollyPersone.length ? (
              <Smistamento
                ragazzi={ragazzi}
                gruppi={gruppiSquadre(st)}
                colori={[...COLORI_SQUADRE.slice(0, st.squadre), "#f59e0b"]}
                onChange={(g) =>
                  cambiaStazione(k, {
                    composizione: g.slice(0, st.squadre),
                    jollyPersone: st.jolly ? g[st.squadre]?.persone.slice(0, st.jolly) ?? [] : [],
                  })
                }
              />
            ) : null}
          </div>
        ) : null}

        <EditorEsercizio
          key={k}
          valore={st}
          onChange={(d) => cambiaStazione(k, { campo: d.campo, area: d.area, elementi: d.elementi })}
          porzione={porzione}
          occupate={altre}
        />
      </div>

      <textarea
        value={valore.descrizione}
        onChange={(ev) => cambia({ descrizione: ev.target.value })}
        rows={3}
        placeholder="Descrizione: regole, varianti, punti chiave per il mister"
        className={classiInput}
        aria-label="Descrizione"
      />
      <Allegati
        societaId={societaId}
        cartella={cartella}
        link={valore.link ?? []}
        onLink={(link) => cambia({ link })}
        immagini={valore.immagini ?? []}
        onImmagini={(immagini) => cambia({ immagini })}
      />
    </div>
  );
}

// Chi segue il lavoro: uno o più dello staff, o altri nomi scritti a mano
function SceltaMister({ staff, scelti, onChange }: { staff: string[]; scelti: string[]; onChange: (l: string[]) => void }) {
  const [altro, setAltro] = useState("");
  const tutti = [...staff, ...scelti.filter((x) => !staff.includes(x))];
  const cambia = (nome: string) => onChange(scelti.includes(nome) ? scelti.filter((x) => x !== nome) : [...scelti, nome].slice(0, 8));
  function aggiungi() {
    const nome = altro.trim().slice(0, 80);
    if (nome && !scelti.includes(nome)) onChange([...scelti, nome].slice(0, 8));
    setAltro("");
  }
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-slate-600">Chi segue il lavoro {scelti.length ? `(${scelti.length})` : ""}</p>
      <div className="flex flex-wrap gap-1.5">
        {tutti.map((nome) => {
          const si = scelti.includes(nome);
          return (
            <button
              key={nome}
              type="button"
              onClick={() => cambia(nome)}
              aria-pressed={si}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${si ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              {si ? "✓ " : ""}
              {nome}
            </button>
          );
        })}
        <span className="flex items-center gap-1">
          <input
            value={altro}
            onChange={(ev) => setAltro(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter") {
                ev.preventDefault();
                aggiungi();
              }
            }}
            placeholder="Altro nome"
            className="w-28 rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-1 text-xs"
            aria-label="Aggiungi un altro nome"
          />
          {altro.trim() ? (
            <button type="button" onClick={aggiungi} className="rounded-full bg-slate-900 px-2 py-1 text-xs font-bold text-white">
              +
            </button>
          ) : null}
        </span>
      </div>
    </div>
  );
}

// Tipologia dell'esercizio (una sola, facoltativa)
function SceltaTipologia({ tipologie, scelta, onChange }: { tipologie: Categoria[]; scelta?: string; onChange: (id: string | undefined) => void }) {
  if (!tipologie.length) return null;
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-slate-600">Tipologia</p>
      <div className="flex flex-wrap gap-1.5">
        {tipologie.map((t) => {
          const si = t.id === scelta;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(si ? undefined : t.id)}
              aria-pressed={si}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${si ? "text-white" : "border-slate-300 bg-white text-slate-700"}`}
              style={si ? { backgroundColor: t.colore, borderColor: t.colore } : undefined}
            >
              {t.nome}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Aspetti su cui si lavora: tecnici, tattici, fisici (più d'uno)
function SceltaAspetti({ aspetti, scelti, onChange }: { aspetti: Categoria[]; scelti: string[]; onChange: (l: string[]) => void }) {
  const [aperto, setAperto] = useState(false);
  if (!aspetti.length) return null;
  const nomi = scelti.map((id) => aspetti.find((a) => a.id === id)).filter((a): a is Categoria => Boolean(a));
  const cambia = (id: string) => onChange(scelti.includes(id) ? scelti.filter((x) => x !== id) : [...scelti, id]);
  const colore = (g: Categoria["gruppo"]) => GRUPPI_ASPETTO.find((x) => x.id === g)?.colore ?? "#64748b";
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setAperto(!aperto)} className="flex w-full items-start gap-2 p-2.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-600">Su cosa si lavora {nomi.length ? `(${nomi.length})` : ""}</span>
          {nomi.length ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {nomi.map((a) => (
                <span key={a.id} className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ backgroundColor: colore(a.gruppo) }}>
                  {a.nome}
                </span>
              ))}
            </span>
          ) : (
            <span className="block text-sm text-slate-400">Aspetti tecnici, tattici e fisici</span>
          )}
        </span>
        <span className="text-xs font-bold text-emerald-700">{aperto ? "Chiudi" : nomi.length ? "Modifica" : "Scegli"}</span>
      </button>
      {aperto ? (
        <div className="space-y-2.5 border-t border-slate-100 p-2.5">
          {GRUPPI_ASPETTO.map((g) => {
            const voci = aspetti.filter((a) => a.gruppo === g.id && (!a.archiviata || scelti.includes(a.id)));
            if (!voci.length) return null;
            return (
              <div key={g.id}>
                <p className="mb-1 text-xs font-bold" style={{ color: g.colore }}>
                  {g.nome}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {voci.map((a) => {
                    const si = scelti.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => cambia(a.id)}
                        aria-pressed={si}
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${si ? "text-white" : "bg-white text-slate-700"}`}
                        style={si ? { backgroundColor: g.colore, borderColor: g.colore } : { borderColor: "#cbd5e1" }}
                      >
                        {si ? "✓ " : ""}
                        {a.nome}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
