-- =====================================================================
-- MSTR – Migrazione 0012: zone del campo per le risposte
-- Una risposta della classificazione del gioco può indicare le zone del
-- campo a cui si riferisce: celle di una griglia 5 corridoi x 6 fasce
-- (0 = in alto a sinistra, la squadra descritta attacca verso l'alto).
-- Le schede le mostrano sul campo da calcio.
-- =====================================================================

begin;

alter table public.opzione_gioco
  add column zone smallint[] not null default '{}'
  check (zone <@ array[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29]::smallint[]);

notify pgrst, 'reload schema';

commit;
