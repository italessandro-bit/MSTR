"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Evento } from "@/lib/bordocampo/stato";
import { clientBrowser } from "@/lib/supabase/browser";

// Gestisce gli eventi della partita:
// 1. ogni evento compare subito sullo schermo;
// 2. viene salvato sul telefono (così non si perde se cade la rete o si chiude l'app);
// 3. viene inviato al database appena possibile, riprovando da solo.
export function useEventi(attivitaId: string, societaId: string, iniziali: Evento[]) {
  const chiave = `mstr:bordocampo:${attivitaId}`;
  const [eventi, setEventi] = useState<Evento[]>(iniziali);
  const [inAttesa, setInAttesa] = useState<Record<string, Evento>>({});
  const [errore, setErrore] = useState<string | null>(null);
  const invioInCorso = useRef(false);
  const inAttesaRef = useRef(inAttesa);
  useEffect(() => {
    inAttesaRef.current = inAttesa;
  }, [inAttesa]);

  // All'apertura: recupera dal telefono gli eventi non ancora inviati
  useEffect(() => {
    // dopo il primo disegno: la memoria del telefono esiste solo nel browser
    const t = setTimeout(() => {
      try {
        const salvati = JSON.parse(localStorage.getItem(chiave) ?? "{}") as Record<string, Evento>;
        if (Object.keys(salvati).length > 0) {
          setInAttesa(salvati);
          setEventi((attuali) => unisci(attuali, Object.values(salvati)));
        }
      } catch {
        // memoria del telefono non disponibile: si lavora solo online
      }
    }, 0);
    return () => clearTimeout(t);
  }, [chiave]);

  const memorizza = useCallback(
    (coda: Record<string, Evento>) => {
      try {
        if (Object.keys(coda).length === 0) localStorage.removeItem(chiave);
        else localStorage.setItem(chiave, JSON.stringify(coda));
      } catch {
        // ignorato
      }
    },
    [chiave],
  );

  const invia = useCallback(async () => {
    const coda = inAttesaRef.current;
    const righe = Object.values(coda);
    if (righe.length === 0 || invioInCorso.current) return;
    invioInCorso.current = true;
    try {
      const { error } = await clientBrowser()
        .from("evento_partita")
        .upsert(
          righe.map((e) => ({
            id: e.id,
            societa_id: societaId,
            attivita_id: attivitaId,
            tipo: e.tipo,
            tempo: e.tempo,
            minuto: e.minuto,
            istante: e.istante,
            persona_id: e.persona_id,
            persona2_id: e.persona2_id,
            dettagli: e.dettagli,
            annullato: e.annullato,
          })),
          { onConflict: "id" },
        );
      if (error) {
        setErrore(error.code === "42501" ? "Non hai i permessi per registrare eventi." : "Salvataggio non riuscito, riprovo…");
        return;
      }
      setErrore(null);
      setInAttesa((attuale) => {
        const resto = { ...attuale };
        // tolgo solo le versioni inviate (un evento può essere cambiato nel frattempo)
        for (const r of righe) if (resto[r.id] === r) delete resto[r.id];
        memorizza(resto);
        return resto;
      });
    } catch {
      setErrore("Senza connessione: gli eventi restano sul telefono e verranno inviati.");
    } finally {
      invioInCorso.current = false;
    }
  }, [attivitaId, societaId, memorizza]);

  // Riprova periodicamente e quando torna la connessione
  useEffect(() => {
    if (Object.keys(inAttesa).length === 0) return;
    const subito = setTimeout(() => void invia(), 0);
    const timer = setInterval(() => void invia(), 5000);
    const online = () => void invia();
    window.addEventListener("online", online);
    return () => {
      clearTimeout(subito);
      clearInterval(timer);
      window.removeEventListener("online", online);
    };
  }, [inAttesa, invia]);

  const metti = useCallback(
    (e: Evento) => {
      setEventi((attuali) => unisci(attuali, [e]));
      setInAttesa((attuale) => {
        const coda = { ...attuale, [e.id]: e };
        memorizza(coda);
        return coda;
      });
    },
    [memorizza],
  );

  const registra = useCallback(
    (e: Omit<Evento, "id" | "istante" | "annullato" | "dettagli"> & { dettagli?: Record<string, unknown> }) => {
      const nuovo: Evento = {
        ...e,
        dettagli: e.dettagli ?? {},
        id: crypto.randomUUID(),
        istante: new Date().toISOString(),
        annullato: false,
      };
      metti(nuovo);
      return nuovo;
    },
    [metti],
  );

  const modifica = useCallback(
    (id: string, cambi: Partial<Pick<Evento, "dettagli" | "annullato" | "persona2_id" | "istante" | "minuto" | "tempo">>) => {
      const attuale = eventi.find((e) => e.id === id);
      if (attuale) metti({ ...attuale, ...cambi });
    },
    [eventi, metti],
  );

  return { eventi, registra, modifica, inAttesa: Object.keys(inAttesa).length, errore };
}

function unisci(base: Evento[], nuovi: Evento[]): Evento[] {
  const mappa = new Map(base.map((e) => [e.id, e]));
  for (const e of nuovi) mappa.set(e.id, e);
  return [...mappa.values()];
}
