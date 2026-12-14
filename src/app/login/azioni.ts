"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Esito } from "@/components/modulo-azione";
import { creaClient } from "@/lib/supabase/server";
import { testo } from "@/lib/formato";

export async function accedi(_: Esito, dati: FormData): Promise<Esito> {
  const email = testo(dati.get("email"));
  const password = testo(dati.get("password"));
  if (!email || !password) return { errore: "Inserisci email e password." };

  const supabase = await creaClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { errore: "Email o password non corretti, oppure email non ancora confermata." };
  redirect("/");
}

export async function registrati(_: Esito, dati: FormData): Promise<Esito> {
  const email = testo(dati.get("email"));
  const password = testo(dati.get("password"));
  if (!email || !password) return { errore: "Inserisci email e password." };
  if (password.length < 8) return { errore: "La password deve avere almeno 8 caratteri." };

  const origine = (await headers()).get("origin") ?? "";
  const supabase = await creaClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origine}/auth/callback` },
  });
  if (error) {
    if (error.message.toLowerCase().includes("signups not allowed"))
      return { errore: "Le nuove registrazioni sono disattivate." };
    return { errore: "Registrazione non riuscita: " + error.message };
  }
  if (data.session) redirect("/");
  return { messaggio: "Ti abbiamo inviato un'email: apri il link per confermare l'account, poi accedi." };
}

export async function esci() {
  const supabase = await creaClient();
  await supabase.auth.signOut();
  redirect("/login");
}
