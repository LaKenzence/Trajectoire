-- Vérifie serveur/ligue.sql sur une vraie base, sans rien y laisser : psql -v ON_ERROR_STOP=1 -f serveur/ligue-test.sql
begin;
set local datestyle = 'ISO';
do $$
declare
  a text := repeat('a', 32); b text := repeat('b', 32); c text := repeat('c', 32);
  auj date := (now() at time zone 'utc')::date; lundi date := date_trunc('week', auj::timestamp)::date;
  code text; e jsonb; l jsonb; id_c bigint; msg text;
begin
  code := public.ligue_creer(a, '  Ken<b>zo ', 'Les   Boss', auj);
  assert code ~ '^[A-Z0-9]{6}$', 'code';
  perform public.ligue_rejoindre(b, 'Karim', lower(code), auj);
  perform public.ligue_rejoindre(b, 'Karim', code, auj);
  assert public.ligue_apercu(code)->'membres' = '["Kenbzo", "Karim"]', public.ligue_apercu(code)::text;
  assert public.ligue_apercu('ZZZZZZ') is null;

  -- une journée se note une fois ; dates impossibles et formats douteux ignorés
  perform public.ligue_sync(a, auj, jsonb_build_object(auj::text, '11111', (auj - 9)::text, '11111', 'pas-une-date', '11111'));
  e := public.ligue_sync(a, auj, jsonb_build_object(auj::text, '00000'));
  l := e->'ligues'->0;
  assert l->'membres'->0->>'pts' = '5' and l->'membres'->0->>'sf' = '1', 'premier score gardé';
  assert l->'membres'->0->'jours' = jsonb_build_object(auj::text, '11111'), 'hors délai ignoré';
  assert (l->>'chef')::boolean and l->>'nom' = 'Les Boss' and l->'champion' = 'null';
  perform public.ligue_sync(b, auj, jsonb_build_object(auj::text, 'x1111'));
  perform public.ligue_sync(b, auj, '[1]');
  assert public.ligue_sync(b, auj, null)->'ligues'->0->'membres'->1->>'pts' = '0';
  assert public.ligue_sync(repeat('d', 32), auj)->'ligues' = '[]', 'clé inconnue';

  -- semaine passée : à points égaux, les sans-faute départagent ; un membre arrivé depuis ne compte pas
  update ligue.membres set entre = lundi - 7;
  perform public.ligue_rejoindre(c, 'Tard', code, auj);
  insert into ligue.scores select id, lundi - 7, '11111' from ligue.joueurs where pseudo in ('Karim', 'Tard');
  insert into ligue.scores select id, lundi - 6, '11100' from ligue.joueurs where pseudo in ('Karim', 'Tard');
  insert into ligue.scores select id, lundi - 5, '11111' from ligue.joueurs where pseudo = 'Tard';
  insert into ligue.scores select id, lundi - 7, '11110' from ligue.joueurs where pseudo = 'Kenbzo';
  insert into ligue.scores select id, lundi - 6, '01111' from ligue.joueurs where pseudo = 'Kenbzo';
  l := public.ligue_sync(b, auj)->'ligues'->0;
  assert l->'champion'->'noms' = '["Karim"]' and (l->'champion'->>'moi')::boolean and l->'champion'->>'pts' = '8', l::text;
  -- égalité parfaite : titre partagé
  update ligue.scores set gestes = '11111' where jour = lundi - 7 and joueur = (select id from ligue.joueurs where pseudo = 'Kenbzo');
  update ligue.scores set gestes = '11100' where jour = lundi - 6 and joueur = (select id from ligue.joueurs where pseudo = 'Kenbzo');
  l := public.ligue_sync(a, auj)->'ligues'->0;
  assert jsonb_array_length(l->'champion'->'noms') = 2 and l->'membres'->0->>'titres' = '1', l::text;

  -- seul le chef exclut ; un exclu ne revient pas ; le chef qui part passe le brassard et son titre reste
  select id into id_c from ligue.joueurs where pseudo = 'Tard';
  begin perform public.ligue_quitter(b, code, auj, id_c); assert false; exception when raise_exception then get stacked diagnostics msg = message_text; assert msg = 'pas_chef', msg; end;
  perform public.ligue_quitter(a, code, auj, id_c);
  begin perform public.ligue_rejoindre(c, 'Tard', code, auj); assert false; exception when raise_exception then get stacked diagnostics msg = message_text; assert msg = 'exclu', msg; end;
  perform public.ligue_quitter(a, code, auj);
  l := public.ligue_sync(b, auj)->'ligues'->0;
  assert (l->>'chef')::boolean and jsonb_array_length(l->'membres') = 1 and jsonb_array_length(l->'champion'->'noms') = 2, l::text;
  perform public.ligue_rejoindre(a, 'Kenzo', code, auj);
  assert public.ligue_sync(a, auj)->'ligues'->0->'membres'->0->>'pts' = '5', 'ses points reviennent avec lui';

  begin perform public.ligue_creer(a, 'K', 'Nom', auj); assert false; exception when raise_exception then get stacked diagnostics msg = message_text; assert msg = 'pseudo_invalide', msg; end;
  begin perform public.ligue_creer('court', 'Kenzo', 'Nom', auj); assert false; exception when raise_exception then get stacked diagnostics msg = message_text; assert msg = 'cle_invalide', msg; end;
  for i in 1..4 loop perform public.ligue_creer(a, 'Kenzo', 'Ligue ' || i, auj); end loop;
  begin perform public.ligue_creer(a, 'Kenzo', 'De trop', auj); assert false; exception when raise_exception then get stacked diagnostics msg = message_text; assert msg = 'trop_de_ligues', msg; end;
end $$;
-- un visiteur ne lit aucune table et n'appelle aucune fonction interne
set local role anon;
do $$ begin
  begin perform 1 from ligue.joueurs; assert false, 'tables ouvertes'; exception when insufficient_privilege then null; end;
  begin perform ligue.tableau(1, 1, current_date); assert false, 'fonction interne ouverte'; exception when insufficient_privilege then null; end;
  perform public.ligue_apercu('ABCDEF');
end $$;
rollback;
\echo ligue.sql : tout est bon
