-- MSTR – Migrazione 0021: nuovi fondi (sabbia, palestra) e disegno del campo
-- campo.linee: tipo di segnature (null = automatico dal formato)
-- campo.aspetto: come si disegna il fondo (null = automatico dal fondo)
begin;
alter table public.campo drop constraint campo_fondo_check;
alter table public.campo add constraint campo_fondo_check
  check (fondo in ('erba_naturale', 'erba_sintetica', 'terra', 'sabbia', 'palestra', 'altro'));
alter table public.campo add column linee text
  check (linee in ('a11', 'a9', 'a7_due_aree', 'a7_area', 'a5_curva', 'a5_squadrata', 'senza_aree', 'nessuna'));
alter table public.campo add column aspetto text
  check (aspetto in ('erba_naturale', 'erba_sintetica', 'terra', 'sabbia', 'palestra', 'neutro'));
notify pgrst, 'reload schema';
commit;
