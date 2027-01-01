-- MSTR – Migrazione 0020: cosa confina con ogni lato di un campo
-- campo.confini = { alto, basso, sinistra, destra } (testo libero; alto e
-- basso sono i lati delle porte, sinistra e destra i lati lunghi)
begin;
alter table public.campo add column confini jsonb;
notify pgrst, 'reload schema';
commit;
