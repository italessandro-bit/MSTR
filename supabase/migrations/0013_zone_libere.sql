-- =====================================================================
-- MSTR – Migrazione 0013: niente zone preimpostate sulle risposte
-- Le zone si disegnano liberamente sul campo, scheda per scheda
-- (dentro il profilo in jsonb): la colonna introdotta in 0012 non serve.
-- =====================================================================

begin;

alter table public.opzione_gioco drop column zone;

notify pgrst, 'reload schema';

commit;
