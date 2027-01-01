-- =====================================================================
-- MSTR – Migrazione 0028: esercizi della libreria con più stazioni
-- Un esercizio ha una o più stazioni (spazio, disegno, squadre, jolly)
-- e il tempo di rotazione. Le vecchie colonne area/elementi restano per
-- gli esercizi salvati prima (una stazione sola).
-- =====================================================================

begin;

alter table public.esercizio
  add column stazioni jsonb not null default '[]'::jsonb,
  add column rotazione smallint not null default 8 check (rotazione between 1 and 120);

notify pgrst, 'reload schema';

commit;
