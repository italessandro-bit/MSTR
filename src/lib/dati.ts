// Un collegamento uno-a-uno può arrivare dal database come oggetto o come
// elenco di un elemento (dipende da come il database riconosce il legame).
// Questa funzione restituisce sempre il singolo elemento, o null.
export function uno<T>(valore: T | T[] | null | undefined): T | null {
  if (Array.isArray(valore)) return valore[0] ?? null;
  return valore ?? null;
}

type ConProfilo = { profilo_giocatore?: unknown };

// Normalizza il profilo del giocatore dentro una persona letta dal database.
export function conProfilo<P extends ConProfilo>(persona: P): P {
  return { ...persona, profilo_giocatore: uno(persona.profilo_giocatore as never) };
}
