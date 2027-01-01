"use client";

import { useRef, useState, type PointerEvent as EventoPuntatore, type ReactNode } from "react";
import { CampoCalcio, DisegniCampo } from "@/components/campo-calcio";
import { COLORI_DISEGNO, MAX_DISEGNI, STILI_FRECCIA, cellaDi, type Disegno, type Punto, type StileFreccia } from "@/lib/campo";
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
type Strumento = "giocatori" | "zona" | StileFreccia;

const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Lavagna tattica: il campo è il punto di partenza. Si sceglie il modulo,
// si spostano i giocatori (in generale e fase per fase) e in ogni fase si
// disegnano liberamente zone e frecce, scrivendo cosa significano. Le domande
// della classificazione restano come complemento facoltativo. Il profilo
// viaggia nel modulo come JSON nel campo "<prefisso>.json".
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
  const [strumento, setStrumento] = useState<Strumento>("giocatori");
  const [selezionato, setSelezionato] = useState<number | null>(null);
  const [trascinato, setTrascinato] = useState<number | null>(null);
  // Gesto in corso sul campo: dipingere una zona o tracciare una freccia
  const gesto = useRef<{ tipo: "zona"; indice: number; togli: boolean } | { tipo: "freccia"; da: Punto } | null>(null);
  const [anteprima, setAnteprima] = useState<{ da: Punto; a: Punto } | null>(null);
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

  // --- disegni della fase ---
  const disegni: Disegno[] = scheda === "modulo" ? [] : (p.disegni[scheda] ?? []);
  const selDisegno = selezionato !== null ? disegni[selezionato] : undefined;
  function impostaDisegni(f: (l: Disegno[]) => Disegno[]) {
    if (scheda === "modulo") return;
    const fase = scheda;
    setP((x) => {
      const nuovi = f(x.disegni[fase] ?? []);
      const d = { ...x.disegni };
      if (nuovi.length) d[fase] = nuovi;
      else delete d[fase];
      return { ...x, disegni: d };
    });
  }
  function modificaDisegno(i: number, campi: Partial<Disegno>) {
    impostaDisegni((l) => l.map((d, j) => (j === i ? ({ ...d, ...campi } as Disegno) : d)));
  }
  function togliDisegno(i: number) {
    impostaDisegni((l) => l.filter((_, j) => j !== i));
    setSelezionato(null);
  }
  const prossimoColore = () => {
    const usati = disegni.map((d) => d.colore);
    return COLORI_DISEGNO.findIndex((_, i) => !usati.includes(i)) >= 0 ? COLORI_DISEGNO.findIndex((_, i) => !usati.includes(i)) : disegni.length % COLORI_DISEGNO.length;
  };

  function inizioGesto(e: EventoPuntatore<HTMLDivElement>) {
    const pt = puntoInPercento(e);
    if (!pt || scheda === "modulo") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (strumento === "zona") {
      const c = cellaDi(pt);
      const sel = selezionato !== null ? disegni[selezionato] : null;
      if (sel && sel.tipo === "zona") {
        // si continua la zona selezionata; partendo da una sua casella si cancella
        const togli = sel.celle.includes(c);
        gesto.current = { tipo: "zona", indice: selezionato!, togli };
        pennello(c);
      } else {
        if (disegni.length >= MAX_DISEGNI) return;
        const indice = disegni.length;
        impostaDisegni((l) => [...l, { tipo: "zona", celle: [c], testo: "", colore: prossimoColore() }]);
        gesto.current = { tipo: "zona", indice, togli: false };
        setSelezionato(indice);
      }
    } else if (strumento !== "giocatori") {
      gesto.current = { tipo: "freccia", da: pt };
      setAnteprima({ da: pt, a: pt });
    }
  }
  function pennello(c: number) {
    const g = gesto.current;
    if (!g || g.tipo !== "zona") return;
    impostaDisegni((l) =>
      l.map((d, j) => {
        if (j !== g.indice || d.tipo !== "zona") return d;
        const celle = g.togli ? d.celle.filter((x) => x !== c) : d.celle.includes(c) ? d.celle : [...d.celle, c].sort((a, b) => a - b);
        return { ...d, celle };
      }),
    );
  }
  function muoviGesto(e: EventoPuntatore<HTMLDivElement>) {
    const g = gesto.current;
    const pt = puntoInPercento(e);
    if (!g || !pt) return;
    if (g.tipo === "zona") pennello(cellaDi(pt));
    else setAnteprima({ da: g.da, a: pt });
  }
  function fineGesto(e: EventoPuntatore<HTMLDivElement>) {
    const g = gesto.current;
    gesto.current = null;
    if (!g) return;
    if (g.tipo === "zona") {
      // una zona svuotata sparisce
      const d = (p.disegni[scheda as IdFase] ?? [])[g.indice];
      if (d && d.tipo === "zona" && d.celle.length === 0) togliDisegno(g.indice);
      return;
    }
    const pt = puntoInPercento(e) ?? g.da;
    setAnteprima(null);
    if (Math.hypot(pt.x - g.da.x, pt.y - g.da.y) < 4 || disegni.length >= MAX_DISEGNI || strumento === "giocatori" || strumento === "zona") return;
    const indice = disegni.length;
    impostaDisegni((l) => [...l, { tipo: "freccia", stile: strumento, da: g.da, a: pt, testo: "", colore: prossimoColore() }]);
    setSelezionato(indice);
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
    const x = Math.min(99, Math.max(1, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.min(99, Math.max(1, ((e.clientY - r.top) / r.height) * 100));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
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
    id === "modulo"
      ? Boolean(p.modulo)
      : Object.values(p.fasi[id]?.scelte ?? {}).some((v) => v.length) || Boolean(p.posizioni[id]) || Boolean(p.disegni[id]?.length);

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
                setSelezionato(null);
                if (s.id === "modulo") setStrumento("giocatori");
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

      {/* Strumenti: nelle fasi si disegna */}
      {scheda !== "modulo" ? (
        <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
          {(
            [
              { id: "giocatori", nome: "Giocatori", icona: <IconaGiocatore /> },
              { id: "zona", nome: "Zona", icona: <IconaZona /> },
              ...STILI_FRECCIA.map((x) => ({ id: x.id, nome: x.nome, icona: <IconaFreccia stile={x.id} /> })),
            ] as { id: Strumento; nome: string; icona: ReactNode }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStrumento(t.id);
                if (t.id === "zona" && selezionato !== null && disegni[selezionato]?.tipo !== "zona") setSelezionato(null);
              }}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold ${
                strumento === t.id ? "bg-white text-emerald-800 shadow" : "text-slate-600"
              }`}
            >
              {t.icona}
              {t.nome}
            </button>
          ))}
        </div>
      ) : null}

      {/* Il campo */}
      <div className="mx-auto w-full max-w-sm">
        <div
          ref={campo}
          className="relative touch-none select-none"
          onPointerDown={strumento !== "giocatori" ? inizioGesto : undefined}
          onPointerMove={strumento !== "giocatori" ? muoviGesto : undefined}
          onPointerUp={strumento !== "giocatori" ? fineGesto : undefined}
          onPointerCancel={() => {
            gesto.current = null;
            setAnteprima(null);
          }}
        >
          <CampoCalcio className="w-full">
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
                  if (strumento !== "giocatori") return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTrascinato(i);
                }}
                onPointerMove={(e) => {
                  if (trascinato !== i) return;
                  const pt = puntoInPercento(e);
                  if (pt) sposta(i, pt.x, pt.y);
                }}
                onPointerUp={() => setTrascinato(null)}
                className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[10px] font-black shadow ${
                  strumento === "giocatori" ? "cursor-grab" : "pointer-events-none opacity-80"
                } ${trascinato === i ? "scale-110 border-amber-300 bg-amber-300 text-slate-900" : "border-white bg-white text-emerald-800"}`}
              >
                {q.sigla}
              </span>
            ))}
            <DisegniCampo
              disegni={anteprima && strumento !== "giocatori" && strumento !== "zona"
                ? [...disegni, { tipo: "freccia", stile: strumento, da: anteprima.da, a: anteprima.a, testo: "", colore: prossimoColore() }]
                : disegni}
              selezionato={selezionato}
              griglia={strumento === "zona"}
              onSeleziona={strumento === "giocatori" ? (i) => setSelezionato((x) => (x === i ? null : i)) : undefined}
            />
            {posti.length === 0 && disegni.length === 0 ? (
              <span className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-xl bg-black/40 p-3 text-center text-xs font-semibold text-white">
                {scheda === "modulo" ? "Scegli un modulo per mettere i giocatori in campo" : "Disegna sul campo: scegli Zona o una freccia qui sopra"}
              </span>
            ) : null}
            <span className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-bold text-white/80">▲ attacca</span>
          </CampoCalcio>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            {strumento === "giocatori"
              ? "Trascina i giocatori"
              : strumento === "zona"
                ? selDisegno?.tipo === "zona"
                  ? "Passa il dito per allargare la zona " + (selezionato! + 1) + "; partendo da dentro la cancelli"
                  : "Passa il dito sul campo per dipingere una zona"
                : "Trascina dal punto di partenza a quello di arrivo"}
            {avvPosti.length ? (
              <span className="ml-2 whitespace-nowrap">
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-slate-900/70 align-middle" />
                avversario
              </span>
            ) : null}
          </span>
          {strumento === "giocatori" && posti.length ? (
            <button
              type="button"
              onClick={ripristina}
              disabled={!modificate}
              title={scheda === "modulo" ? `Rimette i giocatori come nel ${p.modulo} standard` : "Rimette i giocatori come nella scheda Modulo"}
              className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-bold text-slate-700 disabled:opacity-40"
            >
              <span aria-hidden>↺</span> Ripristina
            </button>
          ) : null}
          {strumento === "zona" && selDisegno?.tipo === "zona" ? (
            <button type="button" onClick={() => setSelezionato(null)} className="shrink-0 font-semibold text-emerald-700">
              + Nuova zona
            </button>
          ) : null}
        </div>
      </div>

      {/* Disegni della fase: numero, cosa significa, colore */}
      {scheda !== "modulo" && disegni.length ? (
        <ol className="space-y-2">
          {disegni.map((d, i) => {
            const attivo = selezionato === i;
            return (
              <li
                key={i}
                className={`rounded-2xl border bg-white p-2.5 ${attivo ? "border-emerald-600 ring-2 ring-emerald-600/20" : "border-slate-200"}`}
                onFocus={() => setSelezionato(i)}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelezionato((x) => (x === i ? null : i))}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white"
                    style={{ boxShadow: `inset 0 0 0 2.5px ${COLORI_DISEGNO[d.colore]}` }}
                    aria-label={`Disegno ${i + 1}`}
                  >
                    {i + 1}
                  </button>
                  <input
                    value={d.testo}
                    onChange={(e) => modificaDisegno(i, { testo: e.target.value })}
                    placeholder={d.tipo === "zona" ? "Cosa succede in questa zona?" : "Chi, cosa, quando?"}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                  <button type="button" onClick={() => togliDisegno(i)} className="h-8 w-8 shrink-0 rounded-lg border border-red-200 text-sm font-bold text-red-700" aria-label="Togli">
                    ✕
                  </button>
                </div>
                {attivo ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9">
                    {COLORI_DISEGNO.map((c, k) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => modificaDisegno(i, { colore: k })}
                        className={`h-6 w-6 rounded-full ${d.colore === k ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
                        style={{ backgroundColor: c }}
                        aria-label={`Colore ${k + 1}`}
                      />
                    ))}
                    {d.tipo === "freccia" ? (
                      <select
                        value={d.stile}
                        onChange={(e) => modificaDisegno(i, { stile: e.target.value as StileFreccia })}
                        className="ml-auto rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        aria-label="Tipo di freccia"
                      >
                        {STILI_FRECCIA.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.nome}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStrumento("zona")}
                        className="ml-auto text-xs font-semibold text-emerald-700"
                      >
                        Ridisegna la zona
                      </button>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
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
        <div className="space-y-3">
          <textarea
            value={p.fasi[scheda]?.note ?? ""}
            onChange={(e) => notaFase(e.target.value)}
            rows={2}
            placeholder="Note della fase (giocatori chiave, dettagli…)"
            className={classiInput}
          />
          {domande.length ? (
          <details className="rounded-2xl border border-slate-200 bg-white p-3">
            <summary className="cursor-pointer text-sm font-bold">
              Domande rapide <span className="font-normal text-slate-500">· facoltative</span>
              {domande.some((d) => scelteDi(scheda, d.id).length) ? (
                <span className="ml-1 text-xs font-semibold text-emerald-700">
                  {domande.filter((d) => scelteDi(scheda, d.id).length).length} risposte
                </span>
              ) : null}
            </summary>
          <div className="mt-3 space-y-4">
          {domande.map((d) => {
            const scelti = scelteDi(scheda, d.id);
            const voci = d.opzioni.filter((o) => !o.archiviata || scelti.includes(o.id));
            return (
              <div key={d.id}>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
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
                          scelta ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"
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
          </div>
          </details>
          ) : null}
        </div>
      )}
    </div>
  );
}

function IconaGiocatore() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
      <circle cx="10" cy="10" r="6" fill="currentColor" fillOpacity={0.15} stroke="currentColor" strokeWidth={2} />
    </svg>
  );
}
function IconaZona() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
      <rect x="3" y="3" width="6" height="6" fill="currentColor" fillOpacity={0.5} />
      <rect x="9" y="3" width="6" height="6" fill="currentColor" fillOpacity={0.5} />
      <rect x="9" y="9" width="6" height="6" fill="currentColor" fillOpacity={0.5} />
    </svg>
  );
}
function IconaFreccia({ stile }: { stile: StileFreccia }) {
  const d = stile === "conduzione" ? "M3 15 L5 12 L7 13 L9 10 L11 11 L13 8" : "M3 16 L13 7";
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
      <path d={d} stroke="currentColor" strokeWidth={2} fill="none" strokeLinecap="round" strokeDasharray={stile === "movimento" ? "2.5 2" : undefined} />
      <polygon points="17,4 11,5.5 15.5,10" fill="currentColor" />
    </svg>
  );
}
