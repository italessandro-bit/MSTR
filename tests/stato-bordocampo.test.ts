import { calcolaStato, disponibiliPerEntrare, minutoCorrente, type Evento } from "../src/lib/bordocampo/stato.ts";
import { moduliPer } from "../src/lib/bordocampo/moduli.ts";
import assert from "node:assert/strict";

const T0 = Date.parse("2027-01-20T10:00:00Z");
const at = (min: number) => new Date(T0 + min * 60000).toISOString();
let n = 0;
const ev = (tipo: Evento["tipo"], min: number, p: Partial<Evento> = {}): Evento =>
  ({ id: String(n++), tipo, tempo: 1, minuto: null, istante: at(min), persona_id: null, persona2_id: null, dettagli: {}, annullato: false, ...p });

const mod = moduliPer(11)[0];
const ids = Array.from({ length: 14 }, (_, i) => `p${i}`);
const posti = mod.posti.map((p, i) => ({ ...p, persona_id: ids[i] }));
const eventi: Evento[] = [
  ev("formazione", -5, { dettagli: { modulo: mod.nome, posti } }),
  ev("inizio_tempo", 0),
  ev("gol", 10, { persona_id: "p10", persona2_id: "p9" }),
  ev("sostituzione", 20, { persona_id: "p10", persona2_id: "p11" }),
  ev("cartellino_rosso", 30, { persona_id: "p5" }),
  ev("gol_subito", 35),
  ev("fine_tempo", 40),
  ev("inizio_tempo", 55, { tempo: 2 }),
  ev("cartellino_giallo", 60, { tempo: 2, persona_id: "p3" }),
  ev("cartellino_giallo", 65, { tempo: 2, persona_id: "p3" }),
  ev("gol", 70, { tempo: 2, persona_id: "p11", annullato: true }),
];
const s = calcolaStato(eventi, T0 + 75 * 60000);
const min = (id: string) => Math.round((s.secondiGiocati.get(id) ?? 0) / 60);
assert.equal(s.fase, "in_corso");
assert.equal(s.tempoCorrente, 2);
assert.equal(s.noi, 1, "gol annullato non conta");
assert.equal(s.loro, 1);
assert.equal(min("p0"), 60, "portiere: 40 + 20");
assert.equal(min("p10"), 20, "sostituito al 20'");
assert.equal(min("p11"), 40, "entrato al 20': 20 + 20");
assert.equal(min("p5"), 30, "espulso al 30'");
assert.equal(min("p3"), 50, "doppio giallo al 65': 40 + 10");
assert.ok(s.espulsi.has("p3") && s.espulsi.has("p5"));
assert.equal(s.posti.filter((p) => p.persona_id).length, 9);
assert.equal(minutoCorrente(s), 21, "20 minuti nel secondo tempo → 21'");
assert.deepEqual(disponibiliPerEntrare(s, ids, false), ["p12", "p13"]);
assert.deepEqual(disponibiliPerEntrare(s, ids, true), ["p10", "p12", "p13"]);
for (const g of [3, 4, 5, 6, 7, 8, 9, 10, 11]) for (const m of moduliPer(g)) assert.equal(m.posti.length, g, `${m.nome} ha ${g} posti`);
console.log("TUTTI I TEST OK");

import { GRIGLIA_LIBERA, nomeModuloLibero, ricollocaGiocatori } from "../src/lib/bordocampo/moduli.ts";
{
  const preset = moduliPer(11)[1]; // 4-3-3
  const pieni = preset.posti.map((p, i) => ({ ...p, persona_id: `g${i}` }));
  const libero = ricollocaGiocatori(pieni, GRIGLIA_LIBERA);
  const usati = libero.filter((p) => p.persona_id);
  assert.equal(usati.length, 11, "tutti gli 11 passano al modulo libero");
  assert.equal(nomeModuloLibero(usati.map((p) => p.sigla)), "4-3-3");
  assert.equal(usati.find((p) => p.persona_id === "g0")?.sigla, "POR", "il portiere resta in porta");
  const ritorno = ricollocaGiocatori(usati, moduliPer(11)[0].posti); // al 4-4-2
  assert.equal(ritorno.filter((p) => p.persona_id).length, 11);
  console.log("TEST MODULO LIBERO OK");
}
