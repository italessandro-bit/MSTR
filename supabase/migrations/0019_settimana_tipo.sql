-- =====================================================================
-- MSTR – Migrazione 0019: settimana tipo dei programmi
-- Un programma ricorrente è una settimana tipo: per ogni giorno scelto
-- orari, campo, parte di campo e preparatori (atletico e dei portieri,
-- con le zone che occupano). programma_allenamento.settimana è un elenco:
--   [{giorno 1..7, ora 'HH:MM', fine 'HH:MM', campo uuid,
--     porzione {x,y,w,h}|null, preparatori {atletico:{...}, portieri:{...}}}]
-- I programmi esistenti non vengono toccati: finché non si salvano con la
-- settimana tipo restano con i loro valori (giorni, ora, campo, porzione).
-- =====================================================================

begin;

alter table public.programma_allenamento add column settimana jsonb;

-- Salva (crea se p_programma è null, altrimenti modifica da p_dal in poi)
-- un programma con la sua settimana tipo
create function public.salva_settimana_programma(
  p_programma uuid,
  p_squadra uuid,
  p_settimana jsonb,
  p_dal date,
  p_al date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_prog public.programma_allenamento;
  v_societa uuid;
  v_squadra uuid;
  v_id uuid;
  v_dal date;
  v_giorni integer[];
  v_primo jsonb;
  v_aggiornati integer := 0;
  v_tolti integer := 0;
  v_annullati integer := 0;
  v_creati integer := 0;
  v_personalizzati integer := 0;
begin
  if jsonb_typeof(p_settimana) <> 'array' or jsonb_array_length(p_settimana) = 0 then
    raise exception 'Scegli almeno un giorno della settimana';
  end if;
  select array_agg(distinct (e ->> 'giorno')::integer order by (e ->> 'giorno')::integer)
    into v_giorni from jsonb_array_elements(p_settimana) e;
  if cardinality(v_giorni) <> jsonb_array_length(p_settimana) then
    raise exception 'Giorno ripetuto nella settimana';
  end if;
  select e into v_primo from jsonb_array_elements(p_settimana) e order by (e ->> 'giorno')::integer limit 1;

  if p_programma is null then
    select societa_id, id into v_societa, v_squadra from public.squadra where id = p_squadra;
    if v_societa is null then
      raise exception 'Squadra non trovata';
    end if;
    insert into public.programma_allenamento
      (societa_id, squadra_id, giorni, ora_inizio, ora_fine, campo_id, data_inizio, data_fine, settimana)
    values (v_societa, v_squadra, v_giorni, (v_primo ->> 'ora')::time, (v_primo ->> 'fine')::time,
            (v_primo ->> 'campo')::uuid, p_dal, p_al, p_settimana)
    returning id into v_id;
    v_dal := p_dal;
  else
    select * into v_prog from public.programma_allenamento where id = p_programma and archiviato_il is null;
    if v_prog.id is null then
      raise exception 'Programma non trovato';
    end if;
    if p_al < v_prog.data_inizio then
      raise exception 'La fine del programma non può essere prima del suo inizio';
    end if;
    v_id := v_prog.id;
    v_societa := v_prog.societa_id;
    v_squadra := v_prog.squadra_id;
    v_dal := greatest(p_dal, v_prog.data_inizio);

    update public.programma_allenamento
       set giorni = v_giorni, ora_inizio = (v_primo ->> 'ora')::time, ora_fine = (v_primo ->> 'fine')::time,
           campo_id = (v_primo ->> 'campo')::uuid, porzione = null, preparatore = null,
           settimana = p_settimana, data_fine = p_al
     where id = v_id;

    -- Gli allenamenti modificati a mano restano come sono
    select count(*) into v_personalizzati from public.attivita
     where programma_id = v_id and archiviato_il is null and personalizzato
       and coalesce(data_programma, data) >= v_dal;

    update public.attivita a
       set ora = (s ->> 'ora')::time, ora_fine = (s ->> 'fine')::time,
           campo_id = (s ->> 'campo')::uuid, porzione = nullif(s -> 'porzione', 'null'::jsonb)
      from jsonb_array_elements(p_settimana) s
     where a.programma_id = v_id and a.archiviato_il is null and not a.personalizzato
       and a.data >= v_dal and a.data <= p_al
       and (s ->> 'giorno')::integer = extract(isodow from a.data)::integer;
    get diagnostics v_aggiornati = row_count;

    -- Preparatori: si aggiornano dove non sono stati decisi a mano
    update public.attivita a
       set preparatore = nullif(s -> 'preparatori', 'null'::jsonb)
      from jsonb_array_elements(p_settimana) s
     where a.programma_id = v_id and a.archiviato_il is null
       and a.data >= v_dal and a.data <= p_al
       and (s ->> 'giorno')::integer = extract(isodow from coalesce(a.data_programma, a.data))::integer
       and not coalesce((a.preparatore ->> 'manuale')::boolean, false);

    update public.attivita a
       set stato = 'annullata'
     where a.programma_id = v_id and a.archiviato_il is null and not a.personalizzato and a.data >= v_dal
       and (a.data > p_al or not (extract(isodow from a.data)::integer = any (v_giorni)))
       and exists (select 1 from public.fase_allenamento f where f.attivita_id = a.id and f.archiviato_il is null);
    get diagnostics v_annullati = row_count;

    update public.attivita a
       set archiviato_il = now()
     where a.programma_id = v_id and a.archiviato_il is null and not a.personalizzato and a.data >= v_dal
       and (a.data > p_al or not (extract(isodow from a.data)::integer = any (v_giorni)))
       and not exists (select 1 from public.fase_allenamento f where f.attivita_id = a.id and f.archiviato_il is null);
    get diagnostics v_tolti = row_count;
  end if;

  -- Giorni mancanti; un giorno già occupato da un allenamento spostato a
  -- mano (data_programma) non si ricrea
  insert into public.attivita
    (societa_id, squadra_id, tipo, data, data_programma, ora, ora_fine, campo_id, programma_id, porzione, preparatore)
  select v_societa, v_squadra, 'allenamento', g::date, g::date, (s ->> 'ora')::time, (s ->> 'fine')::time,
         (s ->> 'campo')::uuid, v_id, nullif(s -> 'porzione', 'null'::jsonb), nullif(s -> 'preparatori', 'null'::jsonb)
    from generate_series(v_dal, p_al, interval '1 day') as g
    join jsonb_array_elements(p_settimana) s on (s ->> 'giorno')::integer = extract(isodow from g)::integer
   where not exists (
       select 1 from public.attivita a
        where a.programma_id = v_id and a.archiviato_il is null
          and (a.data = g::date or a.data_programma = g::date)
     );
  get diagnostics v_creati = row_count;

  return jsonb_build_object('id', v_id, 'aggiornati', v_aggiornati, 'creati', v_creati, 'tolti', v_tolti,
                            'annullati', v_annullati, 'personalizzati', v_personalizzati);
end;
$$;

revoke execute on function public.salva_settimana_programma(uuid, uuid, jsonb, date, date) from public, anon;
grant execute on function public.salva_settimana_programma(uuid, uuid, jsonb, date, date) to authenticated;

notify pgrst, 'reload schema';

commit;
