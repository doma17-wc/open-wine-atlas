-- The daily challenge is open in the apps from the first version, which has no Premium: its notification no longer waits
-- for the opening of Premium. Everything else as in 20261217190000_app_review_push.sql.

-- the phones to write to now. Each is marked in the same step, so two calls at once never write twice.
-- New answers in the member's own discussions come first; without them the daily challenge.
create or replace function public.push_claim(p_platforms text[], p_limit integer default 200)
returns table (token text, platform text, lang text, replies integer, thread uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
  with due as (
    select t.token, t.user_id, t.topics, coalesce(t.pushed_at, t.created_at) as since
      from public.push_tokens t
     where t.platform = any (p_platforms)
       and extract(hour from now() at time zone coalesce(t.tz, 'Europe/Zurich')) = 17
       and (t.pushed_at is null or t.pushed_at < now() - interval '20 hours')
  ), what as (
    select d.token, d.topics, r.n, r.thread
      from due d left join lateral (
        select count(*)::integer as n, (array_agg(c.thread_id order by c.created_at desc))[1] as thread
          from public.forum_comments c join public.forum_threads f on f.id = c.thread_id
         where f.author = d.user_id and c.author is distinct from d.user_id and c.created_at > greatest(d.since, now() - interval '7 days')
           and not c.deleted and not f.deleted
           and (c.author is null or (not exists (select 1 from public.moderation_blocks b where b.user_id = c.author)
             and not exists (select 1 from public.moderation_hidden h where h.user_id = c.author and h.item_id = 'comment:' || c.id)
             and not exists (select 1 from public.member_blocks mb where mb.blocker = d.user_id and mb.blocked = c.author)))
      ) r on d.user_id is not null and 'replies' = any (d.topics)
     where coalesce(r.n, 0) > 0 or 'daily' = any (d.topics)
     order by d.token limit least(greatest(p_limit, 1), 500)
  ), pick as (
    select t.token from public.push_tokens t join what w on w.token = t.token for update of t skip locked
  ), mark as (
    update public.push_tokens t set pushed_at = now() from pick where t.token = pick.token
      and (t.pushed_at is null or t.pushed_at < now() - interval '20 hours') returning t.token, t.platform, t.lang
  )
  select m.token, m.platform, m.lang, coalesce(w.n, 0), w.thread from mark m join what w on w.token = m.token;
end $$;
revoke all on function public.push_claim(text[], integer) from public, anon, authenticated;
grant execute on function public.push_claim(text[], integer) to service_role;
