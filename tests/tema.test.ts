import { calcolaTema, contrasto, normalizzaColore } from "../src/lib/tema.ts";
import assert from "node:assert/strict";

// Casi colore da provare sempre (docs/LINEE-GUIDA-GRAFICHE.md, sezione 9)
const casi: Record<string, { principale: string; secondario: string }> = {
  "rosso e blu": { principale: "#D00000", secondario: "#0033A0" },
  "bianco e rosso": { principale: "#FFFFFF", secondario: "#D00000" },
  "giallo e blu": { principale: "#FFD100", secondario: "#003DA5" },
  "nero e azzurro": { principale: "#000000", secondario: "#0068A8" },
  "verde e nero": { principale: "#00843D", secondario: "#000000" },
  "bianco e nero": { principale: "#FFFFFF", secondario: "#000000" },
};

const BIANCO = "#FFFFFF";
const TESTO = "#101012";

for (const [nome, club] of Object.entries({ ...casi, "non configurato": null })) {
  const t = calcolaTema(club);
  const msg = (cosa: string) => `${nome}: ${cosa}`;
  // Accento: almeno 3:1 sul bianco; testo piccolo almeno 4,5:1
  assert.ok(contrasto(t.accento, BIANCO) >= 3, msg("accento sotto 3:1"));
  assert.ok(contrasto(t["accento-testo"], BIANCO) >= 4.5, msg("accento per testo sotto 4,5:1"));
  // Testi sopra i colori leggibili
  assert.ok(contrasto(t["su-accento"], t.accento) >= 3, msg("testo sul pulsante principale"));
  assert.ok(contrasto(t["su-testata"], t.testata) >= 4.5, msg("testo sulla testata"));
  assert.ok(contrasto(t["su-barra"], t.barra) >= 4.5, msg("testo sulla barra"));
  assert.ok(contrasto(t["su-maglia"], t.maglia) >= 3, msg("numero sulla maglia"));
  assert.ok(contrasto(TESTO, t.tenue) >= 4.5, msg("testo sui pulsanti secondari"));
  // Voce attiva distinguibile dalla barra
  assert.ok(contrasto(t["barra-attiva"], t.barra) >= 1.6, msg("voce attiva della barra"));
  // Maglia o suo contorno visibili sul campo; barra "prossima attività" visibile sul bianco
  assert.ok(contrasto(t["bordo-maglia"], t.campo) >= 3, msg("maglia invisibile sul campo"));
  assert.ok(contrasto(t.segno, BIANCO) >= 3, msg("barra della prossima attività"));
}

// Regole specifiche
assert.equal(calcolaTema(casi["bianco e rosso"]).accento, "#D00000", "bianco e rosso: accento = secondario");
assert.equal(calcolaTema(casi["bianco e nero"]).accento, "#000000", "bianco e nero: accento = secondario nero");
assert.equal(calcolaTema(casi["bianco e nero"])["bordo-maglia"], TESTO, "maglia bianca: contorno scuro");
assert.equal(calcolaTema(casi["rosso e blu"]).accento, "#D00000", "rosso e blu: accento = principale");
assert.equal(calcolaTema({ principale: "#FFFFFF", secondario: "#FFFF00" }).accento, TESTO, "due colori chiari: accento scuro");
const nc = calcolaTema(null);
assert.equal(nc.testata, "#101012");
assert.equal(nc.barra, "#101012");
assert.equal(nc.accento, "#1F3BE0");
assert.equal(nc.maglia, "#1F3BE0");
assert.equal(calcolaTema({ principale: "rosso", secondario: "#000" }).accento, "#1F3BE0", "colore non valido: colori MSTR");
assert.equal(normalizzaColore("#abc"), "#AABBCC");
assert.equal(contrasto("#FFFFFF", "#000000").toFixed(0), "21");

console.log("TEST TEMA OK");
