-- MSTR – Migrazione 0023: link di Google Maps del luogo
begin;
alter table public.luogo add column link_mappa text check (link_mappa ~ '^https://');
notify pgrst, 'reload schema';
commit;
