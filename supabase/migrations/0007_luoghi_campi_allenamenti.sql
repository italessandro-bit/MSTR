-- =====================================================================
-- MSTR – Migrazione 0007: luoghi, campi e programmi di allenamento
-- Luoghi (centri sportivi, stadi, oratori…) con i loro campi.
-- Un programma di allenamento ripete una seduta in giorni fissi della
-- settimana e genera le singole attività, poi modificabili una per una.
-- =====================================================================

begin;

create type public.tipo_luogo as enum ('centro_sportivo', 'stadio', 'oratorio', 'palestra', 'altro');

create table public.luogo (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  tipo public.tipo_luogo not null default 'centro_sportivo',
  indirizzo text,
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (id, societa_id)
);
create unique index luogo_nome_unico on public.luogo (societa_id, lower(nome)) where archiviato_il is null;

create table public.campo (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  luogo_id uuid not null,
  nome text not null check (length(trim(nome)) > 0),
  fondo text check (fondo in ('erba_naturale', 'erba_sintetica', 'terra', 'altro')),
  formato_massimo integer check (formato_massimo between 3 and 11),
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (luogo_id, societa_id) references public.luogo (id, societa_id),
  unique (id, societa_id)
);
create unique index campo_nome_unico on public.campo (luogo_id, lower(nome)) where archiviato_il is null;

-- Programma ricorrente di allenamenti di una squadra
create table public.programma_allenamento (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  squadra_id uuid not null,
  giorni integer[] not null check (cardinality(giorni) > 0 and giorni <@ array[1, 2, 3, 4, 5, 6, 7]),
  ora_inizio time not null,
  ora_fine time not null,
  campo_id uuid,
  data_inizio date not null,
  data_fine date not null,
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  foreign key (campo_id, societa_id) references public.campo (id, societa_id),
  check (ora_fine > ora_inizio),
  check (data_fine >= data_inizio and data_fine <= data_inizio + 400),
  unique (id, societa_id)
);

-- Le attività ricevono orario di fine, campo e l'eventuale programma di origine
alter table public.attivita
  add column ora_fine time,
  add column campo_id uuid,
  add column programma_id uuid,
  add foreign key (campo_id, societa_id) references public.campo (id, societa_id),
  add foreign key (programma_id, societa_id) references public.programma_allenamento (id, societa_id),
  add constraint attivita_orari_validi check (ora_fine is null or ora is null or ora_fine > ora);
create index attivita_campo_data_idx on public.attivita (campo_id, data);

-- Tracciamento, registro, sicurezza per riga e permessi
do $$
declare
  t text;
begin
  foreach t in array array['luogo', 'campo', 'programma_allenamento'] loop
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

-- ---------------------------------------------------------------------
-- Crea un programma e genera tutte le sedute nel periodo indicato.
-- I giorni seguono la numerazione ISO: 1 = lunedì … 7 = domenica.
-- ---------------------------------------------------------------------
create function public.crea_programma_allenamenti(
  p_squadra uuid,
  p_giorni integer[],
  p_ora_inizio time,
  p_ora_fine time,
  p_campo uuid,
  p_dal date,
  p_al date,
  p_note text
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_societa uuid;
  v_programma uuid;
  v_create integer;
begin
  select societa_id into v_societa from public.squadra where id = p_squadra;
  if v_societa is null then
    raise exception 'Squadra non trovata';
  end if;

  insert into public.programma_allenamento
    (societa_id, squadra_id, giorni, ora_inizio, ora_fine, campo_id, data_inizio, data_fine, note)
  values (v_societa, p_squadra, p_giorni, p_ora_inizio, p_ora_fine, p_campo, p_dal, p_al, nullif(trim(p_note), ''))
  returning id into v_programma;

  insert into public.attivita
    (societa_id, squadra_id, tipo, data, ora, ora_fine, campo_id, programma_id)
  select v_societa, p_squadra, 'allenamento', g::date, p_ora_inizio, p_ora_fine, p_campo, v_programma
    from generate_series(p_dal, p_al, interval '1 day') as g
   where extract(isodow from g)::integer = any (p_giorni);
  get diagnostics v_create = row_count;

  return v_create;
end;
$$;

-- Interrompe un programma: dalla data indicata le sedute ancora programmate
-- vengono annullate (restano nello storico) e il programma si chiude.
create function public.interrompi_programma_allenamenti(p_programma uuid, p_dal date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_annullate integer;
begin
  update public.attivita
     set stato = 'annullata'
   where programma_id = p_programma
     and data >= p_dal
     and stato = 'programmata';
  get diagnostics v_annullate = row_count;

  update public.programma_allenamento
     set data_fine = greatest(data_inizio, p_dal - 1),
         archiviato_il = case when p_dal <= data_inizio then now() else archiviato_il end
   where id = p_programma;

  return v_annullate;
end;
$$;

revoke execute on function public.crea_programma_allenamenti(uuid, integer[], time, time, uuid, date, date, text) from public, anon;
grant execute on function public.crea_programma_allenamenti(uuid, integer[], time, time, uuid, date, date, text) to authenticated;
revoke execute on function public.interrompi_programma_allenamenti(uuid, date) from public, anon;
grant execute on function public.interrompi_programma_allenamenti(uuid, date) to authenticated;

commit;
