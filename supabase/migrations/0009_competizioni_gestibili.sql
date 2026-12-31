-- =====================================================================
-- MSTR – Migrazione 0009: competizioni gestibili dall'app
-- Le competizioni si creano, rinominano ed eliminano (archiviano) dalla
-- pagina Campionati della squadra. Un nome eliminato si può riusare:
-- l'unicità vale solo tra le competizioni non archiviate.
-- =====================================================================

begin;

drop index public.competizione_nome_unico;
create unique index competizione_nome_unico on public.competizione (societa_id, stagione_id, lower(nome))
  where archiviato_il is null;

-- crea_partita non deve agganciare una competizione archiviata
create or replace function public.crea_partita(
  p_squadra uuid,
  p_data date,
  p_ora time,
  p_luogo text,
  p_avversario text,
  p_in_casa boolean,
  p_competizione_nome text,
  p_competizione_tipo public.tipo_competizione,
  p_giocatori_per_parte integer,
  p_numero_tempi integer,
  p_durata_tempo_min integer,
  p_rientri_ammessi boolean,
  p_max_sostituzioni integer
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_societa uuid;
  v_stagione uuid;
  v_competizione uuid;
  v_attivita uuid;
begin
  select societa_id into v_societa from public.squadra where id = p_squadra;
  if v_societa is null then
    raise exception 'Squadra non trovata';
  end if;

  select id into v_stagione from public.stagione
   where societa_id = v_societa and stato = 'attiva';

  if nullif(trim(p_competizione_nome), '') is not null and v_stagione is not null then
    select id into v_competizione from public.competizione
     where societa_id = v_societa and stagione_id = v_stagione
       and lower(nome) = lower(trim(p_competizione_nome))
       and archiviato_il is null;
    if v_competizione is null then
      insert into public.competizione (societa_id, stagione_id, nome, tipo)
      values (v_societa, v_stagione, trim(p_competizione_nome), coalesce(p_competizione_tipo, 'campionato'))
      returning id into v_competizione;
    end if;
    insert into public.iscrizione_competizione (societa_id, competizione_id, squadra_id)
    values (v_societa, v_competizione, p_squadra)
    on conflict (competizione_id, squadra_id) do nothing;
  end if;

  insert into public.attivita (societa_id, squadra_id, tipo, data, ora, luogo)
  values (v_societa, p_squadra, 'partita', p_data, p_ora, nullif(trim(p_luogo), ''))
  returning id into v_attivita;

  insert into public.partita (
    attivita_id, societa_id, competizione_id, avversario, in_casa,
    giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni
  ) values (
    v_attivita, v_societa, v_competizione, trim(p_avversario), coalesce(p_in_casa, true),
    coalesce(p_giocatori_per_parte, 11), coalesce(p_numero_tempi, 2),
    coalesce(p_durata_tempo_min, 40), coalesce(p_rientri_ammessi, false), p_max_sostituzioni
  );

  return v_attivita;
end;
$$;

commit;
