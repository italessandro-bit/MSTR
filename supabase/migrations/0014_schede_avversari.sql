-- =====================================================================
-- MSTR – Migrazione 0014: schede degli avversari
-- Una scheda per ogni avversario di una squadra (come gioca, in jsonb come
-- le tattiche). È la stessa scheda che si vede e si modifica nel piano
-- gara di ogni partita contro quell'avversario: c'è un solo posto.
-- L'avversario si riconosce dal nome (senza maiuscole e spazi doppi).
-- =====================================================================

begin;

create table public.scheda_avversario (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  squadra_id uuid not null,
  nome text not null check (length(trim(nome)) > 0),
  chiave text generated always as (lower(regexp_replace(btrim(nome), '\s+', ' ', 'g'))) stored,
  profilo jsonb not null default '{}'::jsonb,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  unique (squadra_id, chiave)
);

create trigger tracciamento before insert or update on public.scheda_avversario
  for each row execute function public.imposta_tracciamento();
create trigger registro after insert or update or delete on public.scheda_avversario
  for each row execute function public.registra_modifica();
alter table public.scheda_avversario enable row level security;
create policy scheda_avversario_lettura on public.scheda_avversario for select to authenticated
  using (societa_id in (select public.mie_societa()));
create policy scheda_avversario_inserimento on public.scheda_avversario for insert to authenticated
  with check (public.puo_gestire(societa_id));
create policy scheda_avversario_modifica on public.scheda_avversario for update to authenticated
  using (public.puo_gestire(societa_id))
  with check (public.puo_gestire(societa_id));
grant select, insert, update on public.scheda_avversario to authenticated;
revoke all on public.scheda_avversario from anon;
revoke delete, truncate on public.scheda_avversario from authenticated;

-- Le schede già compilate nei piani gara diventano schede dell'avversario
-- (per ogni avversario la più recente)
insert into public.scheda_avversario (societa_id, squadra_id, nome, profilo)
select distinct on (a.squadra_id, lower(regexp_replace(btrim(p.avversario), '\s+', ' ', 'g')))
  pg.societa_id, a.squadra_id, btrim(p.avversario), pg.avversario
from public.piano_gara pg
join public.attivita a on a.id = pg.attivita_id
join public.partita p on p.attivita_id = pg.attivita_id
where pg.avversario <> '{}'::jsonb
order by a.squadra_id, lower(regexp_replace(btrim(p.avversario), '\s+', ' ', 'g')), pg.modificato_il desc
on conflict do nothing;

comment on column public.piano_gara.avversario is
  'Non più usata: la scheda è in scheda_avversario (migrazione 0014).';

notify pgrst, 'reload schema';

commit;
