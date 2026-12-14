\set ON_ERROR_STOP 0
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select public.crea_societa_iniziale('ASD Test', '2026/27', '2026-07-01', '2027-06-30') as soc \gset
select count(*) as categorie from categoria;
select id as stag from stagione \gset
select id as cat from categoria where nome='Esordienti' \gset
select public.crea_squadra(:'soc', :'stag', '2014 Provinciale', :'cat', 'Provinciale', 'U13', 2014, 2014) as sq \gset
select public.crea_squadra(:'soc', :'stag', '2013 Regionale', :'cat', 'Regionale', 'U14', 2013, 2013) as sq2 \gset
select public.aggiungi_alla_squadra(:'sq', 'giocatore', null, 'Mario', 'Rossi', '2014-03-02', '2026-09-01', 10, 'Attaccante', null, null, 'principale') as app \gset
select id as mario from persona where nome='Mario' \gset
-- sovrapposizione: deve fallire
select public.aggiungi_alla_squadra(:'sq2', 'giocatore', :'mario', null, null, null, '2026-10-01', 7, null, null, null, 'principale');
-- secondaria: ok
select public.aggiungi_alla_squadra(:'sq2', 'giocatore', :'mario', null, null, null, '2026-10-01', 7, null, null, null, 'secondaria') is not null as secondaria_ok;
-- trasferimento
select public.trasferisci(:'app', :'sq2', '2027-01-15') is not null as trasf_ok;
select s.nome, a.natura, a.data_inizio, a.data_fine, a.motivo_chiusura from appartenenza a join squadra s on s.id=a.squadra_id order by a.data_inizio, a.natura;
-- delete vietato (nessuna riga cancellata)
delete from persona; select count(*) as persone_dopo_delete from persona;
-- staff
select id as rs from ruolo_staff where nome='Allenatore' \gset
select public.aggiungi_alla_squadra(:'sq', 'staff', null, 'Alessandro', 'Bianchi', null, null, null, null, :'rs', true, 'principale') is not null as staff_ok;
select count(*) as righe_registro from registro_modifiche;
-- seconda volta crea società: errore
select public.crea_societa_iniziale('Altra', '2026/27', '2026-07-01', '2027-06-30');
-- altro utente: non vede nulla e non può scrivere
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select count(*) as persone_viste_da_altro from persona;
insert into persona (societa_id, nome, cognome) values (:'soc', 'X', 'Y');
-- anonimo
reset role; set role anon; select count(*) from persona;
