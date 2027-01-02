-- Rigori sbagliati (nostri o avversari) e rigori parati dal nostro portiere
alter type public.tipo_evento add value if not exists 'rigore_sbagliato';
alter type public.tipo_evento add value if not exists 'rigore_parato';
