"use client";

import { IconaPreparatore } from "@/components/icone-sport";
import { useState } from "react";
import { PannelloCampo } from "@/components/editor-preparatore";
import type { CampoConLuogo } from "@/lib/luoghi";
import { preparatoriVuoti, TIPI_PREPARATORE, type Preparatori } from "@/lib/preparatore";
import { misureCampo, misuraTesto, nomeParte } from "@/lib/seduta";
import { NOMI_GIORNI, SIGLE_GIORNI, type GiornoTipo } from "@/lib/settimana";

const classiInput = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900";

// Settimana tipo: giorni scelti e, per ognuno, orari, luogo e campo, parte di
// campo e preparatori. Invia "settimana" come JSON.
export function EditorSettimana({ campi, iniziale }: { campi: CampoConLuogo[]; iniziale: GiornoTipo[] }) {
  const [giorni, setGiorni] = useState<GiornoTipo[]>(iniziale);
  const [aperto, setAperto] = useState<number | null>(iniziale.length === 1 ? iniziale[0].giorno : null);
  const [copiato, setCopiato] = useState<number | null>(null);

  const perLuogo = new Map<string, { nome: string; campi: CampoConLuogo[] }>();
  for (const c of campi) {
    const k = c.luogo?.id ?? "-";
    const g = perLuogo.get(k) ?? { nome: c.luogo?.nome ?? "Senza luogo", campi: [] };
    g.campi.push(c);
    perLuogo.set(k, g);
  }
  const nomeCampo = (id: string) => {
    const c = campi.find((x) => x.id === id);
    return c ? `${c.luogo?.nome ?? ""}${c.luogo ? " – " : ""}${c.nome}` : "Campo da scegliere";
  };

  function attiva(n: number) {
    if (giorni.some((g) => g.giorno === n)) {
      setGiorni(giorni.filter((g) => g.giorno !== n));
      if (aperto === n) setAperto(null);
      return;
    }
    // Il nuovo giorno parte come il giorno più vicino già impostato
    const modello = [...giorni].sort((a, b) => Math.abs(a.giorno - n) - Math.abs(b.giorno - n))[0];
    const nuovo: GiornoTipo = modello
      ? { ...structuredClone(modello), giorno: n }
      : {
          giorno: n,
          ora: "18:00",
          fine: "19:30",
          campo: campi.length === 1 ? campi[0].id : "",
          porzione: null,
          configurazione: null,
          parte: null,
          preparatori: preparatoriVuoti(),
        };
    setGiorni([...giorni, nuovo].sort((a, b) => a.giorno - b.giorno));
    setAperto(n);
  }
  const cambia = (n: number, campi: Partial<GiornoTipo>) => setGiorni((l) => l.map((g) => (g.giorno === n ? { ...g, ...campi } : g)));

  return (
    <div className="space-y-2">
      <input type="hidden" name="settimana" value={JSON.stringify(giorni)} />
      <div>
        <p className="text-sm font-medium text-slate-700">Giorni di allenamento</p>
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => {
            const on = giorni.some((g) => g.giorno === n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => attiva(n)}
                aria-pressed={on}
                className={`min-h-11 rounded-xl border text-sm font-semibold ${on ? "border-sky-700 bg-sky-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
              >
                {SIGLE_GIORNI[n]}
              </button>
            );
          })}
        </div>
      </div>

      {giorni.length === 0 ? <p className="text-xs text-slate-500">Tocca i giorni in cui la squadra si allena.</p> : null}

      {giorni.map((g) => {
        const campo = campi.find((c) => c.id === g.campo) ?? null;
        const misure = misureCampo(campo);
        const isAperto = aperto === g.giorno;
        return (
          <div key={g.giorno} className={`overflow-hidden rounded-2xl border bg-white ${isAperto ? "border-sky-700" : "border-slate-200"}`}>
            <button
              type="button"
              onClick={() => setAperto(isAperto ? null : g.giorno)}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-900">
                  {NOMI_GIORNI[g.giorno]} · {g.ora}–{g.fine}
                </span>
                <span className={`block truncate text-xs ${g.campo ? "text-slate-600" : "font-semibold text-red-700"}`}>
                  {nomeCampo(g.campo)}
                  {g.porzione
                    ? ` · ${nomeParte(misure, g.configurazione, g.parte) ?? misuraTesto(g.porzione)}`
                    : g.campo
                      ? " · campo intero"
                      : ""}
                </span>
                <span className="mt-0.5 flex gap-1">
                  {TIPI_PREPARATORE.map((t) => (
                    <PillPreparatore key={t.id} nome={t.breve} colore={t.colore} p={g.preparatori} tipo={t.id} />
                  ))}
                </span>
              </span>
              <span className="text-slate-400">{isAperto ? "▴" : "▾"}</span>
            </button>
            {isAperto ? (
              <div className="space-y-3 border-t border-slate-100 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm font-medium text-slate-700">
                    Dalle
                    <input type="time" value={g.ora} onChange={(e) => cambia(g.giorno, { ora: e.target.value })} className={classiInput} />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Alle
                    <input type="time" value={g.fine} onChange={(e) => cambia(g.giorno, { fine: e.target.value })} className={classiInput} />
                  </label>
                </div>
                <label className="block text-sm font-medium text-slate-700">
                  Luogo e campo
                  <select
                    value={g.campo}
                    onChange={(e) => {
                      const nuovo = campi.find((c) => c.id === e.target.value) ?? null;
                      const m2 = misureCampo(nuovo);
                      const stesseMisure = m2.larghezza === misure.larghezza && m2.lunghezza === misure.lunghezza;
                      cambia(g.giorno, {
                        campo: e.target.value,
                        configurazione: null,
                        parte: null,
                        ...(stesseMisure ? {} : { porzione: null, preparatori: senzaAree(g.preparatori) }),
                      });
                    }}
                    className={classiInput}
                  >
                    <option value="" disabled>
                      Scegli…
                    </option>
                    {[...perLuogo.values()].map((l) => (
                      <optgroup key={l.nome} label={l.nome}>
                        {l.campi.map((c) => (
                          <option key={c.id} value={c.id}>
                            {l.nome} – {c.nome}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <PannelloCampo
                  key={g.campo}
                  misure={misure}
                  porzione={g.porzione}
                  scelta={{ configurazione: g.configurazione, parte: g.parte }}
                  onPorzione={(porzione, sc) => cambia(g.giorno, { porzione, configurazione: sc.configurazione, parte: sc.parte })}
                  preparatori={g.preparatori}
                  onPreparatori={(preparatori) => cambia(g.giorno, { preparatori })}
                  ora={g.ora}
                  fine={g.fine}
                />
                {giorni.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setGiorni(giorni.map((x) => (x.giorno === g.giorno ? x : { ...structuredClone(g), giorno: x.giorno })));
                      setCopiato(g.giorno);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 text-sm font-semibold text-slate-700"
                  >
                    {copiato === g.giorno ? "✓ Copiato sugli altri giorni" : "Copia sugli altri giorni"}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function PillPreparatore({ nome, colore, p, tipo }: { nome: string; colore: string; p: Preparatori; tipo: "atletico" | "portieri" }) {
  const x = p[tipo];
  const testo =
    x.presenza === "si"
      ? x.dove === "fuori"
        ? "sì · fuori"
        : x.zone.some((z) => z.area)
          ? "sì · zona"
          : "sì"
      : x.presenza === "no"
        ? "no"
        : "?";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[10px] font-semibold ${x.presenza === "si" ? "text-slate-800" : "text-slate-400"}`}
      style={{ borderColor: x.presenza === "si" ? colore : "#e2e8f0" }}
    >
      <IconaPreparatore tipo={tipo} colore={x.presenza === "si" ? colore : "#cbd5e1"} className="h-2.5 w-3" />
      {nome} {testo}
    </span>
  );
}

// Cambiando campo (con altre misure) le zone disegnate non valgono più
function senzaAree(p: Preparatori): Preparatori {
  return {
    atletico: { ...p.atletico, zone: p.atletico.zone.map((z) => ({ ...z, area: null })) },
    portieri: { ...p.portieri, zone: p.portieri.zone.map((z) => ({ ...z, area: null })) },
  };
}
