-- Distinta di gara: titolari e capitani della convocazione
alter table public.partecipazione
  add column if not exists titolare boolean not null default false,
  add column if not exists fascia text check (fascia in ('capitano', 'vice'));
