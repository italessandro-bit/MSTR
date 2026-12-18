-- =====================================================================
-- MSTR – Migrazione 0003: ruolo e posizioni del giocatore
-- Ruolo: Portiere, Difensore, Centrocampista, Attaccante (uno solo).
-- Posizioni: le posizioni in cui il giocatore può giocare (più di una),
-- con le sigle in uso nei videogiochi di calcio.
-- =====================================================================

begin;

alter table public.profilo_giocatore
  add column ruolo text
    check (ruolo in ('Portiere', 'Difensore', 'Centrocampista', 'Attaccante')),
  add column posizioni text[] not null default '{}'
    check (posizioni <@ array[
      'POR',
      'TD', 'TDA', 'DC', 'TS', 'TSA',
      'CDC', 'CC', 'COC', 'ED', 'ES',
      'AD', 'AS', 'SP', 'AT'
    ]::text[]);

-- Recupera il ruolo già scritto a mano, se corrisponde a uno dei quattro
update public.profilo_giocatore p
   set ruolo = initcap(trim(p.ruolo_preferito))
 where initcap(trim(p.ruolo_preferito)) in ('Portiere', 'Difensore', 'Centrocampista', 'Attaccante');

comment on column public.profilo_giocatore.ruolo_preferito is 'Non più usata: sostituita da ruolo e posizioni.';
comment on column public.profilo_giocatore.ruoli_secondari is 'Non più usata: sostituita da posizioni.';

-- Nuova versione dell'inserimento in squadra, con ruolo e posizioni
drop function if exists public.aggiungi_alla_squadra(
  uuid, public.tipo_appartenenza, uuid, text, text, date, date, integer, text, uuid, boolean,
  public.natura_appartenenza
);

create function public.aggiungi_alla_squadra(
  p_squadra uuid,
  p_tipo public.tipo_appartenenza,
  p_persona uuid,              -- persona esistente, oppure null per crearne una nuova
  p_nome text,
  p_cognome text,
  p_data_nascita date,
  p_data_inizio date,
  p_numero_maglia integer,
  p_ruolo text,
  p_posizioni text[],
  p_ruolo_staff uuid,
  p_responsabile boolean,
  p_natura public.natura_appartenenza
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_societa uuid;
  v_persona uuid := p_persona;
  v_appartenenza uuid;
begin
  select societa_id into v_societa from public.squadra where id = p_squadra;
  if v_societa is null then
    raise exception 'Squadra non trovata';
  end if;

  if v_persona is null then
    insert into public.persona (societa_id, nome, cognome, data_nascita)
    values (v_societa, trim(p_nome), trim(p_cognome), p_data_nascita)
    returning id into v_persona;
  end if;

  if p_tipo = 'giocatore' then
    -- Per una persona già esistente aggiorna ruolo e posizioni solo se indicati
    insert into public.profilo_giocatore (persona_id, societa_id, ruolo, posizioni)
    values (v_persona, v_societa, p_ruolo, coalesce(p_posizioni, '{}'))
    on conflict (persona_id) do update
      set ruolo = coalesce(excluded.ruolo, public.profilo_giocatore.ruolo),
          posizioni = case when cardinality(excluded.posizioni) > 0
                           then excluded.posizioni
                           else public.profilo_giocatore.posizioni end;
  end if;

  insert into public.appartenenza (
    societa_id, persona_id, squadra_id, tipo, ruolo_staff_id, responsabile, natura,
    data_inizio, numero_maglia
  ) values (
    v_societa, v_persona, p_squadra, p_tipo,
    case when p_tipo = 'staff' then p_ruolo_staff end,
    case when p_tipo = 'staff' then coalesce(p_responsabile, false) else false end,
    coalesce(p_natura, 'principale'),
    coalesce(p_data_inizio, current_date),
    case when p_tipo = 'giocatore' then p_numero_maglia end
  ) returning id into v_appartenenza;

  return v_appartenenza;
end;
$$;

revoke execute on function public.aggiungi_alla_squadra(uuid, public.tipo_appartenenza, uuid, text, text, date, date, integer, text, text[], uuid, boolean, public.natura_appartenenza) from public, anon;
grant execute on function public.aggiungi_alla_squadra(uuid, public.tipo_appartenenza, uuid, text, text, date, date, integer, text, text[], uuid, boolean, public.natura_appartenenza) to authenticated;

commit;
