-- =====================================================================
-- MSTR – Migrazione 0017: allenamenti di un programma modificati a mano
-- Un allenamento di un programma ricorrente può cambiare giorno, ora,
-- campo o parte di campo e restare parte del programma. Si ricorda:
-- - data_programma: il giorno che il programma aveva previsto;
-- - personalizzato: le modifiche successive del programma non lo toccano.
-- =====================================================================

begin;

alter table public.attivita
  add column data_programma date,
  add column personalizzato boolean not null default false;

update public.attivita set data_programma = data where programma_id is not null and data_programma is null;

create or replace function public.crea_programma_allenamenti(
  p_squadra uuid,
  p_giorni integer[],
  p_ora_inizio time,
  p_ora_fine time,
  p_campo uuid,
  p_dal date,
  p_al date,
  p_note text,
  p_porzione jsonb default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_societa uuid;
  v_programma uuid;
  v_create integer;
begin
  select societa_id into v_societa from public.squadra where id = p_squadra;
  if v_societa is null then
    raise exception 'Squadra non trovata';
  end if;

  insert into public.programma_allenamento
    (societa_id, squadra_id, giorni, ora_inizio, ora_fine, campo_id, data_inizio, data_fine, note, porzione)
  values (v_societa, p_squadra, p_giorni, p_ora_inizio, p_ora_fine, p_campo, p_dal, p_al, nullif(trim(p_note), ''), p_porzione)
  returning id into v_programma;

  insert into public.attivita
    (societa_id, squadra_id, tipo, data, data_programma, ora, ora_fine, campo_id, programma_id, porzione)
  select v_societa, p_squadra, 'allenamento', g::date, g::date, p_ora_inizio, p_ora_fine, p_campo, v_programma, p_porzione
    from generate_series(p_dal, p_al, interval '1 day') as g
   where extract(isodow from g)::integer = any (p_giorni);
  get diagnostics v_create = row_count;

  return v_create;
end;
$$;

create or replace function public.modifica_programma_allenamenti(
  p_programma uuid,
  p_giorni integer[],
  p_ora_inizio time,
  p_ora_fine time,
  p_campo uuid,
  p_porzione jsonb,
  p_al date,
  p_dal date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_prog public.programma_allenamento;
  v_dal date;
  v_aggiornati integer;
  v_tolti integer;
  v_annullati integer;
  v_creati integer;
  v_personalizzati integer;
begin
  select * into v_prog from public.programma_allenamento where id = p_programma and archiviato_il is null;
  if v_prog.id is null then
    raise exception 'Programma non trovato';
  end if;
  if p_al < v_prog.data_inizio then
    raise exception 'La fine del programma non può essere prima del suo inizio';
  end if;
  v_dal := greatest(p_dal, v_prog.data_inizio);

  update public.programma_allenamento
     set giorni = p_giorni, ora_inizio = p_ora_inizio, ora_fine = p_ora_fine,
         campo_id = p_campo, porzione = p_porzione, data_fine = p_al
   where id = p_programma;

  -- Gli allenamenti modificati a mano restano come sono
  select count(*) into v_personalizzati from public.attivita
   where programma_id = p_programma and archiviato_il is null and personalizzato
     and coalesce(data_programma, data) >= v_dal;

  update public.attivita
     set ora = p_ora_inizio, ora_fine = p_ora_fine, campo_id = p_campo, porzione = p_porzione
   where programma_id = p_programma and archiviato_il is null and not personalizzato
     and data >= v_dal and data <= p_al
     and extract(isodow from data)::integer = any (p_giorni);
  get diagnostics v_aggiornati = row_count;

  update public.attivita a
     set stato = 'annullata'
   where a.programma_id = p_programma and a.archiviato_il is null and not a.personalizzato and a.data >= v_dal
     and (a.data > p_al or not (extract(isodow from a.data)::integer = any (p_giorni)))
     and exists (select 1 from public.fase_allenamento f where f.attivita_id = a.id and f.archiviato_il is null);
  get diagnostics v_annullati = row_count;

  update public.attivita a
     set archiviato_il = now()
   where a.programma_id = p_programma and a.archiviato_il is null and not a.personalizzato and a.data >= v_dal
     and (a.data > p_al or not (extract(isodow from a.data)::integer = any (p_giorni)))
     and not exists (select 1 from public.fase_allenamento f where f.attivita_id = a.id and f.archiviato_il is null);
  get diagnostics v_tolti = row_count;

  -- Si creano i giorni mancanti; un giorno già occupato da un allenamento
  -- spostato a mano (data_programma) non si ricrea
  insert into public.attivita
    (societa_id, squadra_id, tipo, data, data_programma, ora, ora_fine, campo_id, programma_id, porzione)
  select v_prog.societa_id, v_prog.squadra_id, 'allenamento', g::date, g::date, p_ora_inizio, p_ora_fine, p_campo, p_programma, p_porzione
    from generate_series(v_dal, p_al, interval '1 day') as g
   where extract(isodow from g)::integer = any (p_giorni)
     and not exists (
       select 1 from public.attivita a
        where a.programma_id = p_programma and a.archiviato_il is null
          and (a.data = g::date or a.data_programma = g::date)
     );
  get diagnostics v_creati = row_count;

  return jsonb_build_object('aggiornati', v_aggiornati, 'creati', v_creati, 'tolti', v_tolti,
                            'annullati', v_annullati, 'personalizzati', v_personalizzati);
end;
$$;

notify pgrst, 'reload schema';

commit;
