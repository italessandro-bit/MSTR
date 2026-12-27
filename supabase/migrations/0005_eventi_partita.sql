-- =====================================================================
-- MSTR – Migrazione 0005: eventi della partita (Bordocampo)
-- Ogni cosa che succede in partita è un evento: formazione, inizio e fine
-- dei tempi, gol, cartellini, cambi, note. Risultato, formazione in campo
-- e minutaggio si ricalcolano sempre dagli eventi.
-- Gli eventi non si cancellano: un errore si segna come "annullato".
-- =====================================================================

begin;

create type public.tipo_evento as enum (
  'formazione',        -- formazione iniziale (modulo e posizioni)
  'inizio_tempo',
  'fine_tempo',
  'gol',               -- gol fatto: persona_id = marcatore, persona2_id = assist
  'gol_subito',
  'cartellino_giallo',
  'cartellino_rosso',
  'sostituzione',      -- persona_id = esce, persona2_id = entra
  'scambio',           -- due giocatori in campo si scambiano la posizione
  'infortunio',
  'nota',
  'fine_partita'
);

create table public.evento_partita (
  id uuid primary key default gen_random_uuid(), -- generato dal telefono, per il salvataggio offline
  societa_id uuid not null references public.societa(id),
  attivita_id uuid not null,
  tipo public.tipo_evento not null,
  tempo integer not null default 1 check (tempo between 1 and 6),
  minuto integer check (minuto between 0 and 200),
  istante timestamptz not null,                   -- momento reale in cui è successo
  persona_id uuid,
  persona2_id uuid,
  dettagli jsonb not null default '{}',
  annullato boolean not null default false,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (attivita_id, societa_id) references public.attivita (id, societa_id),
  foreign key (persona_id, societa_id) references public.persona (id, societa_id),
  foreign key (persona2_id, societa_id) references public.persona (id, societa_id)
);
create index evento_partita_attivita_idx on public.evento_partita (attivita_id, istante);
create index evento_partita_persona_idx on public.evento_partita (persona_id);

create trigger tracciamento before insert or update on public.evento_partita
  for each row execute function public.imposta_tracciamento();
create trigger registro after insert or update or delete on public.evento_partita
  for each row execute function public.registra_modifica();

alter table public.evento_partita enable row level security;

create policy evento_partita_lettura on public.evento_partita for select to authenticated
  using (societa_id in (select public.mie_societa()));
create policy evento_partita_inserimento on public.evento_partita for insert to authenticated
  with check (public.puo_gestire(societa_id));
create policy evento_partita_modifica on public.evento_partita for update to authenticated
  using (public.puo_gestire(societa_id))
  with check (public.puo_gestire(societa_id));

grant select, insert, update on public.evento_partita to authenticated;
revoke all on public.evento_partita from anon;
revoke delete, truncate on public.evento_partita from authenticated;

commit;
