-- =====================================================================
-- MSTR – Migrazione 0002: accesso dell'app alle tabelle
-- Concede agli utenti autenticati l'uso delle tabelle tramite l'app.
-- Cosa ciascuno può vedere o modificare resta deciso dalla sicurezza
-- per riga (RLS) definita nella migrazione 0001.
-- Si può eseguire più volte senza effetti collaterali.
-- =====================================================================

begin;

grant usage on schema public to authenticated;

grant select, insert, update on
  public.societa, public.ruolo_assegnato, public.stagione, public.categoria,
  public.ruolo_staff, public.squadra, public.squadra_stagione, public.persona,
  public.profilo_giocatore, public.appartenenza, public.identificativo_esterno
  to authenticated;

grant select on public.registro_modifiche to authenticated;

-- Nessun accesso per chi non ha effettuato l'accesso
revoke all on
  public.societa, public.ruolo_assegnato, public.stagione, public.categoria,
  public.ruolo_staff, public.squadra, public.squadra_stagione, public.persona,
  public.profilo_giocatore, public.appartenenza, public.identificativo_esterno,
  public.registro_modifiche
  from anon;

-- Nessuno cancella: i dati si archiviano
revoke delete, truncate on
  public.societa, public.ruolo_assegnato, public.stagione, public.categoria,
  public.ruolo_staff, public.squadra, public.squadra_stagione, public.persona,
  public.profilo_giocatore, public.appartenenza, public.identificativo_esterno,
  public.registro_modifiche
  from authenticated;

grant execute on function public.mie_societa() to authenticated;
grant execute on function public.ha_ruolo(uuid, public.ruolo_sistema[]) to authenticated;
grant execute on function public.puo_gestire(uuid) to authenticated;

commit;
