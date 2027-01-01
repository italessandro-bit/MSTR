-- MSTR – Migrazione 0022: colore del campo indoor (palestra)
-- campo.colore: colore della resina; vuoto = parquet in legno
begin;
alter table public.campo add column colore text check (colore ~ '^#[0-9a-fA-F]{6}$');
notify pgrst, 'reload schema';
commit;
