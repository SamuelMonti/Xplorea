-- Voir tous les comptes Xplorea. Ne change rien : lecture seulement.
-- À coller dans Supabase > SQL Editor > New query, puis Run.
select
  p.full_name as nom,
  u.email,
  p.phone as telephone,
  case p.role when 'tourist' then 'visiteur' when 'partner' then 'partenaire' else 'administrateur' end as type_de_compte,
  (select string_agg(b.business_name || ' (' || b.type || ', ' || b.status || ')', ', ' order by b.id) from public.businesses b where b.user_id = p.id) as entreprises,
  (select count(*) from public.bookings r where r.user_id = p.id) + (select count(*) from public.business_bookings r where r.user_id = p.id) as reservations,
  (select count(*) from public.comments c where c.user_id = p.id) as commentaires,
  p.avatar is not null as a_une_photo,
  u.email_confirmed_at is not null as email_confirme,
  to_char(p.created_at at time zone 'Africa/Douala', 'DD/MM/YYYY HH24:MI') as inscrit_le,
  to_char(u.last_sign_in_at at time zone 'Africa/Douala', 'DD/MM/YYYY HH24:MI') as derniere_connexion
from public.profiles p
join auth.users u on u.id = p.id
order by p.created_at desc;
