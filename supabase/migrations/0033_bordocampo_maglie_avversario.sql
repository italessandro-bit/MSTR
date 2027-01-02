-- =====================================================================
-- MSTR – Migrazione 0033: Bordocampo
-- - colori delle maglie delle due squadre, per partita;
-- - formazione dell'avversario (modulo, posizioni e numeri) come evento.
-- Cartellini ad avversari e staff, motivi, dettagli dei gol, motivi dei
-- cambi ecc. vanno nei "dettagli" degli eventi esistenti.
-- =====================================================================

alter type public.tipo_evento add value if not exists 'formazione_avversario';

begin;

alter table public.partita
  add column maglia_noi text check (maglia_noi ~ '^#[0-9a-f]{6}$'),
  add column maglia_loro text check (maglia_loro ~ '^#[0-9a-f]{6}$');

notify pgrst, 'reload schema';

commit;
