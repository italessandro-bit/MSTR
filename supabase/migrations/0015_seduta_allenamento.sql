-- =====================================================================
-- MSTR – Migrazione 0015: seduta di allenamento
-- - I campi hanno le loro misure (lunghezza e larghezza in metri).
-- - Un allenamento può usare una porzione del campo (rettangolo in metri).
-- - Categorie dei lavori: anagrafica della società (attivazione, tecnica,
--   possesso, tattica…), modificabile.
-- - Fasi della seduta: in ordine, ognuna con categoria, durata,
--   organizzazione (tutti insieme, stazioni a rotazione, squadre con jolly)
--   ed esercizi disegnati sul campo (jsonb: zona, attrezzi, frecce).
-- =====================================================================

begin;

alter table public.campo
  add column lunghezza_m numeric(5,1) check (lunghezza_m between 10 and 130),
  add column larghezza_m numeric(5,1) check (larghezza_m between 5 and 100);

-- Porzione di campo usata dall'allenamento: {x, y, w, h} in metri
alter table public.attivita add column porzione jsonb;

create table public.categoria_lavoro (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  colore text not null default '#64748b' check (colore ~ '^#[0-9a-fA-F]{6}$'),
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (id, societa_id)
);
create unique index categoria_lavoro_nome_unico on public.categoria_lavoro (societa_id, lower(nome)) where archiviato_il is null;

create table public.fase_allenamento (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  attivita_id uuid not null,
  ordine integer not null default 0,
  titolo text not null check (length(trim(titolo)) > 0),
  categoria_id uuid,
  durata_min integer not null default 15 check (durata_min between 1 and 240),
  organizzazione jsonb not null default '{}'::jsonb,
  esercizi jsonb not null default '[]'::jsonb,
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (attivita_id, societa_id) references public.attivita (id, societa_id),
  foreign key (categoria_id, societa_id) references public.categoria_lavoro (id, societa_id)
);
create index fase_allenamento_attivita_idx on public.fase_allenamento (attivita_id, ordine);

do $$
declare
  t text;
begin
  foreach t in array array['categoria_lavoro', 'fase_allenamento'] loop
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
