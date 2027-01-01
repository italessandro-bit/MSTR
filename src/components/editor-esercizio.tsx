"use client";

import { useRef, useState, type PointerEvent as EventoPuntatore, type ReactNode } from "react";
import { CampoMetri, DisegnoElemento, ZoneOccupate, unitaVista } from "@/components/campo-metri";
import {
  COLORI_ATTREZZO,
  COLORI_GIOCATORE,
  NOMI_COLORI_ATTREZZO,
  arrotonda,
  eDiSpazio,
  misuraTesto,
  porzioniPronte,
  type ColoreGiocatore,
  type Elemento,
  type Disegno,
  type Rettangolo,
  type TipoAttrezzo,
} from "@/lib/seduta";

type Livello = "zona" | "materiali" | "movimenti";
type Freccia = "passaggio" | "movimento" | "conduzione" | "tiro";
type Strumento = "sposta" | "giocatore" | TipoAttrezzo | Freccia | "zona";
type Disposizione = "singolo" | "fila" | "angoli" | "forma";
type Forma = "triangolo" | "quadrato" | "rombo" | "pentagono" | "esagono" | "cerchio";
const FORME: { id: Forma; nome: string; lati: number; giro: number }[] = [
  { id: "triangolo", nome: "Triangolo", lati: 3, giro: 0 },
  { id: "quadrato", nome: "Quadrato", lati: 4, giro: 45 },
  { id: "rombo", nome: "Rombo", lati: 4, giro: 0 },
  { id: "pentagono", nome: "Pentagono", lati: 5, giro: 0 },
  { id: "esagono", nome: "Esagono", lati: 6, giro: 0 },
  { id: "cerchio", nome: "Cerchio", lati: 0, giro: 0 },
];
// Vertici di un poligono regolare di n lati con centro c, raggio r, primo vertice all'angolo a (gradi)
function vertici(c: Punto, r: number, n: number, a: number): Punto[] {
  return Array.from({ length: n }, (_, k) => {
    const t = ((a + (360 / n) * k) * Math.PI) / 180;
    return { x: tondo(c.x + r * Math.cos(t)), y: tondo(c.y + r * Math.sin(t)) };
  });
}
type Punto = { x: number; y: number };
type Guide = { x?: number; y?: number };

const ATTREZZI: { id: TipoAttrezzo; nome: string }[] = [
  { id: "cono", nome: "Cono" },
  { id: "cinesino", nome: "Cinesino" },
  { id: "paletto", nome: "Paletto" },
  { id: "ostacolo", nome: "Ostacolo" },
  { id: "palla", nome: "Palla" },
  { id: "porticina", nome: "Porticina" },
  { id: "porta", nome: "Porta" },
];
const FRECCE: { id: Freccia; nome: string }[] = [
  { id: "passaggio", nome: "Passaggio" },
  { id: "movimento", nome: "Movimento" },
  { id: "conduzione", nome: "Conduzione" },
  { id: "tiro", nome: "Tiro" },
];
const NOMI_COLORE: Record<ColoreGiocatore, string> = {
  rosso: "Rossi",
  blu: "Blu",
  giallo: "Jolly",
  verde: "Portiere",
  bianco: "Mister",
};
const eFreccia = (s: Strumento): s is Freccia => FRECCE.some((f) => f.id === s);
const colorabile = (s: Strumento) => ["cono", "cinesino", "paletto", "ostacolo", "zona"].includes(s);
const inSerie = (s: Strumento) => s === "giocatore" || ["cono", "cinesino", "paletto", "ostacolo", "palla"].includes(s);
const tondo = (v: number) => Math.round(v * 10) / 10;

// Punto di riferimento di un elemento (dove si aggancia e da dove si sposta)
const nuovaFigura = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, "") || "f";

function centroDi(p: Punto[]): Punto {
  return { x: p.reduce((t, q) => t + q.x, 0) / p.length, y: p.reduce((t, q) => t + q.y, 0) / p.length };
}
function centro(e: Elemento): Punto {
  if (e.t === "freccia") return { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 };
  if (e.t === "zona") return { x: e.x + e.w / 2, y: e.y + e.h / 2 };
  return { x: e.x, y: e.y };
}
function spostato(e: Elemento, dx: number, dy: number): Elemento {
  if (e.t === "freccia") return { ...e, x1: tondo(e.x1 + dx), y1: tondo(e.y1 + dy), x2: tondo(e.x2 + dx), y2: tondo(e.y2 + dy) };
  return { ...e, x: tondo(e.x + dx), y: tondo(e.y + dy) };
}
// Porta l'elemento ad avere il centro in (x, y)
function centratoIn(e: Elemento, x: number, y: number): Elemento {
  const c = centro(e);
  return spostato(e, x - c.x, y - c.y);
}

// Editor di un esercizio: prima lo spazio (zona del campo), poi i materiali,
// poi giocatori, movimenti e palla. Gli elementi si spostano trascinandoli;
// con gli aiuti attivi si agganciano alle linee dello spazio e agli altri
// elementi, o alla griglia.
export function EditorEsercizio({
  valore,
  onChange,
  porzione,
  occupate = [],
}: {
  valore: Disegno;
  onChange: (e: Disegno) => void;
  porzione: Rettangolo | null; // porzione di campo dell'allenamento
  occupate?: { area: Rettangolo; colore?: string; n?: number }[]; // zone occupate da altri in quel momento
}) {
  const [modo, setModo] = useState<Livello>(valore.area ? "materiali" : "zona");
  const [strumento, setStrumento] = useState<Strumento>("cono");
  const [colore, setColore] = useState<ColoreGiocatore>("rosso");
  const [coloreAttrezzo, setColoreAttrezzo] = useState(0);
  const [disposizione, setDisposizione] = useState<Disposizione>("singolo");
  const [quanti, setQuanti] = useState(5);
  const [forma, setForma] = useState<Forma>("quadrato");
  const [aggancio, setAggancio] = useState(true);
  const [griglia, setGriglia] = useState(0);
  const [selezionati, setSelezionati] = useState<number[]>([]);
  const [storia, setStoria] = useState<Elemento[][]>([]);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  const [anteprima, setAnteprima] = useState<Elemento[]>([]);
  const [lazo, setLazo] = useState<Rettangolo | null>(null);
  const [guide, setGuide] = useState<Guide>({});
  const [mostraDistanze, setMostraDistanze] = useState(true);
  // domanda "figura o elemento?" dopo aver scelto un elemento che fa parte di una figura
  const [domanda, setDomanda] = useState<{ i: number; aggiungi: boolean } | null>(null);
  // righe di riferimento mentre si traccia una linea (freccia o fila):
  // da = punto di partenza, dir = direzione agganciata in gradi
  const [riferimento, setRiferimento] = useState<{ da: Punto; dir?: number } | null>(null);
  const [inMoto, setInMoto] = useState<{ p: Punto; escludi: number[] } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const gesto = useRef<
    | { tipo: "rett" | "freccia" | "fila" | "angoli" | "forma" | "piazza" | "lazo"; da: Punto }
    | { tipo: "sposta"; da: Punto; i: number; indici: number[]; origini: Elemento[]; perno: Punto; mosso: boolean; tenuto: boolean; timer?: ReturnType<typeof setTimeout> }
    | null
  >(null);

  const m = valore.campo;
  const intero = { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const area = valore.area ?? porzione ?? intero;
  const vista = modo === "zona" ? intero : area;
  const u = unitaVista(vista);
  const livelloSpazio = modo === "materiali";
  const delLivello = (e: Elemento) => eDiSpazio(e) === livelloSpazio;

  function punto(e: EventoPuntatore): Punto | null {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: Math.min(m.larghezza, Math.max(0, p.x)), y: Math.min(m.lunghezza, Math.max(0, p.y)) };
  }

  // Aggancio: alle linee dello spazio (bordi e metà) e agli altri elementi,
  // altrimenti alla griglia; restituisce anche le guide da mostrare
  function aggancia(p: Punto, escludi: number[] = []): Punto & { guide: Guide } {
    const g: Guide = {};
    let { x, y } = p;
    if (aggancio) {
      const xs = [area.x, area.x + area.w / 2, area.x + area.w];
      const ys = [area.y, area.y + area.h / 2, area.y + area.h];
      valore.elementi.forEach((e, i) => {
        if (escludi.includes(i) || e.t === "freccia") return;
        const c = centro(e);
        xs.push(c.x);
        ys.push(c.y);
        if (e.t === "zona") {
          xs.push(e.x, e.x + e.w);
          ys.push(e.y, e.y + e.h);
        }
      });
      const soglia = u * 0.7;
      const vx = xs.reduce((b, v) => (Math.abs(v - p.x) < Math.abs(b - p.x) ? v : b), Infinity);
      const vy = ys.reduce((b, v) => (Math.abs(v - p.y) < Math.abs(b - p.y) ? v : b), Infinity);
      if (Math.abs(vx - p.x) <= soglia) x = g.x = vx;
      if (Math.abs(vy - p.y) <= soglia) y = g.y = vy;
    }
    if (griglia > 0) {
      if (g.x === undefined) x = area.x + Math.round((x - area.x) / griglia) * griglia;
      if (g.y === undefined) y = area.y + Math.round((y - area.y) / griglia) * griglia;
    }
    return { x: tondo(Math.min(m.larghezza, Math.max(0, x))), y: tondo(Math.min(m.lunghezza, Math.max(0, y))), guide: g };
  }

  function impostaElementi(elementi: Elemento[], salvaStoria = true) {
    if (salvaStoria) setStoria((s) => [...s.slice(-40), valore.elementi]);
    onChange({ ...valore, elementi });
  }
  function annulla() {
    const prima = storia.at(-1);
    if (!prima) return;
    setStoria((s) => s.slice(0, -1));
    setSelezionati([]);
    onChange({ ...valore, elementi: prima });
  }

  // Raddrizza la linea da a verso p: se l'angolo è vicino a un multiplo di 45°
  // (entro 6°) e gli aiuti sono attivi, il punto finale va su quella direzione
  function dritta(a: Punto, p: Punto): Punto & { dir?: number } {
    const l = Math.hypot(p.x - a.x, p.y - a.y);
    if (!aggancio || l < u * 0.8) return p;
    const ang = (Math.atan2(p.y - a.y, p.x - a.x) * 180) / Math.PI;
    const dir = Math.round(ang / 45) * 45;
    if (Math.abs(ang - dir) > 6) return p;
    const t = (dir * Math.PI) / 180;
    return {
      x: tondo(Math.min(m.larghezza, Math.max(0, a.x + l * Math.cos(t)))),
      y: tondo(Math.min(m.lunghezza, Math.max(0, a.y + l * Math.sin(t)))),
      dir: ((dir % 360) + 360) % 360,
    };
  }

  // Elemento del livello più vicino al punto toccato
  function vicino(p: Punto): number | null {
    let migliore: number | null = null;
    let distanza = u * 1.6;
    valore.elementi.forEach((e, i) => {
      if (!delLivello(e)) return;
      let d: number;
      if (e.t === "freccia") {
        const c = centro(e);
        d = Math.min(Math.hypot(p.x - e.x2, p.y - e.y2), Math.hypot(p.x - c.x, p.y - c.y), Math.hypot(p.x - e.x1, p.y - e.y1));
      } else if (e.t === "zona") {
        const dentro = p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h;
        d = dentro ? u * 1.5 : Infinity;
      } else d = Math.hypot(p.x - e.x, p.y - e.y);
      if (d < distanza) {
        distanza = d;
        migliore = i;
      }
    });
    return migliore;
  }

  // Nuovo elemento dello strumento attivo in un punto
  function nuovo(p: Punto): Elemento | null {
    if (strumento === "giocatore") return { t: "giocatore", x: p.x, y: p.y, c: colore };
    if (strumento === "porta" || strumento === "porticina") return { t: strumento, x: p.x, y: p.y, r: p.y > area.y + area.h / 2 ? 180 : 0 };
    if (strumento === "palla") return { t: "palla", x: p.x, y: p.y };
    if (strumento === "ostacolo") return { t: "ostacolo", x: p.x, y: p.y, c: coloreAttrezzo, r: 0 };
    if (strumento === "cono" || strumento === "cinesino" || strumento === "paletto") return { t: strumento, x: p.x, y: p.y, c: coloreAttrezzo };
    return null;
  }

  // Elementi in fila da A a B, oppure ai quattro angoli del rettangolo A-B
  function serie(a: Punto, b: Punto): Elemento[] {
    if (disposizione === "forma") {
      // a è il centro, b il punto trascinato: dà grandezza e rotazione
      const r = Math.hypot(b.x - a.x, b.y - a.y);
      const f = FORME.find((x) => x.id === forma)!;
      const n = f.lati || Math.max(3, quanti);
      let ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      if (aggancio) ang = Math.round(ang / 15) * 15;
      const punti = r < u * 0.5 ? [a] : vertici(a, r, n, ang + f.giro);
      return punti.map((p) => nuovo(p)).filter((e): e is Elemento => e !== null);
    }
    if (disposizione === "angoli")
      return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }].map((p) => nuovo({ x: tondo(p.x), y: tondo(p.y) })).filter((e): e is Elemento => e !== null);
    const n = Math.max(2, quanti);
    return Array.from({ length: n }, (_, k) => nuovo({ x: tondo(a.x + ((b.x - a.x) * k) / (n - 1)), y: tondo(a.y + ((b.y - a.y) * k) / (n - 1)) })).filter(
      (e): e is Elemento => e !== null,
    );
  }

  // Indici degli elementi della stessa figura (fila, forma…) di i
  function figuraDi(i: number): number[] {
    const g = valore.elementi[i]?.g;
    if (!g) return [i];
    return valore.elementi.flatMap((e, k) => (e.g === g ? [k] : []));
  }
  // Sceglie l'elemento i: da solo o aggiunto alla selezione; se fa parte di
  // una figura chiede se prendere la figura intera o solo lui
  function scegli(i: number, aggiungi: boolean) {
    if (aggiungi && selezionati.includes(i)) {
      // già selezionato: tenendo premuto lo si toglie (con la sua figura se era tutta presa)
      const fig = figuraDi(i);
      const tutta = fig.length > 1 && fig.every((k) => selezionati.includes(k));
      setSelezionati(selezionati.filter((k) => (tutta ? !fig.includes(k) : k !== i)));
      return;
    }
    if (figuraDi(i).length > 1) setDomanda({ i, aggiungi });
    else setSelezionati(aggiungi ? [...selezionati, i] : [i]);
  }
  function rispondi(figura: boolean) {
    if (!domanda) return;
    const nuovi = figura ? figuraDi(domanda.i) : [domanda.i];
    setSelezionati(domanda.aggiungi ? [...new Set([...selezionati, ...nuovi])] : nuovi);
    setDomanda(null);
  }

  function iniziaSpostamento(i: number, p: Punto) {
    // si sposta la selezione se l'elemento ne fa parte, altrimenti solo lui
    const indici = selezionati.includes(i) ? selezionati : [i];
    setStoria((s) => [...s.slice(-40), valore.elementi]);
    const g = { tipo: "sposta" as const, da: p, i, indici, origini: valore.elementi, perno: centro(valore.elementi[i]), mosso: false, tenuto: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    // tenendo premuto senza muoversi, l'elemento si aggiunge alla selezione
    g.timer = setTimeout(() => {
      if (gesto.current !== g || g.mosso) return;
      g.tenuto = true;
      navigator.vibrate?.(25);
      scegli(i, selezionati.length > 0);
    }, 450);
    gesto.current = g;
  }

  function giu(e: EventoPuntatore<SVGSVGElement>) {
    const p = punto(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (modo === "zona") {
      gesto.current = { tipo: "rett", da: p };
      setBozza({ ...p, w: 0, h: 0 });
      return;
    }
    if (eFreccia(strumento)) {
      // la freccia parte dall'elemento toccato (es. il giocatore che passa)
      const i = vicino(p);
      const da = i !== null ? centro(valore.elementi[i]) : aggancia(p);
      gesto.current = { tipo: "freccia", da };
      setRiferimento({ da });
      return;
    }
    if (strumento === "zona") {
      const a = aggancia(p);
      gesto.current = { tipo: "rett", da: a };
      setGuide(a.guide);
      return;
    }
    const i = vicino(p);
    if (i !== null) {
      iniziaSpostamento(i, p);
      return;
    }
    if (strumento === "sposta") {
      setSelezionati([]);
      gesto.current = { tipo: "lazo", da: p };
      setLazo({ ...p, w: 0, h: 0 });
      return;
    }
    setSelezionati([]);
    const a = aggancia(p);
    setGuide(a.guide);
    if (disposizione !== "singolo" && inSerie(strumento)) {
      gesto.current = { tipo: disposizione, da: a };
      if (disposizione === "fila") setRiferimento({ da: a });
      setAnteprima(serie(a, a).slice(0, 1));
    } else {
      gesto.current = { tipo: "piazza", da: a };
      const n = nuovo(a);
      setAnteprima(n ? [n] : []);
      setInMoto({ p: a, escludi: [] });
    }
  }

  function muovi(e: EventoPuntatore<SVGSVGElement>) {
    const g = gesto.current;
    const p = punto(e);
    if (!g || !p) return;
    if (g.tipo === "rett" && modo === "zona") {
      setBozza({ x: Math.min(g.da.x, p.x), y: Math.min(g.da.y, p.y), w: Math.abs(p.x - g.da.x), h: Math.abs(p.y - g.da.y) });
      return;
    }
    if (g.tipo === "lazo") {
      setLazo({ x: Math.min(g.da.x, p.x), y: Math.min(g.da.y, p.y), w: Math.abs(p.x - g.da.x), h: Math.abs(p.y - g.da.y) });
      return;
    }
    if (g.tipo === "sposta") {
      const dx = p.x - g.da.x;
      const dy = p.y - g.da.y;
      if (g.tenuto) return;
      if (!g.mosso && Math.hypot(dx, dy) < u * 0.3) return;
      if (!g.mosso) {
        clearTimeout(g.timer);
        if (!selezionati.includes(g.i)) setSelezionati([g.i]);
      }
      g.mosso = true;
      // si aggancia il perno (l'elemento preso), gli altri selezionati lo seguono
      const a = aggancia({ x: g.perno.x + dx, y: g.perno.y + dy }, g.indici);
      setGuide(a.guide);
      if (g.indici.length === 1 && g.origini[g.indici[0]].t !== "freccia" && g.origini[g.indici[0]].t !== "zona") setInMoto({ p: { x: a.x, y: a.y }, escludi: g.indici });
      const ddx = a.x - g.perno.x;
      const ddy = a.y - g.perno.y;
      onChange({ ...valore, elementi: g.origini.map((x, i) => (g.indici.includes(i) ? spostato(x, ddx, ddy) : x)) });
      return;
    }
    let a: Punto & { guide: Guide } = aggancia(p);
    if (g.tipo === "freccia" || g.tipo === "fila") {
      // la linea si raddrizza vicino a 0°, 45°, 90°…; la freccia si aggancia agli elementi
      const i = g.tipo === "freccia" ? vicino(p) : null;
      const d = dritta(g.da, p);
      if (i !== null) a = { ...centro(valore.elementi[i]), guide: {} };
      else if (d.dir !== undefined) a = { ...d, guide: {} };
      setRiferimento({ da: g.da, dir: i === null ? d.dir : undefined });
    }
    setGuide(a.guide);
    if (g.tipo === "freccia") setAnteprima([{ t: "freccia", s: strumento as Freccia, x1: g.da.x, y1: g.da.y, x2: a.x, y2: a.y }]);
    else if (g.tipo === "rett")
      setAnteprima([{ t: "zona", x: Math.min(g.da.x, a.x), y: Math.min(g.da.y, a.y), w: Math.abs(a.x - g.da.x), h: Math.abs(a.y - g.da.y), c: coloreAttrezzo }]);
    else if (g.tipo === "fila" || g.tipo === "angoli" || g.tipo === "forma") setAnteprima(serie(g.da, a));
    else if (g.tipo === "piazza") {
      const n = nuovo(a);
      setAnteprima(n ? [n] : []);
      setInMoto({ p: a, escludi: [] });
    }
  }

  function su() {
    const g = gesto.current;
    gesto.current = null;
    setGuide({});
    setInMoto(null);
    setRiferimento(null);
    if (!g) return;
    if (modo === "zona") {
      if (bozza && bozza.w >= 2 && bozza.h >= 2) onChange({ ...valore, area: arrotonda(bozza, m) });
      setBozza(null);
      return;
    }
    if (g.tipo === "lazo") {
      const r = lazo;
      setLazo(null);
      if (r && r.w > u * 0.5 && r.h > u * 0.5)
        setSelezionati(
          valore.elementi.flatMap((x, i) => {
            const c = centro(x);
            return delLivello(x) && c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h ? [i] : [];
          }),
        );
      return;
    }
    if (g.tipo === "sposta") {
      clearTimeout(g.timer);
      if (!g.mosso) {
        setStoria((s) => s.slice(0, -1));
        // tocco breve: seleziona l'elemento (o la figura)
        if (!g.tenuto) scegli(g.i, false);
      }
      return;
    }
    const nuovi = anteprima;
    setAnteprima([]);
    if (!nuovi.length) return;
    const a = nuovi[0];
    if (a.t === "zona" && (a.w < 1 || a.h < 1)) return;
    if (a.t === "freccia" && Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < u * 1.2) return;
    // una fila troppo corta diventa un elemento solo
    const daMettere = (g.tipo === "fila" || g.tipo === "angoli" || g.tipo === "forma") && nuovi.length > 1 && Math.hypot(nuovi[0].t === "freccia" ? 0 : centro(nuovi.at(-1)!).x - centro(nuovi[0]).x, centro(nuovi.at(-1)!).y - centro(nuovi[0]).y) < u ? nuovi.slice(0, 1) : nuovi;
    const figura = daMettere.length > 1 ? nuovaFigura() : undefined;
    impostaElementi([...valore.elementi, ...daMettere.map((x) => (x.t === "zona" ? { ...x, ...arrotonda(x, m) } : figura ? { ...x, g: figura } : x))]);
  }

  // --- azioni sulla selezione ---
  const sel = selezionati.map((i) => valore.elementi[i]).filter(Boolean);
  function modificaSel(f: (e: Elemento) => Elemento) {
    impostaElementi(valore.elementi.map((e, i) => (selezionati.includes(i) ? f(e) : e)));
  }
  function allinea(asse: "x" | "y") {
    const media = tondo(sel.reduce((a, e) => a + centro(e)[asse], 0) / sel.length);
    modificaSel((e) => (asse === "x" ? centratoIn(e, media, centro(e).y) : centratoIn(e, centro(e).x, media)));
  }
  function distribuisci(asse: "x" | "y") {
    const ordine = [...selezionati].sort((a, b) => centro(valore.elementi[a])[asse] - centro(valore.elementi[b])[asse]);
    const primo = centro(valore.elementi[ordine[0]])[asse];
    const ultimo = centro(valore.elementi[ordine.at(-1)!])[asse];
    const passo = (ultimo - primo) / (ordine.length - 1);
    const pos = new Map(ordine.map((i, k) => [i, tondo(primo + passo * k)]));
    impostaElementi(
      valore.elementi.map((e, i) => {
        const v = pos.get(i);
        if (v === undefined) return e;
        const c = centro(e);
        return asse === "x" ? centratoIn(e, v, c.y) : centratoIn(e, c.x, v);
      }),
    );
  }
  // Dispone gli elementi selezionati ai vertici di una forma regolare, attorno
  // al loro centro, con la stessa grandezza media e l'ordine che hanno attorno
  function formaRegolare() {
    const punti = selezionati.filter((i) => valore.elementi[i].t !== "freccia" && valore.elementi[i].t !== "zona");
    if (punti.length < 3) return;
    const c = centroDi(punti.map((i) => centro(valore.elementi[i])));
    const ang = (i: number) => Math.atan2(centro(valore.elementi[i]).y - c.y, centro(valore.elementi[i]).x - c.x);
    const ordine = [...punti].sort((a, b) => ang(a) - ang(b));
    const r = ordine.reduce((t, i) => t + Math.hypot(centro(valore.elementi[i]).x - c.x, centro(valore.elementi[i]).y - c.y), 0) / ordine.length;
    const v = vertici(c, r, ordine.length, (ang(ordine[0]) * 180) / Math.PI);
    const pos = new Map(ordine.map((i, k) => [i, v[k]]));
    const figura = nuovaFigura();
    impostaElementi(valore.elementi.map((e, i) => (pos.has(i) ? { ...centratoIn(e, pos.get(i)!.x, pos.get(i)!.y), g: figura } : e)));
  }
  function duplica() {
    const nuoveFigure = new Map<string, string>();
    const copie = sel.map((e) => {
      const c = spostato(e, u * 1.5, u * 1.5);
      if (!e.g) return c;
      if (!nuoveFigure.has(e.g)) nuoveFigure.set(e.g, nuovaFigura());
      return { ...c, g: nuoveFigure.get(e.g) };
    });
    const base = valore.elementi.length;
    impostaElementi([...valore.elementi, ...copie]);
    setSelezionati(copie.map((_, k) => base + k));
  }
  function togli() {
    impostaElementi(valore.elementi.filter((_, i) => !selezionati.includes(i)));
    setSelezionati([]);
  }
  function selezionaTutti() {
    setStrumento("sposta");
    setSelezionati(valore.elementi.flatMap((e, i) => (delLivello(e) ? [i] : [])));
  }

  const pronte = porzioniPronte(m);
  const distanza = (() => {
    const a = anteprima;
    if (a.length === 1 && a[0].t === "freccia") {
      const f = a[0];
      const l = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      if (l < u) return null;
      const dir = riferimento?.dir;
      const nome = dir === undefined ? "" : dir % 180 === 0 ? " · orizzontale" : dir % 180 === 90 ? " · verticale" : " · diagonale";
      return `${tondo(l)} m${nome}`;
    }
    if (a.length < 2) return null;
    const p0 = centro(a[0]);
    const p1 = centro(a.at(-1)!);
    if (disposizione === "angoli") return `${tondo(Math.abs(p1.x - p0.x))} × ${tondo(Math.abs(p1.y - p0.y))} m`;
    if (disposizione === "forma") {
      const c = centroDi(a.map(centro));
      const raggio = Math.hypot(p0.x - c.x, p0.y - c.y);
      const lato = Math.hypot(centro(a[1]).x - p0.x, centro(a[1]).y - p0.y);
      return forma === "cerchio" ? `raggio ${tondo(raggio)} m · ${a.length} elementi` : `lato ${tondo(lato)} m`;
    }
    const l = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    return `${tondo(l)} m · uno ogni ${tondo(l / (a.length - 1))} m`;
  })();

  return (
    <div className="space-y-2">
      {/* Passo: spazio, materiali, movimenti */}
      <div className="grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-[11px] font-bold leading-tight">
        {(
          [
            ["zona", "1 · Spazio"],
            ["materiali", "2 · Materiali"],
            ["movimenti", "3 · Movimenti e palla"],
          ] as const
        ).map(([id, t]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setModo(id);
              setSelezionati([]);
              if (id !== "zona") setStrumento(id === "materiali" ? "cono" : "giocatore");
            }}
            className={`rounded-lg py-2 ${modo === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {modo === "zona" ? (
        <div className="flex flex-wrap gap-1.5">
          {porzione ? <Chip attivo={false} onClick={() => onChange({ ...valore, area: porzione })}>Porzione dell&apos;allenamento</Chip> : null}
          {pronte.map((p) => (
            <Chip
              key={p.id}
              attivo={Boolean(valore.area && misuraTesto(valore.area) === misuraTesto(p.r) && valore.area.x === arrotonda(p.r, m).x && valore.area.y === arrotonda(p.r, m).y)}
              onClick={() => onChange({ ...valore, area: arrotonda(p.r, m) })}
            >
              {p.nome}
            </Chip>
          ))}
        </div>
      ) : (
        <Strumenti
          livello={modo}
          strumento={strumento}
          setStrumento={(s) => {
            setStrumento(s);
            setSelezionati([]);
          }}
          colore={colore}
          setColore={setColore}
          coloreAttrezzo={coloreAttrezzo}
          setColoreAttrezzo={setColoreAttrezzo}
          disposizione={disposizione}
          setDisposizione={setDisposizione}
          quanti={quanti}
          setQuanti={setQuanti}
          forma={forma}
          setForma={setForma}
        />
      )}

      <div className="mx-auto w-full max-w-md">
        <CampoMetri
          mostraConfini
          misure={m}
          vista={vista}
          svgRef={svg}
          className="w-full rounded-2xl"
          onPointerDown={giu}
          onPointerMove={muovi}
          onPointerUp={su}
          onContextMenu={(e) => e.preventDefault()}
          onPointerCancel={() => {
            const g = gesto.current;
            if (g?.tipo === "sposta") clearTimeout(g.timer);
            gesto.current = null;
            setBozza(null);
            setAnteprima([]);
            setLazo(null);
            setGuide({});
            setInMoto(null);
            setRiferimento(null);
          }}
          style={{ maxHeight: "70vh" }}
        >
          <ZoneOccupate zone={occupate} u={u} />
          {modo === "zona" ? (
            <>
              {porzione ? <Fuori r={porzione} m={m} opacita={0.35} /> : null}
              {valore.area && !bozza ? (
                <>
                  <Fuori r={valore.area} m={m} opacita={0.45} />
                  <rect x={valore.area.x} y={valore.area.y} width={valore.area.w} height={valore.area.h} fill="none" stroke="#fde047" strokeWidth={u * 0.25} />
                  <Etichetta x={valore.area.x + valore.area.w / 2} y={valore.area.y + valore.area.h / 2} u={u}>
                    {misuraTesto(valore.area)}
                  </Etichetta>
                </>
              ) : null}
              {bozza ? (
                <>
                  <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.2} stroke="#fde047" strokeWidth={u * 0.25} />
                  <Etichetta x={bozza.x + bozza.w / 2} y={bozza.y + bozza.h / 2} u={u}>
                    {misuraTesto(arrotonda(bozza, m))}
                  </Etichetta>
                </>
              ) : null}
            </>
          ) : (
            <>
              {griglia > 0 ? <Griglia area={area} passo={griglia} u={u} /> : null}
              {valore.area ? <rect x={area.x} y={area.y} width={area.w} height={area.h} fill="none" stroke="white" strokeWidth={u * 0.15} strokeDasharray={`${u * 0.8} ${u * 0.5}`} /> : null}
              {/* prima le aree, poi gli attrezzi, sopra giocatori e frecce */}
              {valore.elementi
                .map((e, i) => ({ e, i }))
                .sort((a, b) => (a.e.t === "zona" ? 0 : eDiSpazio(a.e) ? 1 : 2) - (b.e.t === "zona" ? 0 : eDiSpazio(b.e) ? 1 : 2))
                .map(({ e, i }) => (
                  <g key={i} opacity={delLivello(e) ? 1 : 0.45}>
                    <DisegnoElemento e={e} u={u} selezionato={selezionati.includes(i)} />
                  </g>
                ))}
              {disposizione === "forma" && anteprima.length > 2 ? (
                <polygon
                  points={anteprima.map((a) => `${centro(a).x},${centro(a).y}`).join(" ")}
                  fill="white"
                  fillOpacity={0.08}
                  stroke="white"
                  strokeOpacity={0.7}
                  strokeWidth={u * 0.08}
                  strokeDasharray={`${u * 0.35} ${u * 0.25}`}
                  pointerEvents="none"
                />
              ) : null}
              {anteprima.map((a, k) => (
                <g key={k} opacity={0.75}>
                  <DisegnoElemento e={a} u={u} />
                </g>
              ))}
              {riferimento ? <Riferimento r={riferimento} area={area} u={u} /> : null}
              {guide.x !== undefined ? <line x1={guide.x} y1={area.y - u} x2={guide.x} y2={area.y + area.h + u} stroke="#ef4444" strokeWidth={u * 0.1} strokeDasharray={`${u * 0.5} ${u * 0.3}`} /> : null}
              {guide.y !== undefined ? <line x1={area.x - u} y1={guide.y} x2={area.x + area.w + u} y2={guide.y} stroke="#ef4444" strokeWidth={u * 0.1} strokeDasharray={`${u * 0.5} ${u * 0.3}`} /> : null}
              {mostraDistanze
                ? (() => {
                    const uno = selezionati.length === 1 ? valore.elementi[selezionati[0]] : null;
                    const rif = inMoto ?? (uno && uno.t !== "freccia" && uno.t !== "zona" ? { p: centro(uno), escludi: selezionati } : null);
                    return rif ? <Distanze da={rif.p} elementi={valore.elementi} escludi={rif.escludi} area={area} u={u} /> : null;
                  })()
                : null}
              {lazo ? <rect x={lazo.x} y={lazo.y} width={lazo.w} height={lazo.h} fill="#fde047" fillOpacity={0.12} stroke="#fde047" strokeWidth={u * 0.12} strokeDasharray={`${u * 0.4} ${u * 0.3}`} /> : null}
              {distanza ? (
                <Etichetta x={area.x + area.w / 2} y={area.y + u * 1.6} u={u}>
                  {distanza}
                </Etichetta>
              ) : null}
            </>
          )}
        </CampoMetri>
      </div>

      {domanda ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-300 bg-sky-50 p-2 text-xs">
          <span className="w-full font-bold">Questo elemento fa parte di una figura. Cosa selezioni?</span>
          <button type="button" onClick={() => rispondi(true)} className="rounded-lg bg-sky-700 px-3 py-1.5 font-bold text-white">
            Tutta la figura ({figuraDi(domanda.i).length})
          </button>
          <button type="button" onClick={() => rispondi(false)} className="rounded-lg border border-sky-700 bg-white px-3 py-1.5 font-bold text-sky-800">
            Solo l&apos;elemento
          </button>
          <button type="button" onClick={() => setDomanda(null)} className="ml-auto px-1 font-bold text-slate-500" aria-label="Annulla">
            ✕
          </button>
        </div>
      ) : null}

      {/* Elementi selezionati */}
      {modo !== "zona" && sel.length ? (
        <Selezione
          sel={sel}
          onColoreAttrezzo={(c) => modificaSel((e) => ("c" in e && e.t !== "giocatore" && e.t !== "palla" ? ({ ...e, c } as Elemento) : e))}
          onColoreGiocatore={(c) => modificaSel((e) => (e.t === "giocatore" ? { ...e, c } : e))}
          onNumero={(n) => modificaSel((e) => (e.t === "giocatore" ? { ...e, n: n || undefined } : e))}
          onRuota={(d) =>
            modificaSel((e) =>
              e.t === "porta" || e.t === "porticina" ? { ...e, r: (e.r + d + 360) % 360 } : e.t === "ostacolo" ? { ...e, r: ((e.r ?? 0) + d + 360) % 360 } : e,
            )
          }
          onAllinea={allinea}
          onDistribuisci={distribuisci}
          onDuplica={duplica}
          onForma={formaRegolare}
          onTogli={togli}
          onSciogli={
            sel.some((e) => e.g)
              ? () => impostaElementi(valore.elementi.map((e, i) => (selezionati.includes(i) && e.g ? (({ g: _g, ...resto }) => (void _g, resto as Elemento))(e) : e)))
              : undefined
          }
          onChiudi={() => setSelezionati([])}
        />
      ) : null}

      {modo === "zona" ? (
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
          <span>{valore.area ? `Spazio: ${misuraTesto(valore.area)}` : "Scegli una zona pronta o trascina sul campo per disegnarla."}</span>
          <button
            type="button"
            onClick={() => {
              setModo("materiali");
              setStrumento("cono");
              requestAnimationFrame(() => svg.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
            }}
            className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
          >
            Materiali →
          </button>
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500">
            {strumento === "sposta"
              ? "Tocca un elemento per selezionarlo, tienilo premuto per aggiungerlo alla selezione, trascinalo per spostarlo. Trascina sul vuoto per selezionarne tanti."
              : eFreccia(strumento) || strumento === "zona"
                ? "Trascina dal punto di partenza a quello di arrivo."
                : disposizione === "fila"
                  ? `Trascina da dove inizia a dove finisce la fila: ne metto ${quanti}.`
                  : disposizione === "forma"
                    ? "Tocca il centro della forma e trascina fino a un vertice: decidi grandezza e rotazione."
                    : disposizione === "angoli"
                    ? "Trascina per disegnare il rettangolo: metto un elemento per angolo."
                    : "Tocca il campo per posare. Trascina un elemento per spostarlo, tienilo premuto per selezionarne più di uno."}
          </p>
          {/* Aiuti per allineare */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setMostraDistanze(!mostraDistanze)}
              aria-pressed={mostraDistanze}
              className={`rounded-full border px-2.5 py-1 font-semibold ${mostraDistanze ? "border-sky-600 bg-sky-50 text-sky-800" : "border-slate-300 bg-white text-slate-600"}`}
            >
              {mostraDistanze ? "✓ " : ""}Mostra distanze
            </button>
            <button
              type="button"
              onClick={() => setAggancio(!aggancio)}
              aria-pressed={aggancio}
              className={`rounded-full border px-2.5 py-1 font-semibold ${aggancio ? "border-red-500 bg-red-50 text-red-700" : "border-slate-300 bg-white text-slate-600"}`}
            >
              {aggancio ? "✓ " : ""}Aggancia a linee ed elementi
            </button>
            <span className="ml-1 font-semibold text-slate-500">Griglia</span>
            {[0, 1, 2, 5].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGriglia(g)}
                className={`rounded-full border px-2.5 py-1 font-semibold ${griglia === g ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-600"}`}
              >
                {g ? `${g} m` : "Libera"}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button type="button" onClick={annulla} disabled={!storia.length} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold disabled:opacity-40">
              ↶ Annulla
            </button>
            <button type="button" onClick={selezionaTutti} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold">
              Seleziona tutto
            </button>
            <button
              type="button"
              onClick={() => {
                const resto = valore.elementi.filter((e) => !delLivello(e));
                if (resto.length !== valore.elementi.length && confirm(`Togliere tutti i ${livelloSpazio ? "materiali" : "giocatori e movimenti"}?`)) {
                  impostaElementi(resto);
                  setSelezionati([]);
                }
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
            >
              Pulisci
            </button>
          </div>
        </>
      )}

    </div>
  );
}

function Selezione({
  sel,
  onColoreAttrezzo,
  onColoreGiocatore,
  onNumero,
  onRuota,
  onAllinea,
  onDistribuisci,
  onDuplica,
  onForma,
  onSciogli,
  onTogli,
  onChiudi,
}: {
  sel: Elemento[];
  onColoreAttrezzo: (c: number) => void;
  onColoreGiocatore: (c: ColoreGiocatore) => void;
  onNumero: (n: string) => void;
  onRuota: (gradi: number) => void;
  onAllinea: (asse: "x" | "y") => void;
  onDistribuisci: (asse: "x" | "y") => void;
  onDuplica: () => void;
  onForma: () => void;
  onSciogli?: () => void;
  onTogli: () => void;
  onChiudi: () => void;
}) {
  const uno = sel.length === 1 ? sel[0] : null;
  const attrezzi = sel.some((e) => ["cono", "cinesino", "paletto", "ostacolo", "zona"].includes(e.t));
  const giocatori = sel.some((e) => e.t === "giocatore");
  const ruotabili = sel.some((e) => e.t === "porta" || e.t === "porticina" || e.t === "ostacolo");
  const bottone = "rounded-md border border-slate-300 bg-white px-2 py-1 font-bold";
  const nome = uno ? (uno.t === "freccia" ? uno.s : uno.t) : `${sel.length} elementi`;
  return (
    <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-2 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-bold capitalize">{nome}</span>
        <button type="button" onClick={onChiudi} className="ml-auto px-1 font-bold text-slate-500" aria-label="Chiudi selezione">
          ✕
        </button>
      </div>
      {attrezzi ? (
        <div className="flex flex-wrap gap-1.5">
          {COLORI_ATTREZZO.map((c, k) => (
            <button
              key={c}
              type="button"
              onClick={() => onColoreAttrezzo(k)}
              className={`h-7 w-7 rounded-full border border-slate-400 ${uno && "c" in uno && uno.c === k ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
              style={{ backgroundColor: c }}
              aria-label={NOMI_COLORI_ATTREZZO[k]}
              title={NOMI_COLORI_ATTREZZO[k]}
            />
          ))}
        </div>
      ) : null}
      {giocatori ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(COLORI_GIOCATORE) as ColoreGiocatore[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onColoreGiocatore(c)}
              className={`h-7 w-7 rounded-full border border-slate-400 ${uno?.t === "giocatore" && uno.c === c ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
              style={{ backgroundColor: COLORI_GIOCATORE[c] }}
              aria-label={NOMI_COLORE[c]}
            />
          ))}
          {uno?.t === "giocatore" ? (
            <input
              value={uno.n ?? ""}
              onChange={(e) => onNumero(e.target.value.slice(0, 3))}
              placeholder="N°"
              className="w-12 rounded-md border border-slate-300 px-1.5 py-1"
              aria-label="Numero o lettera"
            />
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {ruotabili ? (
          <>
            <button type="button" onClick={() => onRuota(-45)} className={bottone}>
              ⟲ 45°
            </button>
            <button type="button" onClick={() => onRuota(45)} className={bottone}>
              ⟳ 45°
            </button>
          </>
        ) : null}
        {sel.length > 1 ? (
          <>
            <button type="button" onClick={() => onAllinea("y")} className={bottone} title="Stessa altezza">
              ⇹ Allinea in riga
            </button>
            <button type="button" onClick={() => onAllinea("x")} className={bottone} title="Stessa colonna">
              ⇅ Allinea in colonna
            </button>
          </>
        ) : null}
        {sel.length > 2 ? (
          <>
            <button type="button" onClick={() => onDistribuisci("x")} className={bottone}>
              ↔ Stessa distanza in orizzontale
            </button>
            <button type="button" onClick={() => onDistribuisci("y")} className={bottone}>
              ↕ Stessa distanza in verticale
            </button>
          </>
        ) : null}
        {sel.filter((e) => e.t !== "freccia" && e.t !== "zona").length > 2 ? (
          <button type="button" onClick={onForma} className={bottone} title="Li mette ai vertici di una forma regolare">
            ⬠ Forma regolare ({sel.filter((e) => e.t !== "freccia" && e.t !== "zona").length} vertici)
          </button>
        ) : null}
        {onSciogli ? (
          <button type="button" onClick={onSciogli} className={bottone} title="Gli elementi non fanno più parte di una figura">
            ✂ Sciogli figura
          </button>
        ) : null}
        <button type="button" onClick={onDuplica} className={bottone}>
          ⧉ Duplica
        </button>
        <button type="button" onClick={onTogli} className="rounded-md border border-red-300 bg-white px-2 py-1 font-bold text-red-700">
          Togli
        </button>
      </div>
    </div>
  );
}

// Distanze in metri dal punto agli elementi più vicini (al massimo 3) e ai
// due bordi più vicini dello spazio
function Distanze({ da, elementi, escludi, area, u }: { da: Punto; elementi: Elemento[]; escludi: number[]; area: Rettangolo; u: number }) {
  const vicini = elementi
    .map((e, i) => ({ e, i }))
    .filter(({ e, i }) => !escludi.includes(i) && e.t !== "freccia" && e.t !== "zona")
    .map(({ e }) => ({ p: centro(e), d: Math.hypot(centro(e).x - da.x, centro(e).y - da.y) }))
    .filter((v) => v.d >= 0.3)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const dentro = da.x >= area.x && da.x <= area.x + area.w && da.y >= area.y && da.y <= area.y + area.h;
  const sx = da.x - area.x;
  const dx = area.x + area.w - da.x;
  const sy = da.y - area.y;
  const dy = area.y + area.h - da.y;
  const bordi = dentro
    ? [
        sx <= dx ? { p: { x: area.x, y: da.y }, d: sx } : { p: { x: area.x + area.w, y: da.y }, d: dx },
        sy <= dy ? { p: { x: da.x, y: area.y }, d: sy } : { p: { x: da.x, y: area.y + area.h }, d: dy },
      ].filter((b) => b.d >= 0.3)
    : [];
  const testo = (d: number) => `${d < 10 ? tondo(d) : Math.round(d)} m`;
  return (
    <g pointerEvents="none">
      {bordi.map((b, k) => (
        <g key={`b${k}`}>
          <line x1={da.x} y1={da.y} x2={b.p.x} y2={b.p.y} stroke="white" strokeOpacity={0.8} strokeWidth={u * 0.08} strokeDasharray={`${u * 0.25} ${u * 0.25}`} />
          <Quota x={(da.x + b.p.x) / 2} y={(da.y + b.p.y) / 2} u={u} chiara>
            {testo(b.d)}
          </Quota>
        </g>
      ))}
      {vicini.map((v, k) => (
        <g key={`e${k}`}>
          <line x1={da.x} y1={da.y} x2={v.p.x} y2={v.p.y} stroke="#38bdf8" strokeWidth={u * 0.1} strokeDasharray={`${u * 0.35} ${u * 0.2}`} />
          <Quota x={(da.x + v.p.x) / 2} y={(da.y + v.p.y) / 2} u={u}>
            {testo(v.d)}
          </Quota>
        </g>
      ))}
    </g>
  );
}

function Quota({ x, y, u, chiara = false, children }: { x: number; y: number; u: number; chiara?: boolean; children: string }) {
  const w = u * (0.55 * children.length + 0.5);
  return (
    <g>
      <rect x={x - w / 2} y={y - u * 0.6} width={w} height={u * 1.2} rx={u * 0.35} fill={chiara ? "#f8fafc" : "#0c4a6e"} fillOpacity={0.9} />
      <text x={x} y={y + u * 0.33} textAnchor="middle" fontSize={u * 0.9} fontWeight={700} fill={chiara ? "#0f172a" : "white"}>
        {children}
      </text>
    </g>
  );
}

// Righe di riferimento dal punto di partenza di una linea: orizzontale,
// verticale e diagonali leggere; quella su cui la linea è agganciata in rosso
function Riferimento({ r, area, u }: { r: { da: Punto; dir?: number }; area: Rettangolo; u: number }) {
  const l = Math.hypot(area.w, area.h);
  return (
    <g pointerEvents="none">
      {[0, 45, 90, 135].map((d) => {
        const t = (d * Math.PI) / 180;
        const attiva = r.dir !== undefined && r.dir % 180 === d;
        return (
          <line
            key={d}
            x1={r.da.x - l * Math.cos(t)}
            y1={r.da.y - l * Math.sin(t)}
            x2={r.da.x + l * Math.cos(t)}
            y2={r.da.y + l * Math.sin(t)}
            stroke={attiva ? "#ef4444" : "white"}
            strokeOpacity={attiva ? 0.95 : d % 90 === 0 ? 0.45 : 0.22}
            strokeWidth={u * (attiva ? 0.12 : 0.07)}
            strokeDasharray={`${u * 0.5} ${u * 0.3}`}
          />
        );
      })}
      <circle cx={r.da.x} cy={r.da.y} r={u * 0.3} fill="white" stroke="#ef4444" strokeWidth={u * 0.08} />
    </g>
  );
}

function Griglia({ area, passo, u }: { area: Rettangolo; passo: number; u: number }) {
  const xs = Array.from({ length: Math.floor(area.w / passo) + 1 }, (_, k) => area.x + k * passo);
  const ys = Array.from({ length: Math.floor(area.h / passo) + 1 }, (_, k) => area.y + k * passo);
  return (
    <g pointerEvents="none" stroke="white" strokeOpacity={0.22} strokeWidth={u * 0.05}>
      {xs.map((x) => (
        <line key={`x${x}`} x1={x} y1={area.y} x2={x} y2={area.y + area.h} />
      ))}
      {ys.map((y) => (
        <line key={`y${y}`} x1={area.x} y1={y} x2={area.x + area.w} y2={y} />
      ))}
    </g>
  );
}

function Strumenti({
  livello,
  strumento,
  setStrumento,
  colore,
  setColore,
  coloreAttrezzo,
  setColoreAttrezzo,
  disposizione,
  setDisposizione,
  quanti,
  setQuanti,
  forma,
  setForma,
}: {
  livello: Livello;
  strumento: Strumento;
  setStrumento: (s: Strumento) => void;
  colore: ColoreGiocatore;
  setColore: (c: ColoreGiocatore) => void;
  coloreAttrezzo: number;
  setColoreAttrezzo: (c: number) => void;
  disposizione: Disposizione;
  setDisposizione: (d: Disposizione) => void;
  quanti: number;
  setQuanti: (n: number) => void;
  forma: Forma;
  setForma: (f: Forma) => void;
}) {
  const bottone = (id: Strumento, nome: string, icona: ReactNode, vista = "-2 -2 4 4") => (
    <button
      key={id}
      type="button"
      onClick={() => setStrumento(id)}
      className={`flex min-w-[3.6rem] flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-bold ${
        strumento === id ? "bg-emerald-700 text-white shadow" : "bg-white text-slate-700"
      }`}
    >
      <svg viewBox={vista} className="h-7 w-7">
        <rect x={-2} y={-2} width={4} height={4} rx={0.7} fill="#15803d" />
        {icona}
      </svg>
      {nome}
    </button>
  );
  const esempio = (t: TipoAttrezzo): Elemento => {
    if (t === "porta" || t === "porticina") return { t, x: 0, y: 0.6, r: 0 };
    if (t === "palla") return { t, x: 0, y: 0 };
    return { t, x: 0, y: t === "paletto" ? 0.9 : t === "cono" ? 0.2 : 0, c: coloreAttrezzo, r: 0 };
  };
  return (
    <div className="space-y-1.5">
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="flex w-max gap-1 rounded-2xl bg-slate-100 p-1">
          {bottone("sposta", "Seleziona", <path d="M-1.2,-1.6 L1.2,0.2 L0.1,0.3 L0.8,1.6 L0.3,1.8 L-0.3,0.6 L-1.2,1.3 Z" fill="white" />)}
          {livello === "movimenti"
            ? bottone("giocatore", "Giocatore", <DisegnoElemento e={{ t: "giocatore", x: 0, y: 0, c: colore }} u={1.2} />)
            : null}
          {ATTREZZI.filter((a) => (a.id === "palla") === (livello === "movimenti")).map((a) =>
            bottone(a.id, a.nome, <DisegnoElemento e={esempio(a.id)} u={a.id === "porta" ? 0.5 : a.id === "porticina" ? 0.9 : 1.15} />),
          )}
          {livello === "movimenti"
            ? FRECCE.map((f) => bottone(f.id, f.nome, <DisegnoElemento e={{ t: "freccia", s: f.id, x1: -1.5, y1: 1.3, x2: 1.5, y2: -1.3 }} u={1.1} />))
            : bottone(
                "zona",
                "Area",
                <rect x={-1.5} y={-1.2} width={3} height={2.4} fill={COLORI_ATTREZZO[coloreAttrezzo]} fillOpacity={0.35} stroke={COLORI_ATTREZZO[coloreAttrezzo]} strokeWidth={0.2} strokeDasharray="0.5 0.3" />,
              )}
        </div>
      </div>

      {strumento === "giocatore" ? (
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(COLORI_GIOCATORE) as ColoreGiocatore[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColore(c)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${colore === c ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}
            >
              <span className="h-3 w-3 rounded-full border border-slate-400" style={{ backgroundColor: COLORI_GIOCATORE[c] }} />
              {NOMI_COLORE[c]}
            </button>
          ))}
        </div>
      ) : null}

      {colorabile(strumento) ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {COLORI_ATTREZZO.map((c, k) => (
            <button
              key={c}
              type="button"
              onClick={() => setColoreAttrezzo(k)}
              className={`h-7 w-7 rounded-full border border-slate-400 ${coloreAttrezzo === k ? "ring-2 ring-slate-900 ring-offset-2" : ""}`}
              style={{ backgroundColor: c }}
              aria-label={NOMI_COLORI_ATTREZZO[k]}
              aria-pressed={coloreAttrezzo === k}
              title={NOMI_COLORI_ATTREZZO[k]}
            />
          ))}
        </div>
      ) : null}

      {inSerie(strumento) ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              ["singolo", "Uno alla volta"],
              ["fila", "In fila"],
              ["angoli", "4 angoli"],
              ["forma", "Forma"],
            ] as const
          ).map(([id, t]) => (
            <button
              key={id}
              type="button"
              onClick={() => setDisposizione(id)}
              className={`rounded-full border px-2.5 py-1 font-semibold ${disposizione === id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-600"}`}
            >
              {t}
            </button>
          ))}
          {disposizione === "forma" ? (
            <div className="flex w-full flex-wrap gap-1.5">
              {FORME.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setForma(f.id)}
                  className={`flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold ${forma === f.id ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-600"}`}
                >
                  <svg viewBox="-1.2 -1.2 2.4 2.4" className="h-3.5 w-3.5" aria-hidden>
                    {f.lati ? (
                      <polygon points={vertici({ x: 0, y: 0 }, 1, f.lati, -90 + f.giro).map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={0.22} />
                    ) : (
                      <circle r={1} fill="none" stroke="currentColor" strokeWidth={0.22} />
                    )}
                  </svg>
                  {f.nome}
                </button>
              ))}
            </div>
          ) : null}
          {disposizione === "fila" || (disposizione === "forma" && forma === "cerchio") ? (
            <span className="flex items-center overflow-hidden rounded-full border border-slate-300 bg-white">
              <button type="button" onClick={() => setQuanti(Math.max(2, quanti - 1))} className="px-2 py-1 font-bold" aria-label="Uno in meno">
                −
              </button>
              <span className="w-6 text-center font-bold tabular-nums">{quanti}</span>
              <button type="button" onClick={() => setQuanti(Math.min(30, quanti + 1))} className="px-2 py-1 font-bold" aria-label="Uno in più">
                +
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// Oscura il campo fuori da un rettangolo
function Fuori({ r, m, opacita }: { r: Rettangolo; m: { lunghezza: number; larghezza: number }; opacita: number }) {
  const d = `M0,0 H${m.larghezza} V${m.lunghezza} H0 Z M${r.x},${r.y} V${r.y + r.h} H${r.x + r.w} V${r.y} Z`;
  return <path d={d} fill="#0f172a" fillOpacity={opacita} fillRule="evenodd" />;
}

function Etichetta({ x, y, u, children }: { x: number; y: number; u: number; children: ReactNode }) {
  const w = Math.max(u * 6.8, (typeof children === "string" ? children.length : 8) * u * 0.68 + u * 1.4);
  return (
    <g>
      <rect x={x - w / 2} y={y - u * 0.9} width={w} height={u * 1.8} rx={u * 0.5} fill="#0f172a" fillOpacity={0.75} />
      <text x={x} y={y + u * 0.45} textAnchor="middle" fontSize={u * 1.2} fontWeight={700} fill="white">
        {children}
      </text>
    </g>
  );
}

function Chip({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${attivo ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
    >
      {children}
    </button>
  );
}

// Porzione di campo dell'allenamento: pronta o disegnata trascinando.
// Invia "porzione" come JSON (null = tutto il campo).
export function EditorPorzione({ misure: m, iniziale }: { misure: { lunghezza: number; larghezza: number }; iniziale: Rettangolo | null }) {
  const [porzione, setPorzione] = useState<Rettangolo | null>(iniziale);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const u = unitaVista({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza });

  function punto(e: EventoPuntatore) {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: Math.min(m.larghezza, Math.max(0, p.x)), y: Math.min(m.lunghezza, Math.max(0, p.y)) };
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name="porzione" value={JSON.stringify(porzione)} />
      <div className="flex flex-wrap gap-1.5">
        {porzioniPronte(m).map((p) => {
          const r = arrotonda(p.r, m);
          const attivo = p.id === "intero" ? !porzione : Boolean(porzione && porzione.x === r.x && porzione.y === r.y && porzione.w === r.w && porzione.h === r.h);
          return (
            <Chip key={p.id} attivo={attivo} onClick={() => setPorzione(p.id === "intero" ? null : r)}>
              {p.nome}
            </Chip>
          );
        })}
      </div>
      <CampoMetri
          mostraConfini
        misure={m}
        svgRef={svg}
        className="mx-auto w-full max-w-xs rounded-2xl"
        onPointerDown={(e) => {
          const p = punto(e);
          if (!p) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          inizio.current = p;
          setBozza({ ...p, w: 0, h: 0 });
        }}
        onPointerMove={(e) => {
          const a = inizio.current;
          const p = punto(e);
          if (!a || !p) return;
          setBozza({ x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) });
        }}
        onPointerUp={() => {
          inizio.current = null;
          if (bozza && bozza.w >= 3 && bozza.h >= 3) setPorzione(arrotonda(bozza, m));
          setBozza(null);
        }}
      >
        {porzione && !bozza ? (
          <>
            <Fuori r={porzione} m={m} opacita={0.5} />
            <rect x={porzione.x} y={porzione.y} width={porzione.w} height={porzione.h} fill="none" stroke="#fde047" strokeWidth={u * 0.25} />
            <Etichetta x={porzione.x + porzione.w / 2} y={porzione.y + porzione.h / 2} u={u}>
              {misuraTesto(porzione)}
            </Etichetta>
          </>
        ) : null}
        {bozza ? (
          <>
            <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.2} stroke="#fde047" strokeWidth={u * 0.25} />
            <Etichetta x={bozza.x + bozza.w / 2} y={bozza.y + bozza.h / 2} u={u}>
              {misuraTesto(arrotonda(bozza, m))}
            </Etichetta>
          </>
        ) : null}
      </CampoMetri>
      <p className="text-center text-xs text-slate-500">
        Campo {misuraTesto({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza })} · trascina per disegnare una porzione
      </p>
    </div>
  );
}
