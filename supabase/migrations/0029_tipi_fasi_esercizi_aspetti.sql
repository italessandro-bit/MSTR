-- =====================================================================
-- MSTR – Migrazione 0029: tipi di fase, tipologie di esercizio, aspetti
-- categoria_lavoro diventa l'anagrafica di tre liste della società:
--   ambito 'fase'      → tipo della fase della seduta (è il suo nome)
--   ambito 'esercizio' → tipologia dell'esercizio
--   ambito 'aspetto'   → aspetti su cui si lavora, per gruppo
--                         (tecnico, tattico, fisico)
-- Le voci di partenza seguono la metodologia FIGC-SGS; restano modificabili.
-- =====================================================================

begin;

alter table public.categoria_lavoro
  add column ambito text not null default 'esercizio' check (ambito in ('fase', 'esercizio', 'aspetto')),
  add column gruppo text check (gruppo in ('tecnico', 'tattico', 'fisico')),
  add constraint categoria_lavoro_gruppo check ((ambito = 'aspetto') = (gruppo is not null));

drop index public.categoria_lavoro_nome_unico;
create unique index categoria_lavoro_nome_unico on public.categoria_lavoro (societa_id, ambito, lower(nome)) where archiviato_il is null;

alter table public.esercizio add column aspetti jsonb not null default '[]'::jsonb;

do $$
declare
  s uuid;
begin
  for s in select distinct societa_id from public.categoria_lavoro loop
    -- Tipi di fase
    update public.categoria_lavoro set ambito = 'fase', ordine = 0 where societa_id = s and lower(nome) = 'attivazione';
    update public.categoria_lavoro set ambito = 'fase', ordine = 3, nome = 'Defaticamento' where societa_id = s and lower(nome) = 'defaticamento';
    insert into public.categoria_lavoro (societa_id, ambito, nome, colore, ordine) values
      (s, 'fase', 'Fase centrale', '#2563eb', 1),
      (s, 'fase', 'Partita finale', '#dc2626', 2),
      (s, 'fase', 'Altro', '#64748b', 4)
    on conflict do nothing;
    insert into public.categoria_lavoro (societa_id, ambito, nome, colore, ordine)
    select s, 'fase', 'Attivazione', '#f59e0b', 0
    where not exists (select 1 from public.categoria_lavoro where societa_id = s and ambito = 'fase' and lower(nome) = 'attivazione');

    -- Tipologie di esercizio (le voci di partenza prendono i nomi della metodologia)
    update public.categoria_lavoro set nome = 'Tecnico analitico', ordine = 0 where societa_id = s and ambito = 'esercizio' and nome = 'Tecnica';
    update public.categoria_lavoro set nome = 'Possesso palla', ordine = 2 where societa_id = s and ambito = 'esercizio' and nome = 'Possesso';
    update public.categoria_lavoro set nome = 'Situazionale', ordine = 3 where societa_id = s and ambito = 'esercizio' and nome = 'Situazionale';
    update public.categoria_lavoro set nome = 'Tattico', ordine = 5 where societa_id = s and ambito = 'esercizio' and nome = 'Tattica';
    update public.categoria_lavoro set nome = 'Partita a tema', ordine = 4 where societa_id = s and ambito = 'esercizio' and nome = 'Partita';
    update public.categoria_lavoro set nome = 'Fisico / condizionale', ordine = 7 where societa_id = s and ambito = 'esercizio' and nome = 'Atletica';
    update public.categoria_lavoro set nome = 'Portieri', ordine = 8 where societa_id = s and ambito = 'esercizio' and nome = 'Portieri';
    insert into public.categoria_lavoro (societa_id, ambito, nome, colore, ordine) values
      (s, 'esercizio', 'Tecnica in movimento', '#0284c7', 1),
      (s, 'esercizio', 'Coordinativo', '#d946ef', 6),
      (s, 'esercizio', 'Gioco', '#84cc16', 9)
    on conflict do nothing;
  end loop;
end $$;

-- Aspetti di partenza per ogni società che ha già le liste
insert into public.categoria_lavoro (societa_id, ambito, gruppo, nome, ordine)
select s.societa_id, 'aspetto', a.gruppo, a.nome, a.ordine
from (select distinct societa_id from public.categoria_lavoro) s
cross join (values
  ('tecnico', 'Conduzione', 0), ('tecnico', 'Dribbling e finta', 1), ('tecnico', 'Passaggio', 2),
  ('tecnico', 'Ricezione e controllo', 3), ('tecnico', 'Tiro', 4), ('tecnico', 'Colpo di testa', 5),
  ('tecnico', 'Protezione della palla', 6), ('tecnico', 'Contrasto e intercetto', 7),
  ('tecnico', 'Rimessa laterale', 8), ('tecnico', 'Tecnica del portiere', 9),
  ('tattico', 'Smarcamento', 0), ('tattico', 'Marcamento', 1), ('tattico', 'Ampiezza', 2),
  ('tattico', 'Profondità', 3), ('tattico', 'Sostegno e scaglionamento', 4), ('tattico', 'Mobilità', 5),
  ('tattico', 'Possesso e circolazione', 6), ('tattico', 'Costruzione dal basso', 7),
  ('tattico', 'Finalizzazione', 8), ('tattico', 'Pressing e temporeggiamento', 9),
  ('tattico', 'Copertura e diagonali', 10), ('tattico', 'Densità ed equilibrio', 11),
  ('tattico', 'Transizione positiva', 12), ('tattico', 'Transizione negativa', 13), ('tattico', 'Palle inattive', 14),
  ('fisico', 'Resistenza', 0), ('fisico', 'Forza', 1), ('fisico', 'Velocità e rapidità', 2),
  ('fisico', 'Mobilità articolare', 3), ('fisico', 'Coordinazione', 4), ('fisico', 'Equilibrio', 5),
  ('fisico', 'Agilità e cambi di direzione', 6), ('fisico', 'Reazione', 7), ('fisico', 'Orientamento e ritmo', 8)
) as a (gruppo, nome, ordine)
on conflict do nothing;

-- Le fasi già create prendono un tipo di fase, che diventa il loro nome
update public.fase_allenamento f
set categoria_id = t.id, titolo = t.nome
from public.categoria_lavoro t
where t.societa_id = f.societa_id and t.ambito = 'fase' and t.archiviato_il is null
  and t.nome = coalesce(
    (select case when c.ambito = 'fase' then c.nome when c.nome = 'Partita a tema' then 'Partita finale' end
     from public.categoria_lavoro c where c.id = f.categoria_id),
    'Fase centrale');

notify pgrst, 'reload schema';

commit;
