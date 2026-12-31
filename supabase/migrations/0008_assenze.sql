-- =====================================================================
-- MSTR – Migrazione 0008: assenze preavvisate
-- Un'assenza riguarda una persona (giocatore o mister) per un periodo:
-- vale per tutte le attività di quei giorni, in ogni squadra.
-- Registra chi l'ha segnalata (famiglia, ragazzo, staff) e il motivo.
-- Più avanti le presenze effettive degli allenamenti partiranno da qui:
-- presenti previsti = rosa del giorno meno le assenze preavvisate.
-- =====================================================================

begin;

create table public.assenza (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  persona_id uuid not null,
  data_inizio date not null,
  data_fine date not null,
  motivo text not null default 'altro'
    check (motivo in ('malattia', 'infortunio', 'scuola', 'famiglia', 'vacanza', 'altro')),
  segnalata_da text not null default 'staff'
    check (segnalata_da in ('famiglia', 'giocatore', 'staff', 'altro')),
  note text,
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (persona_id, societa_id) references public.persona (id, societa_id),
  constraint assenza_data_fine_valida check (data_fine >= data_inizio and data_fine <= data_inizio + 366),
  unique (id, societa_id)
);
create index assenza_persona_periodo_idx on public.assenza (persona_id, data_inizio, data_fine);

create trigger tracciamento before insert or update on public.assenza
  for each row execute function public.imposta_tracciamento();
create trigger registro after insert or update or delete on public.assenza
  for each row execute function public.registra_modifica();

alter table public.assenza enable row level security;
create policy assenza_lettura on public.assenza for select to authenticated
  using (societa_id in (select public.mie_societa()));
create policy assenza_inserimento on public.assenza for insert to authenticated
  with check (public.puo_gestire(societa_id));
create policy assenza_modifica on public.assenza for update to authenticated
  using (public.puo_gestire(societa_id))
  with check (public.puo_gestire(societa_id));
grant select, insert, update on public.assenza to authenticated;
revoke all on public.assenza from anon;
revoke delete, truncate on public.assenza from authenticated;

commit;
