"use client";

import { IconaPreparatore } from "@/components/icone-sport";
import { useRef, useState, type PointerEvent as EventoPuntatore, type ReactNode } from "react";
import { CampoMetri, NostraParte, PartiCampo, ZoneOccupate, unitaVista } from "@/components/campo-metri";
import { NESSUNA_SCELTA, parteSotto, SceltaParteCampo, statoScelta, type SceltaParte } from "@/components/scelta-parte";
import {
  COLORE_ASSENTE,
  COLORE_PRESENTE,
  MAX_ZONE,
  PRESENZE,
  situazionePreparatore,
  type StaffPreparatori,
  TIPI_PREPARATORE,
  haZone,
  type Dove,
  type Preparatore,
  type Preparatori,
  type Presenza,
  type TipoPreparatore,
  type ZonaPreparatore,
} from "@/lib/preparatore";
import { arrotonda, minutiTra, misuraTesto, orarioDopo, type Misure, type Rettangolo } from "@/lib/seduta";

type Modo = "parte" | TipoPreparatore;

// Campo di un allenamento (o di un giorno della settimana tipo): la nostra
// parte e i preparatori. Le zone di un preparatore si possono segnare solo
// se il preparatore c'è. Tutto controllato dal genitore.
export function PannelloCampo({
  misure: m,
  porzione,
  scelta = NESSUNA_SCELTA,
  onPorzione,
  preparatori,
  onPreparatori,
  ora,
  fine,
  sottoRiga,
  assenti,
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  sottoRiga?: (t: TipoPreparatore) => ReactNode; // es. chi è, assente, sostituto
  assenti?: Partial<Record<TipoPreparatore, boolean>>; // icona rossa
  scelta?: SceltaParte; // configurazione del campo e parte, se la porzione viene da lì
  onPorzione?: (r: Rettangolo | null, scelta: SceltaParte) => void; // assente = parte non modificabile qui
  preparatori: Preparatori;
  onPreparatori: (p: Preparatori) => void;
  ora: string;
  fine: string;
}) {
  // Preparatori con zone da segnare (presenti e, se serve, nella nostra parte)
  const presenti = TIPI_PREPARATORE.filter((t) => haZone(t.id, preparatori[t.id]));
  const [modoScelto, setModo] = useState<Modo>(onPorzione ? "parte" : (presenti[0]?.id ?? "atletico"));
  // Un preparatore assente non ha zone: si torna alla nostra parte
  const ripiego: Modo = onPorzione ? "parte" : (presenti[0]?.id ?? "parte");
  const modo: Modo =
    modoScelto === "parte" ? (onPorzione ? "parte" : ripiego) : presenti.some((t) => t.id === modoScelto) ? modoScelto : ripiego;
  const [sel, setSel] = useState<Record<TipoPreparatore, number>>({ atletico: 0, portieri: 0 });
  // Zone messe da parte quando il preparatore passa a "no": tornano se si rimette "sì"
  const messeDaParte = useRef<Partial<Record<TipoPreparatore, ZonaPreparatore[]>>>({});

  const [manuale, setManuale] = useState(false);
  const { conf } = statoScelta(m, porzione, scelta, manuale);
  const durata = Math.max(0, minutiTra(ora, fine) ?? 0);
  const intero = { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const nostra = porzione ?? intero;
  const u = unitaVista(intero);

  function cambiaPresenza(t: TipoPreparatore, presenza: Presenza) {
    const attuale = preparatori[t];
    let zone = attuale.zone;
    if (presenza !== "si" && attuale.zone.length) {
      messeDaParte.current[t] = attuale.zone;
      zone = [];
    } else if (presenza === "si" && !zone.length) {
      zone = messeDaParte.current[t] ?? [];
    }
    const dove = presenza === "si" ? attuale.dove : undefined;
    onPreparatori({ ...preparatori, [t]: { presenza, zone: haZone(t, { presenza, zone, dove }) ? zone : [], ...(dove ? { dove } : {}) } });
    if (presenza === "si") setModo(t);
  }
  function cambiaDove(t: TipoPreparatore, dove: Dove | undefined) {
    const attuale = preparatori[t];
    let zone = attuale.zone;
    if (dove !== "dentro" && zone.length) {
      messeDaParte.current[t] = zone;
      zone = [];
    } else if (dove === "dentro" && !zone.length) {
      zone = messeDaParte.current[t] ?? [];
    }
    onPreparatori({ ...preparatori, [t]: { presenza: attuale.presenza, zone, ...(dove ? { dove } : {}) } });
    if (dove === "dentro") setModo(t);
  }
  function cambiaZone(t: TipoPreparatore, zone: ZonaPreparatore[]) {
    onPreparatori({ ...preparatori, [t]: { ...preparatori[t], zone } });
  }

  // Disegno trascinando sul campo
  const svg = useRef<SVGSVGElement>(null);
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  function punto(e: EventoPuntatore) {
    const ctm = svg.current?.getScreenCTM();
    if (!svg.current || !ctm) return null;
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const q = pt.matrixTransform(ctm.inverse());
    return { x: Math.min(m.larghezza, Math.max(0, q.x)), y: Math.min(m.lunghezza, Math.max(0, q.y)) };
  }
  function fineDisegno() {
    inizio.current = null;
    // Chi interessa solo nella nostra parte si disegna dentro la nostra parte
    const limite = modo !== "parte" && TIPI_PREPARATORE.find((t) => t.id === modo)?.soloNostraParte ? nostra : intero;
    const b = bozza ? intersezione(bozza, limite) : null;
    if (modo === "parte" && conf && bozza && (bozza.w < 2 || bozza.h < 2)) {
      // tocco sul campo: si sceglie la parte della configurazione
      const i = parteSotto(conf, bozza);
      if (i !== null) onPorzione?.(arrotonda(conf.parti[i].area, m), { configurazione: conf.id, parte: i });
    } else if (b && b.w >= 2 && b.h >= 2) {
      const r = arrotonda(b, m);
      if (modo === "parte") {
        // disegnata a mano
        setManuale(true);
        onPorzione?.(r, NESSUNA_SCELTA);
      }
      else {
        const zone = preparatori[modo].zone;
        const i = Math.min(sel[modo], zone.length);
        const nuova = { area: r, da: zone[i]?.da ?? null, a: zone[i]?.a ?? null };
        cambiaZone(modo, i < zone.length ? zone.map((z, j) => (j === i ? nuova : z)) : [...zone, nuova]);
        setSel({ ...sel, [modo]: i });
      }
    }
    setBozza(null);
  }

  const tipoModo = TIPI_PREPARATORE.find((t) => t.id === modo);
  const coloreBozza = tipoModo?.colore ?? "#fde047";
  const tabs: { id: Modo; nome: string; colore: string }[] = [
    ...(onPorzione ? [{ id: "parte" as Modo, nome: "Nostra parte", colore: "#eab308" }] : []),
    ...presenti.map((t) => ({ id: t.id as Modo, nome: t.breve, colore: t.colore })),
  ];

  return (
    <div className="space-y-3">
      {/* Preparatori: ci sono? */}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {TIPI_PREPARATORE.map((t) => (
          <div key={t.id} className="px-3 py-2">
          <div className="flex items-center gap-2">
            <IconaPreparatore
              tipo={t.id}
              colore={preparatori[t.id].presenza !== "si" ? "#94a3b8" : assenti?.[t.id] ? COLORE_ASSENTE : COLORE_PRESENTE}
              className="h-5 w-5"
            />
            <span className="min-w-0 flex-1 text-sm font-medium text-slate-800">{t.nome}</span>
            <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-slate-100 p-0.5 text-xs font-bold">
              {PRESENZE.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => cambiaPresenza(t.id, x.id)}
                  className={`min-w-9 rounded-md px-2 py-1.5 ${
                    preparatori[t.id].presenza === x.id
                      ? x.id === "si"
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500"
                  }`}
                  aria-label={`${t.nome}: ${x.id === "da_definire" ? "da definire" : x.nome}`}
                >
                  {x.nome}
                </button>
              ))}
            </div>
          </div>
          {t.soloNostraParte && preparatori[t.id].presenza === "si" ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-4.5">
              {(
                [
                  { id: "fuori", nome: "Fuori dalla nostra parte" },
                  { id: "dentro", nome: "Nella nostra parte" },
                  { id: undefined, nome: "?" },
                ] as { id: Dove | undefined; nome: string }[]
              ).map((d) => (
                <Chip key={d.nome} attivo={preparatori[t.id].dove === d.id} onClick={() => cambiaDove(t.id, d.id)}>
                  {d.nome}
                </Chip>
              ))}
            </div>
          ) : null}
          {sottoRiga && preparatori[t.id].presenza === "si" ? sottoRiga(t.id) : null}
          </div>
        ))}
      </div>

      {tabs.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          {tabs.length > 1 ? (
            <div className="mb-2 flex gap-1 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModo(t.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                    modo === t.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  {t.id === "parte" ? (
                    <span className="h-2 w-2 rounded-full" style={{ background: t.colore }} />
                  ) : (
                    <IconaPreparatore tipo={t.id as TipoPreparatore} colore="currentColor" className="h-4 w-4" />
                  )}
                  {t.nome}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mx-auto w-full max-w-[15rem]">
            <CampoMetri
          mostraConfini
              misure={m}
              svgRef={svg}
              className="w-full rounded-xl"
              onPointerDown={(e) => {
                const q = punto(e);
                if (!q) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                inizio.current = q;
                setBozza({ ...q, w: 0, h: 0 });
              }}
              onPointerMove={(e) => {
                const a = inizio.current;
                const q = punto(e);
                if (!a || !q) return;
                setBozza({ x: Math.min(a.x, q.x), y: Math.min(a.y, q.y), w: Math.abs(q.x - a.x), h: Math.abs(q.y - a.y) });
              }}
              onPointerUp={fineDisegno}
              onPointerCancel={() => {
                inizio.current = null;
                setBozza(null);
              }}
            >
              {porzione && !(bozza && modo === "parte") ? <NostraParte porzione={porzione} misure={m} u={u} /> : null}
              {conf && modo === "parte" && !bozza ? <PartiCampo parti={conf.parti} u={u} evidenzia={scelta.parte} /> : null}
              {presenti.map((t) => {
                const scelta = preparatori[t.id].zone[sel[t.id]]?.area;
                return (
                  <g key={t.id} opacity={modo === "parte" || modo === t.id ? 1 : 0.45}>
                    <ZoneOccupate
                      u={u}
                      zone={preparatori[t.id].zone.flatMap((z, i) =>
                        z.area && !(bozza && modo === t.id && i === sel[t.id]) ? [{ area: z.area, colore: t.colore, n: i + 1 }] : [],
                      )}
                    />
                    {modo === t.id && scelta && !bozza ? (
                      <rect
                        x={scelta.x}
                        y={scelta.y}
                        width={scelta.w}
                        height={scelta.h}
                        fill="none"
                        stroke="white"
                        strokeWidth={u * 0.3}
                        strokeDasharray={`${u} ${u * 0.6}`}
                        pointerEvents="none"
                      />
                    ) : null}
                  </g>
                );
              })}
              {bozza ? (
                <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill={coloreBozza} fillOpacity={0.3} stroke={coloreBozza} strokeWidth={u * 0.3} />
              ) : null}
            </CampoMetri>
          </div>
          <p className="mt-1 text-center text-[11px] text-slate-500">
            {porzione ? (
              <>
                <span className="mr-1 inline-block h-2 w-2 rounded-sm border-2 border-yellow-300 align-middle" />
                Nostra parte {misuraTesto(porzione)}
              </>
            ) : (
              "Usiamo tutto il campo"
            )}
            {" · "}
            {modo === "parte" ? (conf ? "tocca una parte per sceglierla, trascina per disegnarla a mano" : "trascina per disegnarla") : `trascina per segnare dove lavora il preparatore ${tipoModo?.breve.toLowerCase()}`}
          </p>

          {modo === "parte" ? (
            <div className="mt-2">
              <SceltaParteCampo
                misure={m}
                porzione={porzione}
                scelta={scelta}
                manuale={manuale}
                onManuale={setManuale}
                onCambia={(r, sc) => onPorzione?.(r, sc)}
              />
            </div>
          ) : (
            <ZonePreparatore
              colore={tipoModo!.colore}
              prep={preparatori[modo]}
              sel={sel[modo]}
              onSel={(i) => setSel({ ...sel, [modo]: i })}
              onZone={(z) => cambiaZone(modo, z)}
              resto={tipoModo!.soloNostraParte ? null : restoDelCampo(nostra, intero)}
              misure={m}
              ora={ora}
              durata={durata}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

// Zone di un preparatore: quale si sta modificando, dove e quando
function ZonePreparatore({
  colore,
  prep,
  sel,
  onSel,
  onZone,
  resto,
  misure,
  ora,
  durata,
}: {
  colore: string;
  prep: Preparatore;
  sel: number;
  onSel: (i: number) => void;
  onZone: (z: ZonaPreparatore[]) => void;
  resto: Rettangolo | null;
  misure: Misure;
  ora: string;
  durata: number;
}) {
  const zona = prep.zone[sel] ?? null;
  const cambia = (campi: Partial<ZonaPreparatore>) => onZone(prep.zone.map((z, j) => (j === sel ? { ...z, ...campi } : z)));
  const meta = Math.round(durata / 2);
  const tempi = [
    { nome: "Tutto l'allenamento", da: null, a: null },
    { nome: "Prima metà", da: 0, a: meta },
    { nome: "Seconda metà", da: meta, a: durata },
  ];
  const minuti = (v: string) => {
    const n = minutiTra(ora, v);
    return n === null ? null : Math.max(0, Math.min(durata, n));
  };

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-1">
        {prep.zone.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onSel(i)}
            className={`rounded-full border px-2.5 py-1 text-xs font-bold ${i === sel ? "text-white" : "bg-white text-slate-700"}`}
            style={i === sel ? { background: colore, borderColor: colore } : { borderColor: colore }}
          >
            Zona {i + 1}
          </button>
        ))}
        {prep.zone.length > 0 && prep.zone.length < MAX_ZONE ? (
          <button
            type="button"
            onClick={() => {
              onZone([...prep.zone, { area: null, da: null, a: null }]);
              onSel(prep.zone.length);
            }}
            className="rounded-full border border-dashed border-slate-400 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
          >
            + Zona
          </button>
        ) : null}
      </div>

      {!zona ? (
        <div className="space-y-1.5 text-center text-xs text-slate-600">
          <p>Zona non definita: trascina sul campo per segnarla, oppure lasciala così.</p>
          {resto ? (
            <Chip attivo={false} onClick={() => onZone([{ area: arrotonda(resto, misure), da: null, a: null }])}>
              Fuori dalla nostra parte
            </Chip>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2 rounded-lg bg-white p-2 text-xs">
          <Riga etichetta="Dove">
            <span className="mr-1 font-semibold text-slate-800">{zona.area ? misuraTesto(zona.area) : "non definita"}</span>
            {resto ? (
              <Chip attivo={Boolean(zona.area && stesso(zona.area, arrotonda(resto, misure)))} onClick={() => cambia({ area: arrotonda(resto, misure) })}>
                Fuori dalla nostra parte
              </Chip>
            ) : null}
            <Chip attivo={!zona.area} onClick={() => cambia({ area: null })}>
              Non definita
            </Chip>
          </Riga>
          <Riga etichetta="Quando">
            {tempi.map((t) => (
              <Chip key={t.nome} attivo={zona.da === t.da && zona.a === t.a} onClick={() => cambia({ da: t.da, a: t.a })}>
                {t.nome}
              </Chip>
            ))}
          </Riga>
          <div className="flex items-center gap-1.5 pl-[3.4rem] text-slate-600">
            dalle
            <input
              type="time"
              value={orarioDopo(ora, zona.da ?? 0) ?? ""}
              onChange={(e) => cambia({ da: minuti(e.target.value) })}
              className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-900"
            />
            alle
            <input
              type="time"
              value={orarioDopo(ora, zona.a ?? durata) ?? ""}
              onChange={(e) => cambia({ a: minuti(e.target.value) })}
              className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onZone(prep.zone.filter((_, j) => j !== sel));
              onSel(Math.max(0, sel - 1));
            }}
            className="pl-[3.4rem] text-xs font-semibold text-red-700"
          >
            Togli zona {sel + 1}
          </button>
        </div>
      )}
    </div>
  );
}

// Preparatori di un singolo allenamento: invia "preparatori" come JSON
export function EditorPreparatoriAllenamento({
  misure,
  porzione,
  ora,
  fine,
  iniziale,
  staff,
  sostituti = [],
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  ora: string;
  fine: string;
  iniziale: Preparatori;
  staff?: StaffPreparatori;
  sostituti?: string[];
}) {
  const [p, setP] = useState<Preparatori>(iniziale);
  const cambia = (t: TipoPreparatore, campi: Partial<Preparatore>) => setP({ ...p, [t]: { ...p[t], ...campi } });
  const assenti = Object.fromEntries(
    (["atletico", "portieri"] as TipoPreparatore[]).map((t) => {
      const s = situazionePreparatore(p[t], staff?.[t]);
      return [t, s.assente && !s.sostituto];
    }),
  );
  return (
    <>
      <input type="hidden" name="preparatori" value={JSON.stringify({ ...p, manuale: true })} />
      <datalist id="sostituti-preparatore">
        {sostituti.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <PannelloCampo
        misure={misure}
        porzione={porzione}
        preparatori={p}
        onPreparatori={setP}
        ora={ora}
        fine={fine}
        assenti={assenti}
        sottoRiga={(t) => {
          const persone = staff?.[t] ?? [];
          const daRegistro = persone.length > 0 && persone.every((x) => x.assenza);
          const s = situazionePreparatore(p[t], persone);
          const sostitutoRegistro = persone.find((x) => x.assenza?.sostituto)?.assenza?.sostituto ?? null;
          return (
            <div className="mt-1.5 space-y-1.5 pl-7 text-xs">
              <p className="text-slate-600">
                {persone.length ? (
                  persone.map((x, i) => (
                    <span key={x.id}>
                      {i > 0 ? ", " : ""}
                      <b className="text-slate-800">{x.nome}</b>
                      {x.assenza ? <span className="font-bold text-red-700"> assente</span> : null}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">Nessuno nello staff della squadra con questo ruolo</span>
                )}
              </p>
              {daRegistro ? (
                <p className="font-semibold text-red-700">Assenza segnata nelle presenze{sostitutoRegistro ? ` · sostituto: ${sostitutoRegistro}` : ""}</p>
              ) : (
                <label className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={p[t].assente === true}
                    onChange={(e) => cambia(t, { assente: e.target.checked || undefined, ...(e.target.checked ? {} : { sostituto: undefined }) })}
                    className="h-4 w-4 accent-red-600"
                  />
                  Assente a questo allenamento
                </label>
              )}
              {s.assente ? (
                <label className="block text-slate-700">
                  Sostituito da
                  <input
                    list="sostituti-preparatore"
                    value={p[t].sostituto ?? ""}
                    onChange={(e) => cambia(t, { sostituto: e.target.value || undefined })}
                    placeholder={sostitutoRegistro ?? "Nessun sostituto"}
                    className="mt-0.5 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
                  />
                </label>
              ) : null}
            </div>
          );
        }}
      />
    </>
  );
}

function Riga({ etichetta, children }: { etichetta: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-1.5">
      <span className="w-12 shrink-0 pt-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">{etichetta}</span>
      <div className="flex flex-1 flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

function Chip({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${attivo ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
    >
      {children}
    </button>
  );
}

const stesso = (a: Rettangolo, b: Rettangolo) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

// Se la nostra parte occupa tutta la larghezza o tutta la lunghezza e sta su
// un lato, il resto del campo è un rettangolo
function restoDelCampo(r: Rettangolo, c: Rettangolo): Rettangolo | null {
  const e = 0.5;
  const tuttaLarghezza = r.x <= e && r.x + r.w >= c.w - e;
  const tuttaLunghezza = r.y <= e && r.y + r.h >= c.h - e;
  if (tuttaLarghezza && tuttaLunghezza) return null;
  if (tuttaLarghezza) {
    if (r.y <= e) return { x: 0, y: r.y + r.h, w: c.w, h: c.h - r.y - r.h };
    if (r.y + r.h >= c.h - e) return { x: 0, y: 0, w: c.w, h: r.y };
  }
  if (tuttaLunghezza) {
    if (r.x <= e) return { x: r.x + r.w, y: 0, w: c.w - r.x - r.w, h: c.h };
    if (r.x + r.w >= c.w - e) return { x: 0, y: 0, w: r.x, h: c.h };
  }
  return null;
}

function intersezione(a: Rettangolo, b: Rettangolo): Rettangolo | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x;
  const h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}
