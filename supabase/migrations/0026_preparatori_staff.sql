-- =====================================================================
-- MSTR – Migrazione 0026: preparatori nello staff e loro sostituti
-- Un ruolo dello staff può essere quello del preparatore atletico o dei
-- portieri: chi ha quel ruolo in una squadra è il suo preparatore.
-- Quando un preparatore è assente (assenza) si può indicare chi lo
-- sostituisce: una persona della società o un nome libero.
-- =====================================================================

begin;

alter table public.ruolo_staff add column preparatore text check (preparatore in ('atletico', 'portieri'));
update public.ruolo_staff set preparatore = 'portieri' where nome ilike '%portier%';
update public.ruolo_staff set preparatore = 'atletico' where nome ilike '%atletic%' and preparatore is null;

alter table public.assenza add column sostituto_id uuid;
alter table public.assenza add column sostituto_nome text check (sostituto_nome is null or length(trim(sostituto_nome)) between 1 and 80);
alter table public.assenza add foreign key (sostituto_id, societa_id) references public.persona (id, societa_id);

notify pgrst, 'reload schema';

commit;
