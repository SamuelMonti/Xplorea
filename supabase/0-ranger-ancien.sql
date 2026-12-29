-- A exécuter UNE fois, AVANT schema.sql, si le projet contient déjà des tables d'une ancienne version du site.
-- Rien n'est effacé : les anciennes tables sont rangées, avec leurs données, dans un tiroir à part nommé « ancien ».
-- Pour en remettre une à sa place : alter table ancien.photos set schema public;

do $$
declare
  names text[] := array['profiles', 'partner_ids', 'partner_sessions', 'places', 'place_translations', 'photos', 'businesses', 'comments',
    'comment_likes', 'faqs', 'guides', 'rates', 'slots', 'bookings', 'business_bookings', 'waitlist', 'notifications', 'email_outbox'];
  functions text[] := array['quote', 'create_booking', 'cancel_booking', 'join_waitlist', 'accept_offer', 'leave_waitlist', 'my_bookings',
    'list_slots', 'list_places', 'list_businesses', 'list_comments', 'save_comment', 'toggle_like', 'admin_lists', 'admin_set_partner',
    'admin_set_payment', 'admin_cancel_slot', 'run_jobs', 'take_emails', 'check_identity', 'count_business'];
  item record;
  total bigint;
begin
  if to_regclass('public.email_outbox') is not null then
    raise exception 'La nouvelle version est déjà installée : ce fichier n''est plus utile, rien n''a été changé.';
  end if;
  create schema if not exists ancien;
  revoke all on schema ancien from public;
  create table if not exists ancien.journal (quoi text, nom text, detail text, le timestamptz default now());

  -- Old automatic actions on new accounts would fail once their tables have moved. Their text is kept in the journal.
  for item in select t.tgname, pg_get_triggerdef(t.oid) as definition, pg_get_functiondef(p.oid) as body
      from pg_trigger t join pg_proc p on p.oid = t.tgfoid
      where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal
        and p.prosrc ~* ('\m(' || array_to_string(names, '|') || ')\M') loop
    insert into ancien.journal (quoi, nom, detail) values ('action retirée', item.tgname, item.definition || E';\n' || item.body);
    execute format('drop trigger %I on auth.users', item.tgname);
  end loop;

  for item in select c.relname, c.relkind from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm') and c.relname = any (names) loop
    execute format('select count(*) from public.%I', item.relname) into total;
    execute format('alter %s public.%I set schema ancien', case item.relkind when 'v' then 'view' when 'm' then 'materialized view' else 'table' end, item.relname);
    insert into ancien.journal (quoi, nom, detail) values ('table rangée', item.relname, total || ' ligne(s) gardée(s)');
  end loop;

  for item in select p.oid::regprocedure as signature, p.proname from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname = any (functions)
        and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter routine %s set schema ancien', item.signature);
    insert into ancien.journal (quoi, nom, detail) values ('fonction rangée', item.proname, item.signature::text);
  end loop;
end $$;

select quoi, nom, left(detail, 80) as detail from ancien.journal order by quoi desc, nom;
