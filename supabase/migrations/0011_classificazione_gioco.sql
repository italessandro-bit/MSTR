-- =====================================================================
-- MSTR – Migrazione 0011: classificazione del gioco personalizzabile
-- Per ogni fase di gioco (fissa: costruzione, sviluppo, conclusione,
-- difesa, transizioni) la società definisce le "domande" (dimensioni) e
-- le risposte possibili (opzioni). Avversari e tattiche salvano gli id
-- delle opzioni: rinominare una voce la aggiorna ovunque, toglierla
-- (archiviarla) lascia leggibili le schede già compilate.
-- =====================================================================

begin;

create table public.dimensione_gioco (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  fase text not null check (fase in (
    'condizioni', 'costruzione', 'sviluppo', 'conclusione',
    'difesa', 'transizione_difensiva', 'transizione_offensiva'
  )),
  nome text not null check (length(trim(nome)) > 0),
  aiuto text,
  multipla boolean not null default false,
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (id, societa_id)
);
create index dimensione_gioco_societa_idx on public.dimensione_gioco (societa_id, fase, ordine);

create table public.opzione_gioco (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  dimensione_id uuid not null,
  testo text not null check (length(trim(testo)) > 0),
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (dimensione_id, societa_id) references public.dimensione_gioco (id, societa_id)
);
create index opzione_gioco_dimensione_idx on public.opzione_gioco (dimensione_id, ordine);

do $$
declare
  t text;
begin
  foreach t in array array['dimensione_gioco', 'opzione_gioco'] loop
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
