-- =====================================================================
-- MSTR – Migrazione 0031: ogni voce con un'icona diversa dalle altre
-- =====================================================================

begin;

update public.categoria_lavoro c set icona = v.icona
from (values
  ('esercizio', 'Coordinativo', 'person-running'),
  ('esercizio', 'Partita a tema', 'shirt'),
  ('esercizio', 'Portieri', 'guantone'),
  ('aspetto', 'Tiro', 'tiro'),
  ('aspetto', 'Conduzione', 'route'),
  ('aspetto', 'Sostegno e scaglionamento', 'triangle'),
  ('aspetto', 'Possesso e circolazione', 'refresh-cw'),
  ('aspetto', 'Forza', 'hand-fist'),
  ('aspetto', 'Coordinazione', 'person-arms-spread'),
  ('aspetto', 'Agilità e cambi di direzione', 'traffic-cone')
) as v (ambito, nome, icona)
where c.ambito = v.ambito and c.nome = v.nome;

notify pgrst, 'reload schema';

commit;
