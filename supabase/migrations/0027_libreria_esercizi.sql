-- =====================================================================
-- MSTR – Migrazione 0027: libreria degli esercizi
-- Gli esercizi si possono salvare per riusarli (o crearli senza usarli
-- subito): titolo, descrizione, categoria, disegno sul campo (spazio,
-- materiali, movimenti), link (siti, video) e immagini allegate.
-- Le immagini stanno nello storage, bucket "esercizi", in una cartella
-- per società: <societa_id>/<esercizio_id>/<file>.
-- =====================================================================

begin;

create table public.esercizio (
  id uuid primary key default gen_random_uuid(),
  societa_id uuid not null references public.societa(id),
  titolo text not null check (length(trim(titolo)) > 0),
  descrizione text,
  categoria_id uuid,
  campo jsonb not null default '{}'::jsonb,   -- misure del campo del disegno
  area jsonb,                                 -- spazio dell'esercizio
  elementi jsonb not null default '[]'::jsonb,
  link jsonb not null default '[]'::jsonb,     -- [{url, titolo}]
  immagini jsonb not null default '[]'::jsonb, -- percorsi nello storage
  creato_il timestamptz not null default now(),
  creato_da uuid,
  modificato_il timestamptz not null default now(),
  modificato_da uuid,
  archiviato_il timestamptz,
  foreign key (categoria_id, societa_id) references public.categoria_lavoro (id, societa_id),
  unique (id, societa_id)
);
create index esercizio_societa_idx on public.esercizio (societa_id, lower(titolo));

create trigger tracciamento before insert or update on public.esercizio
  for each row execute function public.imposta_tracciamento();
create trigger registro after insert or update or delete on public.esercizio
  for each row execute function public.registra_modifica();
alter table public.esercizio enable row level security;
create policy esercizio_lettura on public.esercizio for select to authenticated
  using (societa_id in (select public.mie_societa()));
create policy esercizio_inserimento on public.esercizio for insert to authenticated
  with check (public.puo_gestire(societa_id));
create policy esercizio_modifica on public.esercizio for update to authenticated
  using (public.puo_gestire(societa_id)) with check (public.puo_gestire(societa_id));
grant select, insert, update on public.esercizio to authenticated;
revoke all on public.esercizio from anon;

-- Immagini: bucket privato, una cartella per società
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('esercizi', 'esercizi', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic'])
on conflict (id) do nothing;

create policy esercizi_immagini_lettura on storage.objects for select to authenticated
  using (bucket_id = 'esercizi' and (storage.foldername(name))[1] in (select public.mie_societa()::text));
create policy esercizi_immagini_caricamento on storage.objects for insert to authenticated
  with check (bucket_id = 'esercizi' and public.puo_gestire(((storage.foldername(name))[1])::uuid));

notify pgrst, 'reload schema';

commit;
