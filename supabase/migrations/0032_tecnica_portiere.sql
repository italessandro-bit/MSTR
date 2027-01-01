-- =====================================================================
-- MSTR – Migrazione 0032: la tecnica del portiere diventa un gruppo di
-- aspetti con le sue voci; icone nuove (testa, due mani, osso, porta).
-- La vecchia voce "Tecnica del portiere" è archiviata (resta leggibile).
-- =====================================================================

begin;

alter table public.categoria_lavoro drop constraint categoria_lavoro_gruppo_check;
alter table public.categoria_lavoro add constraint categoria_lavoro_gruppo_check check (gruppo in ('tecnico', 'tattico', 'fisico', 'portiere'));

update public.categoria_lavoro set archiviato_il = now()
where ambito = 'aspetto' and nome = 'Tecnica del portiere' and archiviato_il is null;

update public.categoria_lavoro c set icona = v.icona
from (values
  ('aspetto', 'Colpo di testa', 'testa'),
  ('aspetto', 'Rimessa laterale', 'due-mani'),
  ('aspetto', 'Mobilità articolare', 'bone'),
  ('esercizio', 'Portieri', 'porta')
) as v (ambito, nome, icona)
where c.ambito = v.ambito and c.nome = v.nome;

insert into public.categoria_lavoro (societa_id, ambito, gruppo, nome, icona, ordine)
select s.societa_id, 'aspetto', 'portiere', a.nome, a.icona, a.ordine
from (select distinct societa_id from public.categoria_lavoro) s
cross join (values
  ('Posizione di attesa', 'hourglass', 0),
  ('Spostamenti', 'chevrons-left-right', 1),
  ('Piazzamento', 'locate-fixed', 2),
  ('Presa', 'grab', 3),
  ('Tuffo', 'tuffo', 4),
  ('Deviazione e respinta', 'corner-up-left', 5),
  ('Uscita alta', 'arrow-big-up-dash', 6),
  ('Uscita bassa e uno contro uno', 'arrow-big-down-dash', 7),
  ('Rimessa con le mani', 'send', 8),
  ('Rinvio e gioco con i piedi', 'rocket', 9)
) as a (nome, icona, ordine)
on conflict do nothing;

notify pgrst, 'reload schema';

commit;
