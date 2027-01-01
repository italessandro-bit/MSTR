"use client";

import { useRef, useState, type PointerEvent as EventoPuntatore } from "react";
import { CampoCalcio, ZoneCampo } from "@/components/campo-calcio";
import { COLONNE } from "@/lib/campo";
import {
  FASI,
  MAX_ALTERNATIVE,
  ORDINE_FASI,
  type Catalogo,
  type Dimensione,
  type IdFase,
  type Posizione,
  type Profilo,
} from "@/lib/piano-gara";

type ModuloDisponibile = { nome: string; posti: Posizione[] };
type Scheda = "modulo" | IdFase;

// Un colore per domanda (zona sul campo, pallino della legenda, pulsante scelto)
const TINTE = [
  { zona: "bg-amber-300/65", punto: "bg-amber-300", scelto: "border-amber-400 bg-amber-300 text-slate-900" },
  { zona: "bg-sky-300/65", punto: "bg-sky-300", scelto: "border-sky-400 bg-sky-300 text-slate-900" },
  { zona: "bg-rose-400/65", punto: "bg-rose-400", scelto: "border-rose-500 bg-rose-400 text-white" },
  { zona: "bg-violet-400/65", punto: "bg-violet-400", scelto: "border-violet-500 bg-violet-400 text-white" },
  { zona: "bg-lime-300/65", punto: "bg-lime-300", scelto: "border-lime-400 bg-lime-300 text-slate-900" },
  { zona: "bg-orange-400/65", punto: "bg-orange-400", scelto: "border-orange-500 bg-orange-400 text-white" },
];
const RIGHE_NOME = ["area avversaria", "trequarti offensiva", "metà campo offensiva", "metà campo difensiva", "trequarti difensiva", "propria area"];
const COLONNE_NOME = ["fascia sinistra", "mezzo spazio sinistro", "centro", "mezzo spazio destro", "fascia destra"];

const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Lavagna tattica: il campo è il punto di partenza. Si sceglie il modulo,
// si spostano i giocatori (in generale e fase per fase), si toccano le zone
// per rispondere alle domande della classificazione. Il profilo viaggia nel
// modulo come JSON nel campo "<prefisso>.json".
export function LavagnaTattica({
  prefisso,
  iniziale,
  catalogo,
  moduli,
  contromosse = false,
  avversario,
}: {
  avversario?: Profilo; // mostrato in trasparenza sul campo, di fronte a noi
  prefisso: string;
  iniziale: Profilo;
  catalogo: Catalogo;
  moduli: ModuloDisponibile[];
  contromosse?: boolean;
}) {
  const [p, setP] = useState<Profilo>(iniziale);
  const [scheda, setScheda] = useState<Scheda>("modulo");
  const [cella, setCella] = useState<number | null>(null);
  const [trascinato, setTrascinato] = useState<number | null>(null);
  const campo = useRef<HTMLDivElement>(null);

  const attiva = (d: Dimensione) => !d.archiviata;
  const domande = scheda === "modulo" ? [] : catalogo.filter((d) => d.fase === scheda && attiva(d));
  const condizioni = catalogo.find((d) => d.fase === "condizioni" && attiva(d));
  const elencoModuli = p.modulo && !moduli.some((m) => m.nome === p.modulo) ? [{ nome: p.modulo, posti: [] }, ...moduli] : moduli;
  const postiModulo = moduli.find((m) => m.nome === p.modulo)?.posti ?? [];
  const base = p.posizioni.base ?? postiModulo;
  const posti = scheda === "modulo" ? base : (p.posizioni[scheda] ?? base);
  // Avversario di fronte: nelle nostre fasi con la palla lui difende, e viceversa
  const avvPosti = (() => {
    if (!avversario) return [];
    const suoBase = avversario.posizioni.base ?? moduli.find((m) => m.nome === avversario.modulo)?.posti ?? [];
    const fronte: Partial<Record<Scheda, IdFase>> = {
      costruzione: "difesa",
      sviluppo: "difesa",
      conclusione: "difesa",
      difesa: "sviluppo",
      transizione_offensiva: "transizione_difensiva",
      transizione_difensiva: "transizione_offensiva",
    };
    const f = fronte[scheda];
    const l = (f && avversario.posizioni[f]) || suoBase;
    return l.map((q) => ({ ...q, x: 100 - q.x, y: 100 - q.y }));
  })();
  const modificate = scheda === "modulo" ? Boolean(p.posizioni.base) : Boolean(p.posizioni[scheda]);

  // --- scelte ---
  const scelteDi = (f: IdFase, d: string) => p.fasi[f]?.scelte[d] ?? [];
  function scegli(d: Dimensione, oid: string) {
    if (scheda === "modulo") return;
    const f = scheda;
    setP((x) => {
      const fase = x.fasi[f] ?? { scelte: {}, note: "" };
      const prima = fase.scelte[d.id] ?? [];
      const dopo = d.multipla ? (prima.includes(oid) ? prima.filter((y) => y !== oid) : [...prima, oid]) : prima[0] === oid || !oid ? [] : [oid];
      return { ...x, fasi: { ...x.fasi, [f]: { ...fase, scelte: { ...fase.scelte, [d.id]: dopo } } } };
    });
  }
  function notaFase(testo: string) {
    if (scheda === "modulo") return;
    const f = scheda;
    setP((x) => ({ ...x, fasi: { ...x.fasi, [f]: { scelte: x.fasi[f]?.scelte ?? {}, note: testo } } }));
  }

  // --- modulo e posizioni ---
  function cambiaModulo(nome: string) {
    // Cambiando modulo le posizioni personalizzate ripartono da quello nuovo
    setP((x) => ({ ...x, modulo: nome || null, posizioni: {} }));
  }
  function sposta(i: number, xPerc: number, yPerc: number) {
    const chiave = scheda === "modulo" ? "base" : scheda;
    setP((x) => {
      const partenza = (chiave === "base" ? x.posizioni.base : x.posizioni[chiave]) ?? (x.posizioni.base ?? postiModulo);
      const nuovi = partenza.map((q, j) => (j === i ? { ...q, x: xPerc, y: yPerc } : q));
      return { ...x, posizioni: { ...x.posizioni, [chiave]: nuovi } };
    });
  }
  function ripristina() {
    const chiave = scheda === "modulo" ? "base" : scheda;
    setP((x) => {
      const posizioni = { ...x.posizioni };
      delete posizioni[chiave];
      return { ...x, posizioni };
    });
  }
  function puntoInPercento(e: EventoPuntatore) {
    const r = campo.current?.getBoundingClientRect();
    if (!r) return null;
    const x = Math.min(97, Math.max(3, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.min(97, Math.max(3, ((e.clientY - r.top) / r.height) * 100));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }

  // --- zone colorate della scheda ---
  const zonate = domande.filter((d) => d.opzioni.some((o) => o.zone.length));
  const colori: Record<number, string>[] = zonate.map((d, i) => {
    const c: Record<number, string> = {};
    if (scheda === "modulo") return c;
    for (const oid of scelteDi(scheda, d.id)) for (const z of d.opzioni.find((o) => o.id === oid)?.zone ?? []) c[z] = TINTE[i % TINTE.length].zona;
    return c;
  });
  const candidati =
    cella === null ? [] : zonate.flatMap((d, i) => d.opzioni.filter((o) => attivaO(o) && o.zone.includes(cella)).map((o) => ({ d, o, tinta: TINTE[i % TINTE.length] })));
  function attivaO(o: { archiviata: boolean }) {
    return !o.archiviata;
  }

  const schede: { id: Scheda; testo: string; gruppo?: string }[] = [
    { id: "modulo", testo: "Modulo" },
    ...ORDINE_FASI.map((id) => {
      const f = FASI.find((x) => x.id === id)!;
      return { id, testo: f.titolo, gruppo: f.gruppo };
    }),
  ];
  const fase = scheda === "modulo" ? null : FASI.find((f) => f.id === scheda)!;
  const compilata = (id: Scheda) =>
    id === "modulo" ? Boolean(p.modulo) : Object.values(p.fasi[id]?.scelte ?? {}).some((v) => v.length) || Boolean(p.posizioni[id]);

  return (
    <div className="space-y-3">
      <input type="hidden" name={`${prefisso}.json`} value={JSON.stringify(p)} />

      {/* Schede: modulo e fasi */}
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="flex w-max gap-1.5 pb-1">
          {schede.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setScheda(s.id);
                setCella(null);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                scheda === s.id
                  ? s.gruppo === "Senza palla"
                    ? "border-slate-800 bg-slate-800 text-white"
                    : "border-emerald-700 bg-emerald-700 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {s.testo}
              {compilata(s.id) ? <span className={`ml-1 ${scheda === s.id ? "text-white/70" : "text-emerald-600"}`}>●</span> : null}
            </button>
          ))}
        </div>
      </div>
      {fase ? (
        <p className="text-xs text-slate-600">
          <b>{fase.gruppo}.</b> {fase.spiegazione}
        </p>
      ) : (
        <p className="text-xs text-slate-600">Scegli il modulo e sistema i giocatori trascinandoli. Nelle fasi potrai spostarli di nuovo.</p>
      )}

      {/* Il campo */}
      <div className="mx-auto w-full max-w-sm">
        <div ref={campo} className="relative touch-none select-none">
          <CampoCalcio className="w-full">
            {colori.map((c, i) => (
              <ZoneCampo key={i} colori={c} />
            ))}
            {scheda !== "modulo" ? (
              <ZoneCampo
                colori={cella !== null ? { [cella]: "ring-2 ring-inset ring-white" } : {}}
                onTocca={(c) => setCella((x) => (x === c ? null : c))}
              />
            ) : null}
            {avvPosti.map((q, i) => (
              <span
                key={`a${i}`}
                style={{ left: `${q.x}%`, top: `${q.y}%` }}
                className="pointer-events-none absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/70 text-[8px] font-bold text-white/90"
              >
                {q.sigla}
              </span>
            ))}
            {posti.map((q, i) => (
              <span
                key={i}
                style={{ left: `${q.x}%`, top: `${q.y}%` }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTrascinato(i);
                }}
                onPointerMove={(e) => {
                  if (trascinato !== i) return;
                  const pt = puntoInPercento(e);
                  if (pt) sposta(i, pt.x, pt.y);
                }}
                onPointerUp={() => setTrascinato(null)}
                className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 text-[10px] font-black shadow ${
                  trascinato === i ? "scale-110 border-amber-300 bg-amber-300 text-slate-900" : "border-white bg-white text-emerald-800"
                }`}
              >
                {q.sigla}
              </span>
            ))}
            {posti.length === 0 ? (
              <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-xl bg-black/40 p-3 text-center text-xs font-semibold text-white">
                Scegli un modulo per mettere i giocatori in campo
              </span>
            ) : null}
            <span className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-bold text-white/80">▲ attacca</span>
          </CampoCalcio>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            {scheda === "modulo" ? "Trascina i giocatori" : "Trascina i giocatori · tocca una zona"}
            {avvPosti.length ? (
              <span className="ml-2 whitespace-nowrap">
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-slate-900/70 align-middle" />
                avversario
              </span>
            ) : null}
          </span>
          {modificate ? (
            <button type="button" onClick={ripristina} className="font-semibold text-emerald-700">
              {scheda === "modulo" ? "Posizioni del modulo" : "Come nel modulo"}
            </button>
          ) : null}
        </div>
      </div>

      {/* Zona toccata: le risposte che la riguardano */}
      {scheda !== "modulo" && cella !== null ? (
        <div className="rounded-2xl border border-slate-300 bg-white p-3">
          <p className="mb-2 text-xs font-bold text-slate-600">
            Zona: {COLONNE_NOME[cella % COLONNE]}, {RIGHE_NOME[Math.floor(cella / COLONNE)]}
          </p>
          {candidati.length ? (
            <div className="space-y-2">
              {candidati.map(({ d, o, tinta }) => {
                const scelta = scelteDi(scheda, d.id).includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => scegli(d, o.id)}
                    className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${scelta ? tinta.scelto : "border-slate-200 bg-white"}`}
                  >
                    <span className={`h-3 w-3 shrink-0 rounded-sm ${tinta.punto}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] opacity-70">{d.nome}</span>
                      <span className="block font-semibold">{o.testo}</span>
                    </span>
                    <span className="text-xs font-bold">{scelta ? "✓" : "+"}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Nessuna risposta di questa fase riguarda questa zona.</p>
          )}
        </div>
      ) : null}

      {/* Scheda Modulo: modulo, SE, note */}
      {scheda === "modulo" ? (
        <div className="space-y-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Modulo</span>
            <select value={p.modulo ?? ""} onChange={(e) => cambiaModulo(e.target.value)} className={`${classiInput} mt-1`}>
              <option value="">Non so</option>
              {elencoModuli.map((m) => (
                <option key={m.nome} value={m.nome}>
                  {m.nome}
                </option>
              ))}
            </select>
          </label>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Moduli alternativi: SE…</p>
            <div className="space-y-2">
              {Array.from({ length: MAX_ALTERNATIVE }, (_, i) => {
                const a = p.alternative[i] ?? { modulo: "", quando: null, nota: "", contromossa: "" };
                const aggiorna = (campi: Partial<typeof a>) =>
                  setP((x) => {
                    const alt = [...x.alternative];
                    while (alt.length <= i) alt.push({ modulo: "", quando: null, nota: "" });
                    alt[i] = { ...alt[i], ...campi };
                    return { ...x, alternative: alt.filter((y, j) => y.modulo || j < i || j === i) };
                  });
                return (
                  <div key={i} className="space-y-2 rounded-xl bg-slate-50 p-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <select value={a.quando ?? ""} onChange={(e) => aggiorna({ quando: e.target.value || null })} className={classiInput} aria-label="Quando">
                        <option value="">Quando…</option>
                        {condizioni?.opzioni
                          .filter((o) => !o.archiviata || o.id === a.quando)
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.testo}
                            </option>
                          ))}
                      </select>
                      <select value={a.modulo} onChange={(e) => aggiorna({ modulo: e.target.value })} className={classiInput} aria-label="Modulo alternativo">
                        <option value="">passa a…</option>
                        {elencoModuli.map((m) => (
                          <option key={m.nome} value={m.nome}>
                            {m.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input value={a.nota} onChange={(e) => aggiorna({ nota: e.target.value })} placeholder="Nota (facoltativa)" className={classiInput} />
                    {contromosse ? (
                      <input
                        value={a.contromossa ?? ""}
                        onChange={(e) => aggiorna({ contromossa: e.target.value })}
                        placeholder="Allora noi… (contromossa)"
                        className={`${classiInput} border-emerald-300 bg-emerald-50/50`}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
          <textarea value={p.note} onChange={(e) => setP((x) => ({ ...x, note: e.target.value }))} rows={2} placeholder="Note generali" className={classiInput} />
        </div>
      ) : (
        <div className="space-y-4">
          {domande.map((d) => {
            const iz = zonate.indexOf(d);
            const tinta = iz >= 0 ? TINTE[iz % TINTE.length] : null;
            const scelti = scelteDi(scheda, d.id);
            const voci = d.opzioni.filter((o) => !o.archiviata || scelti.includes(o.id));
            return (
              <div key={d.id}>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                  {tinta ? <span className={`h-2.5 w-2.5 rounded-sm ${tinta.punto}`} /> : null}
                  {d.nome}
                  {d.multipla ? <span className="font-normal normal-case text-slate-400">· anche più di una</span> : null}
                </p>
                {d.aiuto ? <p className="text-xs text-slate-500">{d.aiuto}</p> : null}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {voci.map((o) => {
                    const scelta = scelti.includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => scegli(d, o.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          scelta ? (tinta ? tinta.scelto : "border-emerald-700 bg-emerald-700 text-white") : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        {o.testo}
                        {o.archiviata ? " (tolta)" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {domande.length === 0 ? <p className="text-sm text-slate-500">Nessuna domanda per questa fase.</p> : null}
          <textarea
            value={p.fasi[scheda]?.note ?? ""}
            onChange={(e) => notaFase(e.target.value)}
            rows={2}
            placeholder="Note (giocatori chiave, dettagli…)"
            className={classiInput}
          />
        </div>
      )}
    </div>
  );
}
