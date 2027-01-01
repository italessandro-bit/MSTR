-- =====================================================================
-- MSTR – Migrazione 0030: icone per tipi di fase, tipologie e aspetti
-- Al posto dei colori, un'icona esplicativa (chiave dell'elenco dell'app).
-- =====================================================================

begin;

alter table public.categoria_lavoro add column icona text check (icona ~ '^[a-z0-9-]{1,40}$');

update public.categoria_lavoro c set icona = v.icona
from (values
  ('fase', 'Attivazione', 'flame'), ('fase', 'Fase centrale', 'target'), ('fase', 'Partita finale', 'trophy'),
  ('fase', 'Defaticamento', 'wind'), ('fase', 'Altro', 'ellipsis'),
  ('esercizio', 'Tecnico analitico', 'circle-dot'), ('esercizio', 'Tecnica in movimento', 'footprints'),
  ('esercizio', 'Possesso palla', 'repeat'), ('esercizio', 'Situazionale', 'swords'), ('esercizio', 'Partita a tema', 'goal'),
  ('esercizio', 'Tattico', 'network'), ('esercizio', 'Coordinativo', 'waypoints'), ('esercizio', 'Fisico / condizionale', 'dumbbell'),
  ('esercizio', 'Portieri', 'hand'), ('esercizio', 'Gioco', 'sparkles'),
  ('aspetto', 'Conduzione', 'footprints'), ('aspetto', 'Dribbling e finta', 'shuffle'), ('aspetto', 'Passaggio', 'arrow-right-left'),
  ('aspetto', 'Ricezione e controllo', 'magnet'), ('aspetto', 'Tiro', 'goal'), ('aspetto', 'Colpo di testa', 'arrow-up-from-dot'),
  ('aspetto', 'Protezione della palla', 'shield'), ('aspetto', 'Contrasto e intercetto', 'shield-x'), ('aspetto', 'Rimessa laterale', 'hand'),
  ('aspetto', 'Tecnica del portiere', 'grab'),
  ('aspetto', 'Smarcamento', 'move-up-right'), ('aspetto', 'Marcamento', 'user-check'), ('aspetto', 'Ampiezza', 'move-horizontal'),
  ('aspetto', 'Profondità', 'move-vertical'), ('aspetto', 'Sostegno e scaglionamento', 'network'), ('aspetto', 'Mobilità', 'orbit'),
  ('aspetto', 'Possesso e circolazione', 'repeat'), ('aspetto', 'Costruzione dal basso', 'arrow-up-from-line'), ('aspetto', 'Finalizzazione', 'crosshair'),
  ('aspetto', 'Pressing e temporeggiamento', 'shrink'), ('aspetto', 'Copertura e diagonali', 'shield-half'), ('aspetto', 'Densità ed equilibrio', 'layout-grid'),
  ('aspetto', 'Transizione positiva', 'trending-up'), ('aspetto', 'Transizione negativa', 'trending-down'), ('aspetto', 'Palle inattive', 'flag'),
  ('aspetto', 'Resistenza', 'heart-pulse'), ('aspetto', 'Forza', 'dumbbell'), ('aspetto', 'Velocità e rapidità', 'zap'),
  ('aspetto', 'Mobilità articolare', 'person-standing'), ('aspetto', 'Coordinazione', 'waypoints'), ('aspetto', 'Equilibrio', 'scale'),
  ('aspetto', 'Agilità e cambi di direzione', 'route'), ('aspetto', 'Reazione', 'timer'), ('aspetto', 'Orientamento e ritmo', 'compass')
) as v (ambito, nome, icona)
where c.ambito = v.ambito and c.nome = v.nome;

notify pgrst, 'reload schema';

commit;
