-- =====================================================================
-- MSTR – Ripristino e installazione del database (Modulo 1)
-- Cancella quanto creato da un'esecuzione precedente, anche parziale,
-- e reinstalla tutto da capo. Da usare solo ora, quando non ci sono dati.
-- =====================================================================

drop table if exists
  public.registro_modifiche, public.identificativo_esterno, public.appartenenza,
  public.profilo_giocatore, public.persona, public.squadra_stagione, public.ruolo_assegnato,
  public.squadra, public.ruolo_staff, public.categoria, public.stagione, public.societa
  cascade;

drop function if exists public.imposta_tracciamento cascade;
drop function if exists public.registra_modifica cascade;
drop function if exists public.mie_societa cascade;
drop function if exists public.ha_ruolo cascade;
drop function if exists public.puo_gestire cascade;
drop function if exists public.crea_societa_iniziale cascade;
drop function if exists public.crea_squadra cascade;
drop function if exists public.aggiungi_alla_squadra cascade;
drop function if exists public.trasferisci cascade;

drop type if exists public.stato_stagione, public.stato_squadra, public.tipo_appartenenza,
  public.natura_appartenenza, public.ruolo_sistema cascade;

-- =====================================================================
-- MSTR – Migrazione 0001: fondamenta e Modulo 1 (squadre, rose, staff)
-- Da eseguire una sola volta nel SQL Editor di Supabase.
-- =====================================================================

-- Tutto in un'unica transazione: o va a buon fine tutto, o non cambia nulla.
begin;

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Tipi
-- ---------------------------------------------------------------------
create type public.stato_stagione as enum ('in_preparazione', 'attiva', 'chiusa');
create type public.stato_squadra as enum ('attiva', 'chiusa');
create type public.tipo_appartenenza as enum ('giocatore', 'staff');
create type public.natura_appartenenza as enum ('principale', 'secondaria');
create type public.ruolo_sistema as enum (
  'amministratore', 'responsabile_tecnico', 'segreteria', 'allenatore', 'collaboratore'
);

-- ---------------------------------------------------------------------
-- Campi comuni: chi e quando ha creato/modificato
-- ---------------------------------------------------------------------
create or replace function public.imposta_tracciamento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.creato_il := now();
    new.creato_da := auth.uid();
  else
    new.creato_il := old.creato_il;
    new.creato_da := old.creato_da;
  end if;
  new.modificato_il := now();
  new.modificato_da := auth.uid();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Società (confine dei dati)
-- ---------------------------------------------------------------------
create table public.societa (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  denominazione_ufficiale text,
  codice_federale text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz
);

-- Ruoli assegnati agli account (base dei permessi)
create table public.ruolo_assegnato (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  utente_id uuid not null references auth.users(id) on delete cascade,
  ruolo public.ruolo_sistema not null,
  squadra_id uuid, -- vuoto = ruolo su tutta la società
  data_inizio date not null default current_date,
  data_fine date,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  check (data_fine is null or data_fine >= data_inizio)
);
create index on public.ruolo_assegnato (utente_id);

-- ---------------------------------------------------------------------
-- Stagioni, categorie, ruoli di staff
-- ---------------------------------------------------------------------
create table public.stagione (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  data_inizio date not null,
  data_fine date not null,
  stato public.stato_stagione not null default 'in_preparazione',
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  check (data_fine > data_inizio),
  unique (id, societa_id)
);
create unique index stagione_nome_unico on public.stagione (societa_id, lower(nome));
create unique index stagione_una_attiva on public.stagione (societa_id) where stato = 'attiva';

create table public.categoria (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (id, societa_id)
);
create unique index categoria_nome_unico on public.categoria (societa_id, lower(nome));

create table public.ruolo_staff (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  ordine integer not null default 0,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (id, societa_id)
);
create unique index ruolo_staff_nome_unico on public.ruolo_staff (societa_id, lower(nome));

-- ---------------------------------------------------------------------
-- Squadre (permanenti) e configurazione per stagione
-- ---------------------------------------------------------------------
create table public.squadra (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  anno_nascita_da integer check (anno_nascita_da between 1900 and 2100),
  anno_nascita_a integer check (anno_nascita_a between 1900 and 2100),
  stato public.stato_squadra not null default 'attiva',
  data_apertura date not null default current_date,
  data_chiusura date,
  colori text,
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  check (anno_nascita_a is null or anno_nascita_da is null or anno_nascita_a >= anno_nascita_da),
  constraint squadra_data_fine_valida check (data_chiusura is null or data_chiusura >= data_apertura),
  check ((stato = 'chiusa') = (data_chiusura is not null)),
  unique (id, societa_id)
);
create unique index squadra_nome_unico_attive on public.squadra (societa_id, lower(nome))
  where stato = 'attiva' and archiviato_il is null;

alter table public.ruolo_assegnato
  add foreign key (squadra_id, societa_id) references public.squadra (id, societa_id);

create table public.squadra_stagione (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  squadra_id uuid not null,
  stagione_id uuid not null,
  categoria_id uuid,
  livello text,
  fascia_eta text,
  nome_visualizzato text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  foreign key (stagione_id, societa_id) references public.stagione (id, societa_id),
  foreign key (categoria_id, societa_id) references public.categoria (id, societa_id),
  unique (squadra_id, stagione_id)
);

-- ---------------------------------------------------------------------
-- Persone (anagrafica centrale)
-- ---------------------------------------------------------------------
create table public.persona (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  nome text not null check (length(trim(nome)) > 0),
  cognome text not null check (length(trim(cognome)) > 0),
  data_nascita date,
  sesso text check (sesso in ('M', 'F')),
  luogo_nascita text,
  codice_fiscale text check (codice_fiscale is null or codice_fiscale ~ '^[A-Z0-9]{16}$'),
  numero_tessera text,
  email text,
  telefono text,
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (id, societa_id)
);
create unique index persona_cf_unico on public.persona (societa_id, codice_fiscale)
  where codice_fiscale is not null;
create index persona_nome_idx on public.persona (societa_id, lower(cognome), lower(nome));

create table public.profilo_giocatore (
  persona_id uuid primary key,
  societa_id uuid not null references public.societa(id),
  ruolo_preferito text,
  ruoli_secondari text,
  piede text check (piede in ('destro', 'sinistro', 'ambidestro')),
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (persona_id, societa_id) references public.persona (id, societa_id)
);

-- ---------------------------------------------------------------------
-- Appartenenze: il legame organizzativo persona–squadra, con date
-- ---------------------------------------------------------------------
create table public.appartenenza (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  persona_id uuid not null,
  squadra_id uuid not null,
  tipo public.tipo_appartenenza not null,
  ruolo_staff_id uuid,
  responsabile boolean not null default false,
  natura public.natura_appartenenza not null default 'principale',
  data_inizio date not null default current_date,
  data_fine date,
  motivo_chiusura text,
  numero_maglia integer check (numero_maglia between 0 and 99),
  ruolo_campo text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (persona_id, societa_id) references public.persona (id, societa_id),
  foreign key (squadra_id, societa_id) references public.squadra (id, societa_id),
  foreign key (ruolo_staff_id, societa_id) references public.ruolo_staff (id, societa_id),
  constraint appartenenza_data_fine_valida check (data_fine is null or data_fine >= data_inizio),
  check (tipo = 'staff' or (ruolo_staff_id is null and responsabile = false)),
  check (tipo = 'giocatore' or ruolo_staff_id is not null),
  check (tipo = 'giocatore' or numero_maglia is null),
  -- Un giocatore non può avere due appartenenze principali sovrapposte
  exclude using gist (
    persona_id with =,
    daterange(data_inizio, data_fine, '[]') with &&
  ) where (tipo = 'giocatore' and natura = 'principale' and archiviato_il is null)
);
create index appartenenza_squadra_idx on public.appartenenza (squadra_id);
create index appartenenza_persona_idx on public.appartenenza (persona_id);

-- ---------------------------------------------------------------------
-- Identificativi esterni (gestionali, federazione)
-- ---------------------------------------------------------------------
create table public.identificativo_esterno (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  tipo_entita text not null check (tipo_entita in ('persona', 'squadra')),
  entita_id uuid not null,
  sistema text not null check (length(trim(sistema)) > 0),
  codice text not null check (length(trim(codice)) > 0),
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  unique (societa_id, sistema, codice)
);

-- ---------------------------------------------------------------------
-- Registro modifiche (non modificabile dagli utenti)
-- ---------------------------------------------------------------------
create table public.registro_modifiche (
  id bigint generated always as identity primary key,
  societa_id uuid,
  tabella text not null,
  record_id uuid,
  operazione text not null,
  valore_precedente jsonb,
  valore_nuovo jsonb,
  autore uuid,
  momento timestamptz not null default now()
);
create index registro_record_idx on public.registro_modifiche (tabella, record_id);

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
    coalesce((riga->>'id')::uuid, (riga->>'persona_id')::uuid),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    auth.uid()
  );
  return coalesce(new, old);
end;
$$;

-- Trigger di tracciamento e registro su tutte le tabelle di dominio
do $$
declare
  t text;
begin
  foreach t in array array[
    'societa', 'ruolo_assegnato', 'stagione', 'categoria', 'ruolo_staff', 'squadra',
    'squadra_stagione', 'persona', 'profilo_giocatore', 'appartenenza', 'identificativo_esterno'
  ] loop
    execute format(
      'create trigger tracciamento before insert or update on public.%I
         for each row execute function public.imposta_tracciamento()', t);
    execute format(
      'create trigger registro after insert or update or delete on public.%I
         for each row execute function public.registra_modifica()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Funzioni di supporto ai permessi
-- ---------------------------------------------------------------------
create or replace function public.mie_societa()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct r.societa_id
  from public.ruolo_assegnato r
  where r.utente_id = auth.uid()
    and r.archiviato_il is null
    and r.data_inizio <= current_date
    and (r.data_fine is null or r.data_fine >= current_date);
$$;

create or replace function public.ha_ruolo(p_societa uuid, p_ruoli public.ruolo_sistema[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ruolo_assegnato r
    where r.utente_id = auth.uid()
      and r.societa_id = p_societa
      and r.squadra_id is null
      and r.ruolo = any (p_ruoli)
      and r.archiviato_il is null
      and r.data_inizio <= current_date
      and (r.data_fine is null or r.data_fine >= current_date)
  );
$$;

-- Chi può gestire anagrafiche, squadre e rose (configurazione iniziale)
create or replace function public.puo_gestire(p_societa uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.ha_ruolo(
    p_societa,
    array['amministratore', 'responsabile_tecnico', 'segreteria']::public.ruolo_sistema[]
  );
$$;

-- ---------------------------------------------------------------------
-- Sicurezza per riga (RLS)
-- Lettura: membri della società. Scrittura: ruoli di gestione.
-- Nessuna policy di cancellazione: i dati si archiviano, non si cancellano.
-- ---------------------------------------------------------------------
alter table public.societa enable row level security;
alter table public.ruolo_assegnato enable row level security;
alter table public.stagione enable row level security;
alter table public.categoria enable row level security;
alter table public.ruolo_staff enable row level security;
alter table public.squadra enable row level security;
alter table public.squadra_stagione enable row level security;
alter table public.persona enable row level security;
alter table public.profilo_giocatore enable row level security;
alter table public.appartenenza enable row level security;
alter table public.identificativo_esterno enable row level security;
alter table public.registro_modifiche enable row level security;

create policy societa_lettura on public.societa for select to authenticated
  using (id in (select public.mie_societa()));
create policy societa_modifica on public.societa for update to authenticated
  using (public.ha_ruolo(id, array['amministratore']::public.ruolo_sistema[]))
  with check (public.ha_ruolo(id, array['amministratore']::public.ruolo_sistema[]));

create policy ruolo_lettura on public.ruolo_assegnato for select to authenticated
  using (utente_id = auth.uid()
         or public.ha_ruolo(societa_id, array['amministratore']::public.ruolo_sistema[]));
create policy ruolo_inserimento on public.ruolo_assegnato for insert to authenticated
  with check (public.ha_ruolo(societa_id, array['amministratore']::public.ruolo_sistema[]));
create policy ruolo_modifica on public.ruolo_assegnato for update to authenticated
  using (public.ha_ruolo(societa_id, array['amministratore']::public.ruolo_sistema[]))
  with check (public.ha_ruolo(societa_id, array['amministratore']::public.ruolo_sistema[]));

create policy registro_lettura on public.registro_modifiche for select to authenticated
  using (public.ha_ruolo(societa_id, array['amministratore']::public.ruolo_sistema[]));

-- Configurazione della società: solo amministratore
do $$
declare
  t text;
begin
  foreach t in array array['stagione', 'categoria', 'ruolo_staff'] loop
    execute format(
      'create policy %1$s_lettura on public.%1$I for select to authenticated
         using (societa_id in (select public.mie_societa()))', t);
    execute format(
      'create policy %1$s_inserimento on public.%1$I for insert to authenticated
         with check (public.ha_ruolo(societa_id, array[''amministratore'']::public.ruolo_sistema[]))', t);
    execute format(
      'create policy %1$s_modifica on public.%1$I for update to authenticated
         using (public.ha_ruolo(societa_id, array[''amministratore'']::public.ruolo_sistema[]))
         with check (public.ha_ruolo(societa_id, array[''amministratore'']::public.ruolo_sistema[]))', t);
  end loop;
end;
$$;

-- Dati operativi: ruoli di gestione
do $$
declare
  t text;
begin
  foreach t in array array[
    'squadra', 'squadra_stagione', 'persona', 'profilo_giocatore', 'appartenenza',
    'identificativo_esterno'
  ] loop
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
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Operazioni composte
-- ---------------------------------------------------------------------

-- Prima configurazione: crea la società, rende amministratore chi la crea,
-- crea la stagione attiva e i cataloghi iniziali.
create or replace function public.crea_societa_iniziale(
  p_nome_societa text,
  p_nome_stagione text,
  p_inizio_stagione date,
  p_fine_stagione date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_societa uuid;
  v_nome text;
  v_i integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Accesso richiesto';
  end if;
  if exists (select 1 from public.ruolo_assegnato where utente_id = auth.uid()) then
    raise exception 'Questo account è già collegato a una società';
  end if;

  insert into public.societa (nome) values (p_nome_societa) returning id into v_societa;

  insert into public.ruolo_assegnato (societa_id, utente_id, ruolo)
  values (v_societa, auth.uid(), 'amministratore');

  insert into public.stagione (societa_id, nome, data_inizio, data_fine, stato)
  values (v_societa, p_nome_stagione, p_inizio_stagione, p_fine_stagione, 'attiva');

  foreach v_nome in array array[
    'Piccoli Amici', 'Primi Calci', 'Pulcini', 'Esordienti', 'Giovanissimi', 'Allievi', 'Juniores'
  ] loop
    v_i := v_i + 1;
    insert into public.categoria (societa_id, nome, ordine) values (v_societa, v_nome, v_i);
  end loop;

  v_i := 0;
  foreach v_nome in array array[
    'Allenatore', 'Vice allenatore', 'Preparatore portieri', 'Preparatore atletico',
    'Dirigente accompagnatore', 'Collaboratore'
  ] loop
    v_i := v_i + 1;
    insert into public.ruolo_staff (societa_id, nome, ordine) values (v_societa, v_nome, v_i);
  end loop;

  return v_societa;
end;
$$;

-- Crea una squadra e la sua configurazione nella stagione indicata
create or replace function public.crea_squadra(
  p_societa uuid,
  p_stagione uuid,
  p_nome text,
  p_categoria uuid,
  p_livello text,
  p_fascia_eta text,
  p_anno_da integer,
  p_anno_a integer
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_squadra uuid;
begin
  insert into public.squadra (societa_id, nome, anno_nascita_da, anno_nascita_a)
  values (p_societa, p_nome, p_anno_da, p_anno_a)
  returning id into v_squadra;

  insert into public.squadra_stagione
    (societa_id, squadra_id, stagione_id, categoria_id, livello, fascia_eta)
  values (p_societa, v_squadra, p_stagione, p_categoria, p_livello, p_fascia_eta);

  return v_squadra;
end;
$$;

-- Inserisce in una squadra una persona esistente o nuova
create or replace function public.aggiungi_alla_squadra(
  p_squadra uuid,
  p_tipo public.tipo_appartenenza,
  p_persona uuid,              -- persona esistente, oppure null per crearne una nuova
  p_nome text,
  p_cognome text,
  p_data_nascita date,
  p_data_inizio date,
  p_numero_maglia integer,
  p_ruolo_campo text,
  p_ruolo_staff uuid,
  p_responsabile boolean,
  p_natura public.natura_appartenenza
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_societa uuid;
  v_persona uuid := p_persona;
  v_appartenenza uuid;
begin
  select societa_id into v_societa from public.squadra where id = p_squadra;
  if v_societa is null then
    raise exception 'Squadra non trovata';
  end if;

  if v_persona is null then
    insert into public.persona (societa_id, nome, cognome, data_nascita)
    values (v_societa, trim(p_nome), trim(p_cognome), p_data_nascita)
    returning id into v_persona;
  end if;

  if p_tipo = 'giocatore' then
    insert into public.profilo_giocatore (persona_id, societa_id, ruolo_preferito)
    values (v_persona, v_societa, p_ruolo_campo)
    on conflict (persona_id) do nothing;
  end if;

  insert into public.appartenenza (
    societa_id, persona_id, squadra_id, tipo, ruolo_staff_id, responsabile, natura,
    data_inizio, numero_maglia, ruolo_campo
  ) values (
    v_societa, v_persona, p_squadra, p_tipo,
    case when p_tipo = 'staff' then p_ruolo_staff end,
    case when p_tipo = 'staff' then coalesce(p_responsabile, false) else false end,
    coalesce(p_natura, 'principale'),
    coalesce(p_data_inizio, current_date),
    case when p_tipo = 'giocatore' then p_numero_maglia end,
    case when p_tipo = 'giocatore' then p_ruolo_campo end
  ) returning id into v_appartenenza;

  return v_appartenenza;
end;
$$;

-- Trasferimento reale: chiude l'appartenenza attuale e ne apre una nuova
create or replace function public.trasferisci(
  p_appartenenza uuid,
  p_squadra_destinazione uuid,
  p_data date
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vecchia public.appartenenza;
  v_nuova uuid;
begin
  select * into v_vecchia from public.appartenenza where id = p_appartenenza;
  if v_vecchia.id is null then
    raise exception 'Appartenenza non trovata';
  end if;
  if v_vecchia.data_fine is not null then
    raise exception 'Questa appartenenza è già chiusa';
  end if;
  if p_data <= v_vecchia.data_inizio then
    raise exception 'La data del trasferimento deve essere successiva all''inizio dell''appartenenza';
  end if;

  update public.appartenenza
     set data_fine = p_data - 1, motivo_chiusura = 'Trasferimento interno'
   where id = p_appartenenza;

  insert into public.appartenenza (
    societa_id, persona_id, squadra_id, tipo, ruolo_staff_id, responsabile, natura,
    data_inizio, numero_maglia, ruolo_campo
  ) values (
    v_vecchia.societa_id, v_vecchia.persona_id, p_squadra_destinazione, v_vecchia.tipo,
    v_vecchia.ruolo_staff_id, false, v_vecchia.natura, p_data, null, v_vecchia.ruolo_campo
  ) returning id into v_nuova;

  return v_nuova;
end;
$$;

revoke execute on function public.crea_societa_iniziale(text, text, date, date) from public, anon;
grant execute on function public.crea_societa_iniziale(text, text, date, date) to authenticated;
revoke execute on function public.crea_squadra(uuid, uuid, text, uuid, text, text, integer, integer) from public, anon;
grant execute on function public.crea_squadra(uuid, uuid, text, uuid, text, text, integer, integer) to authenticated;
revoke execute on function public.aggiungi_alla_squadra(uuid, public.tipo_appartenenza, uuid, text, text, date, date, integer, text, uuid, boolean, public.natura_appartenenza) from public, anon;
grant execute on function public.aggiungi_alla_squadra(uuid, public.tipo_appartenenza, uuid, text, text, date, date, integer, text, uuid, boolean, public.natura_appartenenza) to authenticated;
revoke execute on function public.trasferisci(uuid, uuid, date) from public, anon;
grant execute on function public.trasferisci(uuid, uuid, date) to authenticated;

commit;

-- =====================================================================
-- MSTR – Migrazione 0002: accesso dell'app alle tabelle
-- Concede agli utenti autenticati l'uso delle tabelle tramite l'app.
-- Cosa ciascuno può vedere o modificare resta deciso dalla sicurezza
-- per riga (RLS) definita nella migrazione 0001.
-- Si può eseguire più volte senza effetti collaterali.
-- =====================================================================

begin;

grant usage on schema public to authenticated;

grant select, insert, update on
  public.societa, public.ruolo_assegnato, public.stagione, public.categoria,
  public.ruolo_staff, public.squadra, public.squadra_stagione, public.persona,
  public.profilo_giocatore, public.appartenenza, public.identificativo_esterno
  to authenticated;

grant select on public.registro_modifiche to authenticated;

-- Nessun accesso per chi non ha effettuato l'accesso
revoke all on
  public.societa, public.ruolo_assegnato, public.stagione, public.categoria,
  public.ruolo_staff, public.squadra, public.squadra_stagione, public.persona,
  public.profilo_giocatore, public.appartenenza, public.identificativo_esterno,
  public.registro_modifiche
  from anon;

-- Nessuno cancella: i dati si archiviano
revoke delete, truncate on
  public.societa, public.ruolo_assegnato, public.stagione, public.categoria,
  public.ruolo_staff, public.squadra, public.squadra_stagione, public.persona,
  public.profilo_giocatore, public.appartenenza, public.identificativo_esterno,
  public.registro_modifiche
  from authenticated;

grant execute on function public.mie_societa() to authenticated;
grant execute on function public.ha_ruolo(uuid, public.ruolo_sistema[]) to authenticated;
grant execute on function public.puo_gestire(uuid) to authenticated;

commit;
