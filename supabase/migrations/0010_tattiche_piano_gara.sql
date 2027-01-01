-- =====================================================================
-- MSTR – Migrazione 0010: tattiche della squadra e piano gara
-- Una tattica descrive come gioca la nostra squadra (modulo, alternative
-- con i loro "SE", costruzione, sviluppo, conclusione). Una è la principale.
-- Il piano gara di una partita contiene la scheda dell'avversario e una
-- copia della tattica scelta, modificabile solo per quella partita.
-- Il contenuto è in jsonb: la classificazione vive nell'app (lib/piano-gara.ts).
-- =====================================================================

begin;

create table public.tattica (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  squadra_id uuid not null,
  nome text not null check (length(trim(nome)) > 0),
  principale boolean not null default false,
  giocatori_per_parte integer not null default 11 check (giocatori_per_parte between 3 and 11),
  profilo jsonb not null default '{}'::jsonb,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  unique (id, societa_id)
);
create index tattica_squadra_idx on public.tattica (squadra_id);
-- Una sola tattica principale per squadra
create unique index tattica_principale_unica on public.tattica (squadra_id)
  where principale and archiviato_il is null;

create table public.piano_gara (
  attivita_id uuid primary key,
  societa_id uuid not null references public.societa(id),
  avversario jsonb not null default '{}'::jsonb,
  tattica_id uuid,                 -- tattica di partenza (può poi cambiare)
  noi jsonb,                       -- la nostra tattica per questa partita
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (attivita_id, societa_id) references public.attivita (id, societa_id),
  foreign key (tattica_id, societa_id) references public.tattica (id, societa_id)
);

do $$
declare
  t text;
begin
  foreach t in array array['tattica', 'piano_gara'] loop
    execute format(
      'create trigger tracciamento before insert or update on public.%I
         for each row execute function public.imposta_tracciamento()', t);
    execute format(
      'create trigger registro after insert or update or delete on public.%I
         for each row execute function public.registra_modifica()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %1$s_lettura on public.%1$I for select to authenticated
         using (societa_id in (select public.mie_societa()))', t);
    execute format(
      'create policy %1$s_inserimento on public.%1$I for insert to authenticated
         with check (public.puo_gestire(societa_id))', t);
    execute format(
      'create policy %1$s_modifica on public.%1$I for update to authenticated
         using (public.puo_gestire(societa_id))
         with check (public.puo_gestire(societa_id))', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke delete, truncate on public.%I from authenticated', t);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

commit;
