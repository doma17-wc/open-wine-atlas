-- Admin: what members wrote, and how often each account opens the atlas.
--
-- 1. Opens. account_activity kept only the latest time. It now also keeps two counters per account: how many times
--    the atlas was opened and on how many days. An "open" is a visit after at least 30 minutes away; the map pings
--    touch_seen() every few minutes while it is open and visible, so one long session counts once. Still no history
--    of when: two numbers and the latest time. Counted since 29 November 2026; accounts seen before start at one.
-- 2. Posts. admin_posts() lists everything members made public: discussions, replies and shared tasting notes.
--    Nothing private (notes, private tastings) and nothing the member deleted.

alter table public.account_activity
  add column if not exists opens integer not null default 0,
  add column if not exists days_active integer not null default 0;
update public.account_activity set opens = 1, days_active = 1 where opens = 0;

create or replace function public.touch_seen()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_prev timestamptz;
  v_today date := (now() at time zone 'Europe/Zurich')::date;
  v_open boolean;
  v_day boolean;
begin
  if v_uid is null then return; end if;
  select a.last_seen_at into v_prev from public.account_activity a where a.user_id = v_uid for update;
  if v_prev > now() - interval '1 minute' then return; end if;
  v_open := v_prev is null or v_prev < now() - interval '30 minutes';
  v_day := v_prev is null or (v_prev at time zone 'Europe/Zurich')::date < v_today;
  insert into public.account_activity as a (user_id, last_seen_at, opens, days_active) values (v_uid, now(), 1, 1)
  on conflict (user_id) do update set last_seen_at = excluded.last_seen_at,
    opens = a.opens + case when v_open then 1 else 0 end,
    days_active = a.days_active + case when v_day then 1 else 0 end;
  -- the first visit of the day (Zurich time) counts once in the daily total
  if v_day then
    insert into public.site_events as e (name, n) values ('active_accounts', 1)
    on conflict (day, name) do update set n = e.n + 1;
  end if;
end $$;

-- the accounts table, with opens, days and public posts per account
drop function public.admin_users();
create function public.admin_users()
returns table (email text, created_at timestamptz, last_sign_in_at timestamptz, last_seen_at timestamptz, confirmed boolean, signup_source text,
               founding_spot integer, display_name text, level text, studying text, location text,
               saved integer, tastings integer, notes integer, study integer,
               opens integer, days_active integer, posts integer, handle text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select u.email::text, u.created_at, u.last_sign_in_at, greatest(u.last_sign_in_at, a.last_seen_at), u.email_confirmed_at is not null,
         coalesce(u.raw_user_meta_data ->> 'signup_source', 'direct'),
         (select (select count(*)::integer from public.founding_waitlist c where c.status = 'confirmed' and c.position <= w.position)
            from public.founding_waitlist w where w.status = 'confirmed' and lower(w.email::text) = lower(u.email)),
         p.display_name, p.level, p.studying, p.location,
         (select count(*)::integer from public.atlas_items i where i.user_id = u.id and i.kind = 'saved' and not i.deleted),
         (select count(*)::integer from public.atlas_items i where i.user_id = u.id and i.kind = 'tasting' and not i.deleted),
         (select count(*)::integer from public.atlas_items i where i.user_id = u.id and i.kind = 'note' and not i.deleted),
         (select count(*)::integer from public.atlas_items i where i.user_id = u.id and i.kind = 'study' and not i.deleted),
         coalesce(a.opens, 0), coalesce(a.days_active, 0),
         (select count(*)::integer from public.forum_threads t where t.author = u.id and not t.deleted)
           + (select count(*)::integer from public.forum_comments c where c.author = u.id and not c.deleted)
           + (select count(*)::integer from public.atlas_items i where i.user_id = u.id and i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') = 'true'),
         p.handle
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.account_activity a on a.user_id = u.id
  order by u.created_at desc;
end $$;

-- everything members made public, newest first
create or replace function public.admin_posts(p_limit integer default 500)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x.j order by x.at desc) from (
    select * from (
      select t.created_at as at, jsonb_strip_nulls(jsonb_build_object(
               'type', 'thread', 'id', t.id, 'item', 'thread:' || t.id, 'at', t.created_at, 'title', t.title, 'body', t.body,
               'place_id', t.place_id, 'room', t.room, 'kind', t.kind, 'score', t.score, 'replies', t.replies,
               'handle', p.handle, 'name', p.display_name, 'email', u.email,
               'hidden', exists (select 1 from public.moderation_hidden h where h.user_id = t.author and h.item_id = 'thread:' || t.id),
               'blocked', exists (select 1 from public.moderation_blocks b where b.user_id = t.author))) as j
        from public.forum_threads t join auth.users u on u.id = t.author left join public.profiles p on p.id = t.author
       where not t.deleted
      union all
      select c.created_at, jsonb_strip_nulls(jsonb_build_object(
               'type', 'comment', 'id', c.id, 'item', 'comment:' || c.id, 'at', c.created_at, 'body', c.body, 'score', c.score,
               'thread', c.thread_id, 'title', (select t.title from public.forum_threads t where t.id = c.thread_id),
               'handle', p.handle, 'name', p.display_name, 'email', u.email,
               'hidden', exists (select 1 from public.moderation_hidden h where h.user_id = c.author and h.item_id = 'comment:' || c.id),
               'blocked', exists (select 1 from public.moderation_blocks b where b.user_id = c.author)))
        from public.forum_comments c join auth.users u on u.id = c.author left join public.profiles p on p.id = c.author
       where not c.deleted
      union all
      select i.updated_at, jsonb_strip_nulls(jsonb_build_object(
               'type', 'tasting', 'id', i.item_id, 'item', i.item_id, 'at', i.updated_at,
               'title', nullif(trim(concat_ws(' ', left(i.data ->> 'wine', 140), case when (i.data ->> 'vintage') ~ '^\d{4}$' then i.data ->> 'vintage' end)), ''),
               'body', left(i.data ->> 'note', 3000), 'place_id', left(i.data ->> 'placeId', 120), 'place', left(i.data ->> 'place', 140),
               'points', case when (i.data ->> 'score') ~ '^\d{2,3}$' then (i.data ->> 'score')::int end,
               'handle', p.handle, 'name', p.display_name, 'email', u.email,
               'hidden', exists (select 1 from public.moderation_hidden h where h.user_id = i.user_id and h.item_id = i.item_id),
               'blocked', exists (select 1 from public.moderation_blocks b where b.user_id = i.user_id)))
        from public.atlas_items i join auth.users u on u.id = i.user_id left join public.profiles p on p.id = i.user_id
       where i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') = 'true'
    ) all_posts order by at desc limit greatest(1, least(coalesce(p_limit, 500), 2000))
  ) x), '[]'::jsonb);
end $$;

revoke all on function public.touch_seen(), public.admin_users(), public.admin_posts(integer) from public, anon, authenticated;
grant execute on function public.touch_seen(), public.admin_users(), public.admin_posts(integer) to authenticated;
