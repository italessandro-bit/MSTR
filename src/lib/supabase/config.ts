// Valori pubblici del progetto Supabase: sono pensati per stare nell'app.
// La protezione dei dati è garantita dalla sicurezza per riga (RLS) nel database.
// NON inserire qui chiavi segrete (secret / service_role) né password.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://owryuwwwhkzlvdajotps.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_rXhcykYojNCNDNeGbYd4OQ_8W-Tzb1M";
