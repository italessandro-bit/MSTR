-- =====================================================================
-- MSTR – Migrazione 0024: configurazioni dei campi
-- Un campo si può dividere in parti, per gli allenamenti (metà, terzi,
-- quarti, libera) o per le partite (campo intero, due campi a 7 in
-- orizzontale, un campo a 9 in verticale...). parti è un elenco:
--   [{nome, area {x,y,w,h} in metri, formato 3..11|null,
--     orientamento 'verticale'|'orizzontale'}]
-- Un'attività può indicare la configurazione e la parte in cui si svolge.
-- =====================================================================

begin;

create table public.configurazione_campo (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  campo_id uuid not null,
  nome text not null check (length(trim(nome)) > 0),
  uso text not null check (uso in ('allenamento', 'partita')),
  parti jsonb not null default '[]'::jsonb,
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (campo_id, societa_id) references public.campo (id, societa_id),
  unique (id, societa_id)
);
create index configurazione_campo_campo_idx on public.configurazione_campo (campo_id, uso, ordine);

create trigger tracciamento before insert or update on public.configurazione_campo
  for each row execute function public.imposta_tracciamento();
create trigger registro after insert or update or delete on public.configurazione_campo
  for each row execute function public.registra_modifica();
alter table public.configurazione_campo enable row level security;
create policy configurazione_campo_lettura on public.configurazione_campo for select to authenticated
  using (societa_id in (select public.mie_societa()));
create policy configurazione_campo_inserimento on public.configurazione_campo for insert to authenticated
  with check (public.puo_gestire(societa_id));
create policy configurazione_campo_modifica on public.configurazione_campo for update to authenticated
  using (public.puo_gestire(societa_id)) with check (public.puo_gestire(societa_id));
grant select, insert, update on public.configurazione_campo to authenticated;
revoke all on public.configurazione_campo from anon;

alter table public.attivita add column configurazione_id uuid;
alter table public.attivita add column parte smallint check (parte between 0 and 20);
alter table public.attivita add foreign key (configurazione_id, societa_id)
  references public.configurazione_campo (id, societa_id);

notify pgrst, 'reload schema';

commit;
