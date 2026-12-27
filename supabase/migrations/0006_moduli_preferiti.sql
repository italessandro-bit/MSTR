-- =====================================================================
-- MSTR – Migrazione 0006: moduli preferiti di una squadra
-- Un preferito è un modulo predefinito (posti vuoto) oppure un modulo
-- costruito da zero (posti = elenco di posizioni con coordinate).
-- =====================================================================

begin;

create table public.modulo_preferito (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  squadra_id uuid not null,
  giocatori_per_parte integer not null check (giocatori_per_parte between 3 and 11),
  nome text not null check (length(trim(nome)) > 0),
  posti jsonb,          -- null = modulo predefinito con questo nome
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id)
);
create index modulo_preferito_squadra_idx on public.modulo_preferito (squadra_id, giocatori_per_parte);

create trigger tracciamento before insert or update on public.modulo_preferito
  for each row execute function public.imposta_tracciamento();
create trigger registro after insert or update or delete on public.modulo_preferito
  for each row execute function public.registra_modifica();

alter table public.modulo_preferito enable row level security;

create policy modulo_preferito_lettura on public.modulo_preferito for select to authenticated
  using (societa_id in (select public.mie_societa()));
create policy modulo_preferito_inserimento on public.modulo_preferito for insert to authenticated
  with check (public.puo_gestire(societa_id));
create policy modulo_preferito_modifica on public.modulo_preferito for update to authenticated
  using (public.puo_gestire(societa_id))
  with check (public.puo_gestire(societa_id));

grant select, insert, update on public.modulo_preferito to authenticated;
revoke all on public.modulo_preferito from anon;
revoke delete, truncate on public.modulo_preferito from authenticated;

commit;
