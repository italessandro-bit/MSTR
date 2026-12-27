-- =====================================================================
-- MSTR – Migrazione 0004: competizioni, attività, partite, partecipazioni
-- La partecipazione a un'attività è separata dall'appartenenza:
-- un giocatore di un'altra squadra può essere convocato senza cambiare squadra.
-- =====================================================================

begin;

create type public.tipo_competizione as enum ('campionato', 'torneo', 'coppa', 'amichevole');
create type public.tipo_attivita as enum ('partita', 'allenamento', 'evento');
create type public.stato_attivita as enum ('programmata', 'in_corso', 'conclusa', 'annullata');

-- ---------------------------------------------------------------------
-- Competizioni e iscrizioni delle squadre
-- ---------------------------------------------------------------------
create table public.competizione (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  stagione_id uuid not null,
  nome text not null check (length(trim(nome)) > 0),
  tipo public.tipo_competizione not null default 'campionato',
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (stagione_id, societa_id) references public.stagione (id, societa_id),
  unique (id, societa_id)
);
create unique index competizione_nome_unico on public.competizione (societa_id, stagione_id, lower(nome));

create table public.iscrizione_competizione (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  competizione_id uuid not null,
  squadra_id uuid not null,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (competizione_id, societa_id) references public.competizione (id, societa_id),
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  unique (competizione_id, squadra_id)
);

-- ---------------------------------------------------------------------
-- Attività (partite oggi; allenamenti ed eventi in futuro)
-- ---------------------------------------------------------------------
create table public.attivita (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  squadra_id uuid not null,              -- squadra che organizza l'attività
  tipo public.tipo_attivita not null,
  data date not null,
  ora time,
  luogo text,
  stato public.stato_attivita not null default 'programmata',
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  unique (id, societa_id)
);
create index attivita_squadra_data_idx on public.attivita (squadra_id, data);

-- Dati propri della partita. Il formato è libero: nessun vincolo a 11 contro 11.
create table public.partita (
  attivita_id uuid primary key,
  societa_id uuid not null references public.societa(id),
  competizione_id uuid,
  avversario text not null check (length(trim(avversario)) > 0),
  in_casa boolean not null default true,
  giocatori_per_parte integer not null default 11 check (giocatori_per_parte between 3 and 11),
  numero_tempi integer not null default 2 check (numero_tempi between 1 and 6),
  durata_tempo_min integer not null default 40 check (durata_tempo_min between 5 and 60),
  rientri_ammessi boolean not null default false,
  max_sostituzioni integer check (max_sostituzioni between 0 and 30),
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (attivita_id, societa_id) references public.attivita (id, societa_id),
  foreign key (competizione_id, societa_id) references public.competizione (id, societa_id)
);

-- ---------------------------------------------------------------------
-- Partecipazione di una persona a una singola attività
-- ---------------------------------------------------------------------
create table public.partecipazione (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  attivita_id uuid not null,
  persona_id uuid not null,
  convocato boolean not null default true,
  numero_maglia integer check (numero_maglia between 0 and 99),
  -- Fotografia della squadra di appartenenza nel giorno dell'attività
  squadra_appartenenza_id uuid,
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (attivita_id, societa_id) references public.attivita (id, societa_id),
  foreign key (persona_id, societa_id) references public.persona (id, societa_id),
  foreign key (squadra_appartenenza_id, societa_id) references public.squadra (id, societa_id),
  unique (attivita_id, persona_id)
);
create index partecipazione_persona_idx on public.partecipazione (persona_id);

-- Registra automaticamente la squadra di appartenenza al momento dell'attività
create or replace function public.fotografa_appartenenza()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.squadra_appartenenza_id is null then
    select a.squadra_id into new.squadra_appartenenza_id
      from public.appartenenza a
      join public.attivita t on t.id = new.attivita_id
     where a.persona_id = new.persona_id
       and a.tipo = 'giocatore'
       and a.natura = 'principale'
       and a.archiviato_il is null
       and a.data_inizio <= t.data
       and (a.data_fine is null or a.data_fine >= t.data)
     limit 1;
  end if;
  return new;
end;
$$;

create trigger fotografa_appartenenza before insert on public.partecipazione
  for each row execute function public.fotografa_appartenenza();

-- Tracciamento e registro modifiche
do $$
declare
  t text;
begin
  foreach t in array array['competizione', 'iscrizione_competizione', 'attivita', 'partita', 'partecipazione'] loop
    execute format(
      'create trigger tracciamento before insert or update on public.%I
         for each row execute function public.imposta_tracciamento()', t);
    execute format(
      'create trigger registro after insert or update or delete on public.%I
         for each row execute function public.registra_modifica()', t);
  end loop;
end;
$$;

-- registra_modifica usa la colonna id; per partita la chiave è attivita_id
create or replace function public.registra_modifica()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  riga jsonb;
begin
  riga := to_jsonb(coalesce(new, old));
  insert into public.registro_modifiche
    (societa_id, tabella, record_id, operazione, valore_precedente, valore_nuovo, autore)
  values (
    case when tg_table_name = 'societa' then (riga->>'id')::uuid else (riga->>'societa_id')::uuid end,
    tg_table_name,
    coalesce((riga->>'id')::uuid, (riga->>'persona_id')::uuid, (riga->>'attivita_id')::uuid),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    auth.uid()
  );
  return coalesce(new, old);
end;
$$;

-- ---------------------------------------------------------------------
-- Sicurezza per riga e permessi dell'app
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['competizione', 'iscrizione_competizione', 'attivita', 'partita', 'partecipazione'] loop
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
-- Creazione di una partita in un'unica operazione
-- ---------------------------------------------------------------------
create function public.crea_partita(
  p_squadra uuid,
  p_data date,
  p_ora time,
  p_luogo text,
  p_avversario text,
  p_in_casa boolean,
  p_competizione_nome text,
  p_competizione_tipo public.tipo_competizione,
  p_giocatori_per_parte integer,
  p_numero_tempi integer,
  p_durata_tempo_min integer,
  p_rientri_ammessi boolean,
  p_max_sostituzioni integer
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_societa uuid;
  v_stagione uuid;
  v_competizione uuid;
  v_attivita uuid;
begin
  select societa_id into v_societa from public.squadra where id = p_squadra;
  if v_societa is null then
    raise exception 'Squadra non trovata';
  end if;

  select id into v_stagione from public.stagione
   where societa_id = v_societa and stato = 'attiva';

  if nullif(trim(p_competizione_nome), '') is not null and v_stagione is not null then
    select id into v_competizione from public.competizione
     where societa_id = v_societa and stagione_id = v_stagione
       and lower(nome) = lower(trim(p_competizione_nome));
    if v_competizione is null then
      insert into public.competizione (societa_id, stagione_id, nome, tipo)
      values (v_societa, v_stagione, trim(p_competizione_nome), coalesce(p_competizione_tipo, 'campionato'))
      returning id into v_competizione;
    end if;
    insert into public.iscrizione_competizione (societa_id, competizione_id, squadra_id)
    values (v_societa, v_competizione, p_squadra)
    on conflict (competizione_id, squadra_id) do nothing;
  end if;

  insert into public.attivita (societa_id, squadra_id, tipo, data, ora, luogo)
  values (v_societa, p_squadra, 'partita', p_data, p_ora, nullif(trim(p_luogo), ''))
  returning id into v_attivita;

  insert into public.partita (
    attivita_id, societa_id, competizione_id, avversario, in_casa,
    giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni
  ) values (
    v_attivita, v_societa, v_competizione, trim(p_avversario), coalesce(p_in_casa, true),
    coalesce(p_giocatori_per_parte, 11), coalesce(p_numero_tempi, 2),
    coalesce(p_durata_tempo_min, 40), coalesce(p_rientri_ammessi, false), p_max_sostituzioni
  );

  return v_attivita;
end;
$$;

revoke execute on function public.crea_partita(uuid, date, time, text, text, boolean, text, public.tipo_competizione, integer, integer, integer, boolean, integer) from public, anon;
grant execute on function public.crea_partita(uuid, date, time, text, text, boolean, text, public.tipo_competizione, integer, integer, integer, boolean, integer) to authenticated;

commit;
