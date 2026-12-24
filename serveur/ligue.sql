-- Trajectoire · Le service de la ligue entre potes (Supabase, ou tout Postgres derrière PostgREST).
-- À exécuter une fois dans l'éditeur SQL du projet ; le relancer met les fonctions à jour sans toucher aux données.
-- Les tables vivent dans le schéma privé « ligue », que l'API n'expose pas : le jeu ne passe que par les fonctions ligue_*.
-- Un joueur n'a pas de compte : son navigateur tire une clé secrète, dont seule l'empreinte est gardée ici.
begin;

create schema if not exists ligue;
revoke all on schema ligue from public;

create table if not exists ligue.joueurs (
  id     bigint generated always as identity primary key,
  cle    text not null unique,                 -- empreinte sha256 de la clé secrète
  pseudo text not null check (char_length(pseudo) between 2 and 16),
  cree   timestamptz not null default now()
);
create index if not exists joueurs_cree on ligue.joueurs (cree);
create table if not exists ligue.ligues (
  id   bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  nom  text not null check (char_length(nom) between 2 and 24),
  chef bigint references ligue.joueurs (id),
  cree timestamptz not null default now()
);
create table if not exists ligue.membres (
  ligue  bigint not null references ligue.ligues (id) on delete cascade,
  joueur bigint not null references ligue.joueurs (id) on delete cascade,
  entre  date not null,
  parti  date,                                 -- parti ou exclu : ses semaines gagnées restent au palmarès
  exclu  boolean not null default false,
  primary key (ligue, joueur)
);
create index if not exists membres_joueur on ligue.membres (joueur);
create table if not exists ligue.scores (
  joueur bigint not null references ligue.joueurs (id) on delete cascade,
  jour   date not null,
  gestes text not null check (gestes ~ '^[01]{5}$'),   -- les cinq gestes dans l'ordre, 1 = réussi
  primary key (joueur, jour)
);
alter table ligue.joueurs enable row level security;
alter table ligue.ligues  enable row level security;
alter table ligue.membres enable row level security;
alter table ligue.scores  enable row level security;

-- le « aujourd'hui » du joueur, ramené à ce qui est possible sur Terre au même instant
create or replace function ligue.jour_de(p_jour date) returns date language sql stable set search_path = '' as $$
  select greatest(least(coalesce(p_jour, (now() at time zone 'utc')::date), (now() at time zone 'utc')::date + 1), (now() at time zone 'utc')::date - 1);
$$;
create or replace function ligue.propre(p_txt text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(coalesce(p_txt, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g'));
$$;
create or replace function ligue.empreinte(p_cle text) returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_cle is null or p_cle !~ '^[0-9a-f]{32}$' then raise exception 'cle_invalide'; end if;
  return encode(sha256(convert_to(p_cle, 'UTF8')), 'hex');
end $$;
-- le joueur de cette clé, créé ou renommé au passage
create or replace function ligue.joueur(p_cle text, p_pseudo text) returns bigint language plpgsql set search_path = '' as $$
declare v_h text := ligue.empreinte(p_cle); v_nom text := ligue.propre(p_pseudo); v_id bigint;
begin
  if char_length(v_nom) not between 2 and 16 then raise exception 'pseudo_invalide'; end if;
  update ligue.joueurs set pseudo = v_nom where cle = v_h returning id into v_id;
  if v_id is null then
    -- un frein contre un robot qui remplirait la base
    if (select count(*) from ligue.joueurs where cree > now() - interval '1 hour') >= 500 then raise exception 'trop_de_monde'; end if;
    insert into ligue.joueurs (cle, pseudo) values (v_h, v_nom)
      on conflict (cle) do update set pseudo = excluded.pseudo returning id into v_id;
  end if;
  return v_id;
end $$;
create or replace function ligue.connu(p_cle text) returns bigint language sql stable set search_path = '' as $$
  select id from ligue.joueurs where cle = ligue.empreinte(p_cle);
$$;

create or replace function public.ligue_creer(p_cle text, p_pseudo text, p_nom text, p_jour date) returns text
language plpgsql security definer set search_path = '' as $$
declare v_j bigint; v_l bigint; v_code text; v_nom text := ligue.propre(p_nom);
        v_abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if char_length(v_nom) not between 2 and 24 then raise exception 'nom_invalide'; end if;
  v_j := ligue.joueur(p_cle, p_pseudo);
  perform 1 from ligue.joueurs where id = v_j for update;
  if (select count(*) from ligue.membres where joueur = v_j and parti is null) >= 5 then raise exception 'trop_de_ligues'; end if;
  if (select count(*) from ligue.ligues where chef = v_j and cree > now() - interval '1 day') >= 10 then raise exception 'trop_de_ligues'; end if;
  loop
    select string_agg(substr(v_abc, 1 + floor(random() * 32)::int, 1), '') into v_code from generate_series(1, 6);
    insert into ligue.ligues (code, nom, chef) values (v_code, v_nom, v_j) on conflict (code) do nothing returning id into v_l;
    exit when v_l is not null;
  end loop;
  insert into ligue.membres (ligue, joueur, entre) values (v_l, v_j, ligue.jour_de(p_jour));
  return v_code;
end $$;

-- ce que voit un invité avant de rejoindre : le nom de la ligue et qui y joue
create or replace function public.ligue_apercu(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', l.code, 'nom', l.nom, 'membres',
    coalesce((select jsonb_agg(j.pseudo order by m.entre, j.id) from ligue.membres m join ligue.joueurs j on j.id = m.joueur where m.ligue = l.id and m.parti is null), '[]'::jsonb))
  from ligue.ligues l where l.code = upper(p_code);
$$;

create or replace function public.ligue_rejoindre(p_cle text, p_pseudo text, p_code text, p_jour date) returns text
language plpgsql security definer set search_path = '' as $$
declare v_j bigint; v_l ligue.ligues; v_m ligue.membres;
begin
  -- la ligue est verrouillée le temps de compter : deux arrivées en même temps ne dépassent pas la limite
  select * into v_l from ligue.ligues where code = upper(p_code) for update;
  if v_l.id is null then raise exception 'code_inconnu'; end if;
  v_j := ligue.joueur(p_cle, p_pseudo);
  select * into v_m from ligue.membres where ligue = v_l.id and joueur = v_j;
  if v_m.exclu then raise exception 'exclu'; end if;
  if v_m.joueur is null or v_m.parti is not null then
    if (select count(*) from ligue.membres where joueur = v_j and parti is null) >= 5 then raise exception 'trop_de_ligues'; end if;
    if (select count(*) from ligue.membres where ligue = v_l.id and parti is null) >= 30 then raise exception 'ligue_pleine'; end if;
    insert into ligue.membres (ligue, joueur, entre) values (v_l.id, v_j, ligue.jour_de(p_jour))
      on conflict (ligue, joueur) do update set parti = null;
  end if;
  if v_l.chef is null then update ligue.ligues set chef = v_j where id = v_l.id; end if;
  return v_l.code;
end $$;

create or replace function public.ligue_pseudo(p_cle text, p_pseudo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if ligue.connu(p_cle) is null then raise exception 'joueur_inconnu'; end if;
  perform ligue.joueur(p_cle, p_pseudo);
end $$;

-- p_membre absent : je pars ; sinon le chef exclut ce joueur
create or replace function public.ligue_quitter(p_cle text, p_code text, p_jour date, p_membre bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_j bigint := ligue.connu(p_cle); v_l ligue.ligues; v_qui bigint;
begin
  select * into v_l from ligue.ligues where code = upper(p_code) for update;
  if v_j is null or v_l.id is null then raise exception 'code_inconnu'; end if;
  v_qui := coalesce(p_membre, v_j);
  if v_qui <> v_j and v_l.chef is distinct from v_j then raise exception 'pas_chef'; end if;
  update ligue.membres set parti = ligue.jour_de(p_jour), exclu = (v_qui <> v_j) where ligue = v_l.id and joueur = v_qui and parti is null;
  if v_l.chef = v_qui then
    update ligue.ligues set chef = (select joueur from ligue.membres where ligue = v_l.id and parti is null order by entre, joueur limit 1) where id = v_l.id;
  end if;
end $$;

-- le tableau d'une ligue : la semaine en cours, le champion de la semaine d'avant et les titres de chacun.
-- Classement : le plus de gestes réussis, puis le plus de sans-faute ; à égalité parfaite, le titre se partage.
-- Une semaine ne sacre un champion que si deux joueurs au moins y ont joué.
create or replace function ligue.tableau(p_ligue bigint, p_moi bigint, p_jour date) returns jsonb
language sql stable set search_path = '' as $$
  with cette as (select date_trunc('week', p_jour::timestamp)::date as lundi),
  notes as (
    select m.joueur, m.parti, date_trunc('week', s.jour::timestamp)::date as lundi, s.jour, s.gestes, char_length(replace(s.gestes, '0', '')) as pts
    from ligue.membres m join ligue.scores s on s.joueur = m.joueur where m.ligue = p_ligue
      and date_trunc('week', s.jour::timestamp)::date >= date_trunc('week', m.entre::timestamp)::date
      and (m.parti is null or date_trunc('week', s.jour::timestamp)::date + 6 < m.parti)
  ),
  semaines as (select joueur, lundi, sum(pts)::int as pts, (count(*) filter (where pts = 5))::int as sf from notes group by joueur, lundi),
  rangs as (select *, rank() over (partition by lundi order by pts desc, sf desc) as rang, count(*) over (partition by lundi) as n from semaines),
  sacres as (select r.* from rangs r, cette where r.lundi < cette.lundi and r.rang = 1 and r.n > 1 and r.pts > 0)
  select jsonb_build_object('code', l.code, 'nom', l.nom, 'lundi', cette.lundi, 'chef', l.chef is not distinct from p_moi,
    'membres', (select jsonb_agg(jsonb_build_object('id', j.id, 'nom', j.pseudo, 'moi', j.id = p_moi, 'chef', j.id is not distinct from l.chef,
        'pts', coalesce(s.pts, 0), 'sf', coalesce(s.sf, 0), 'titres', (select count(*) from sacres where joueur = j.id),
        'jours', coalesce((select jsonb_object_agg(n.jour, n.gestes) from notes n where n.joueur = j.id and n.lundi = cette.lundi), '{}'::jsonb))
        order by coalesce(s.pts, 0) desc, coalesce(s.sf, 0) desc, m.entre, j.id)
      from ligue.membres m join ligue.joueurs j on j.id = m.joueur left join semaines s on s.joueur = j.id and s.lundi = cette.lundi
      where m.ligue = p_ligue and m.parti is null),
    'champion', (select jsonb_build_object('lundi', cette.lundi - 7, 'pts', max(c.pts), 'moi', bool_or(c.joueur = p_moi), 'noms', jsonb_agg(j.pseudo order by j.id))
      from sacres c join ligue.joueurs j on j.id = c.joueur where c.lundi = cette.lundi - 7 having count(*) > 0))
  from ligue.ligues l, cette where l.id = p_ligue;
$$;

-- le seul aller-retour du quotidien : envoie les journées finies (une journée notée ne bouge plus) et renvoie mes ligues
create or replace function public.ligue_sync(p_cle text, p_jour date, p_scores jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_j bigint := ligue.connu(p_cle); v_auj date := (now() at time zone 'utc')::date;
begin
  if v_j is null then return '{"ligues":[]}'::jsonb; end if;
  if jsonb_typeof(p_scores) = 'object' then
    -- trois jours de battement pour une journée jouée hors connexion
    insert into ligue.scores (joueur, jour, gestes)
      select v_j, d.jour, p_scores->>d.jour::text
      from (select v_auj + i as jour from generate_series(-3, 1) i) d
      where p_scores->>d.jour::text ~ '^[01]{5}$'
      on conflict do nothing;
  end if;
  return jsonb_build_object('ligues', coalesce((select jsonb_agg(ligue.tableau(m.ligue, v_j, ligue.jour_de(p_jour)) order by m.entre, m.ligue)
    from ligue.membres m where m.joueur = v_j and m.parti is null), '[]'::jsonb));
end $$;

-- les visiteurs n'ont que les six fonctions du jeu
revoke all on all tables in schema ligue from public, anon, authenticated;
revoke all on all functions in schema ligue from public, anon, authenticated;
revoke all on function public.ligue_creer(text, text, text, date), public.ligue_apercu(text), public.ligue_rejoindre(text, text, text, date),
  public.ligue_pseudo(text, text), public.ligue_quitter(text, text, date, bigint), public.ligue_sync(text, date, jsonb) from public;
grant execute on function public.ligue_creer(text, text, text, date), public.ligue_apercu(text), public.ligue_rejoindre(text, text, text, date),
  public.ligue_pseudo(text, text), public.ligue_quitter(text, text, date, bigint), public.ligue_sync(text, date, jsonb) to anon, authenticated;

commit;
-- l'API relit la liste des fonctions
notify pgrst, 'reload schema';
