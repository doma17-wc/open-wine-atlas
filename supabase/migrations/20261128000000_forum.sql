-- Community: discussions under every place of the atlas, a few rooms that are not tied to a place, and one feed.
--
-- A thread hangs on a place (place_id), on a room (study, grapes, vintages, trade) or on neither (general).
-- Members write threads and replies, one level of nesting, and can upvote. Reading is open to every visitor;
-- writing needs an account with a handle, so that a report always names its author.
--
-- The atlas itself writes under four desks (Atlas Daily, Study Desk, Data Desk, Vintage Desk). A desk post has no
-- author: it is marked with its desk and shown with an "Atlas team" badge, so nobody takes it for a member.
--
-- Every table is closed to the browser. Reading and writing go through the functions below, which apply the same
-- moderation as the Wine Passport (moderation_blocks, moderation_hidden, reports).

-- ---------- tables
create table if not exists public.forum_threads (
  id            uuid primary key default gen_random_uuid(),
  author        uuid references auth.users (id) on delete set null,
  desk          text check (desk in ('daily', 'study', 'data', 'vintage')),
  kind          text not null check (kind in ('question', 'tasting', 'study')),
  place_id      text check (char_length(place_id) <= 120),
  room          text check (room in ('study', 'grapes', 'vintages', 'trade')),
  title         text not null check (char_length(title) <= 140),
  body          text not null default '' check (char_length(body) <= 6000),
  score         integer not null default 0,
  replies       integer not null default 0,
  created_at    timestamptz not null default now(),
  last_activity timestamptz not null default now(),
  deleted       boolean not null default false,
  constraint forum_threads_one_voice check (author is null or desk is null),
  constraint forum_threads_one_home check (place_id is null or room is null)
);
create index if not exists forum_threads_new on public.forum_threads (created_at desc) where not deleted;
create index if not exists forum_threads_place on public.forum_threads (place_id, created_at desc) where not deleted and place_id is not null;
create index if not exists forum_threads_room on public.forum_threads (room, created_at desc) where not deleted and room is not null;
create index if not exists forum_threads_author on public.forum_threads (author, created_at desc);

create table if not exists public.forum_comments (
  id         uuid primary key default gen_random_uuid(),
  thread_id  uuid not null references public.forum_threads (id) on delete cascade,
  parent_id  uuid references public.forum_comments (id) on delete cascade,
  author     uuid references auth.users (id) on delete set null,
  desk       text check (desk in ('daily', 'study', 'data', 'vintage')),
  body       text not null check (char_length(body) <= 4000),
  score      integer not null default 0,
  created_at timestamptz not null default now(),
  deleted    boolean not null default false,
  constraint forum_comments_one_voice check (author is null or desk is null)
);
create index if not exists forum_comments_thread on public.forum_comments (thread_id, created_at);
create index if not exists forum_comments_author on public.forum_comments (author, created_at desc);

create table if not exists public.forum_votes (
  user_id    uuid not null references auth.users (id) on delete cascade,
  target     uuid not null,
  kind       text not null check (kind in ('thread', 'comment')),
  created_at timestamptz not null default now(),
  primary key (user_id, target)
);
create index if not exists forum_votes_target on public.forum_votes (target);

alter table public.forum_threads enable row level security;
alter table public.forum_comments enable row level security;
alter table public.forum_votes enable row level security;
revoke all on public.forum_threads, public.forum_comments, public.forum_votes from anon, authenticated;

-- a member deletes their account: the words go, the thread stays for those who answered
create or replace function public.forum_author_gone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.author is not null and new.author is null and new.desk is null then
    new.deleted := true;
    new.body := '';
    if tg_table_name = 'forum_threads' then new.title := '[removed]'; end if;
  end if;
  return new;
end $$;
drop trigger if exists forum_threads_author_gone on public.forum_threads;
create trigger forum_threads_author_gone before update of author on public.forum_threads
  for each row execute function public.forum_author_gone();
drop trigger if exists forum_comments_author_gone on public.forum_comments;
create trigger forum_comments_author_gone before update of author on public.forum_comments
  for each row execute function public.forum_author_gone();

-- reports now also cover threads and replies; their target_item is "thread:<id>" or "comment:<id>"
alter table public.reports drop constraint if exists reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('tasting', 'profile', 'thread', 'comment'));

-- ---------- helpers
-- who wrote it, as the public sees it: a desk of the atlas, or a member by handle (a link only when the Passport is public)
create or replace function public.forum_author_json(p_author uuid, p_desk text)
returns jsonb language sql stable set search_path = '' as $$
  select case
    when p_desk is not null then jsonb_build_object('desk', p_desk)
    when p_author is null then jsonb_build_object('gone', true)
    else (select jsonb_strip_nulls(jsonb_build_object('handle', p.handle, 'name', p.display_name, 'level', p.level,
                   'studying', p.studying, 'passport', case when p.is_public then true end))
            from public.profiles p where p.id = p_author)
  end;
$$;

-- may the public see something this member wrote?
create or replace function public.forum_visible(p_author uuid, p_item text)
returns boolean language sql stable set search_path = '' as $$
  select p_author is null
      or (not exists (select 1 from public.moderation_blocks b where b.user_id = p_author)
          and not exists (select 1 from public.moderation_hidden h where h.user_id = p_author and h.item_id = p_item));
$$;

create or replace function public.forum_thread_json(t public.forum_threads, p_full boolean)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', t.id, 'kind', t.kind, 'place_id', t.place_id, 'room', t.room, 'title', t.title,
    'body', case when p_full then t.body else nullif(left(t.body, 280), '') end,
    'more', case when not p_full and char_length(t.body) > 280 then true end,
    'score', t.score, 'replies', t.replies, 'at', t.created_at, 'active', t.last_activity,
    'by', public.forum_author_json(t.author, t.desk),
    'mine', case when t.author is not null and t.author = auth.uid() then true end,
    'voted', case when auth.uid() is not null and exists (select 1 from public.forum_votes v where v.user_id = auth.uid() and v.target = t.id) then true end));
$$;

-- ---------- reading
-- the feed: everything, one place, or one room; hot, new, top or lately active
create or replace function public.forum_feed(p_sort text default 'hot', p_place text default null, p_room text default null,
                                             p_kind text default null, p_limit integer default 30, p_offset integer default 0)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.forum_thread_json(x.t, false) order by x.rn), '[]'::jsonb) from (
    select t, row_number() over (order by
        case when p_sort = 'new' then extract(epoch from t.created_at)
             when p_sort = 'top' then t.score * 1e11 + extract(epoch from t.created_at) / 1e3
             when p_sort = 'active' then extract(epoch from t.last_activity)
             else (t.score + t.replies * 0.5 + 1) / power(extract(epoch from (now() - t.created_at)) / 3600 + 2, 1.5) end desc,
        t.created_at desc) as rn
      from public.forum_threads t
     where not t.deleted
       and (p_place is null or t.place_id = p_place)
       and (p_room is null or t.room = p_room)
       and (p_kind is null or t.kind = p_kind)
       and public.forum_visible(t.author, 'thread:' || t.id)
     order by rn
     limit least(greatest(coalesce(p_limit, 30), 1), 50) offset greatest(coalesce(p_offset, 0), 0)) x;
$$;

-- one thread with its replies, oldest first; a removed reply that was answered keeps its place, without its words
create or replace function public.forum_thread(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t public.forum_threads;
begin
  select * into t from public.forum_threads where id = p_id and not deleted;
  if not found or not public.forum_visible(t.author, 'thread:' || t.id) then return null; end if;
  return public.forum_thread_json(t, true) || jsonb_build_object('comments', coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', c.id, 'parent', c.parent_id, 'at', c.created_at, 'score', c.score,
        'body', case when c.gone then null else c.body end,
        'removed', case when c.gone then true end,
        'by', case when c.gone then null else public.forum_author_json(c.author, c.desk) end,
        'mine', case when not c.gone and c.author is not null and c.author = auth.uid() then true end,
        'voted', case when auth.uid() is not null and exists (select 1 from public.forum_votes v where v.user_id = auth.uid() and v.target = c.id) then true end))
      order by c.created_at)
    from (select c0.*, (c0.deleted or not public.forum_visible(c0.author, 'comment:' || c0.id)) as gone
            from public.forum_comments c0 where c0.thread_id = t.id) c
   where not c.gone or exists (select 1 from public.forum_comments k where k.parent_id = c.id and not k.deleted)), '[]'::jsonb));
end $$;

-- where the talk is: places with threads in the last 30 days
create or replace function public.forum_active_places(p_limit integer default 12)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place_id', x.place_id, 'threads', x.n) order by x.n desc, x.last desc), '[]'::jsonb) from (
    select t.place_id, count(*) as n, max(t.last_activity) as last
      from public.forum_threads t
     where not t.deleted and t.place_id is not null and t.last_activity > now() - interval '30 days'
       and public.forum_visible(t.author, 'thread:' || t.id)
     group by t.place_id order by n desc, last desc
     limit least(greatest(coalesce(p_limit, 12), 1), 40)) x;
$$;

-- tasting notes members shared on their Passports, newest first, for the feed
create or replace function public.forum_recent_tastings(p_limit integer default 10)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.u desc), '[]'::jsonb) from (
    select public.public_tasting_json(i, p) as j, i.updated_at as u
      from public.atlas_items i join public.profiles p on p.id = i.user_id
     where i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') = 'true' and p.is_public
       and not exists (select 1 from public.moderation_blocks b where b.user_id = i.user_id)
       and not exists (select 1 from public.moderation_hidden h where h.user_id = i.user_id and h.item_id = i.item_id)
     order by i.updated_at desc
     limit least(greatest(coalesce(p_limit, 10), 1), 30)) x;
$$;

-- ---------- writing
-- the member behind a write: signed in, with a handle, not blocked; young accounts write less and without links
create or replace function public.forum_writer(p_text text, p_table text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); p public.profiles; young boolean; n integer; last timestamptz; cap integer;
begin
  if uid is null then raise exception 'sign_in' using errcode = '42501'; end if;
  select * into p from public.profiles where id = uid;
  if p.handle is null then raise exception 'handle_needed' using errcode = 'P0001'; end if;
  if exists (select 1 from public.moderation_blocks b where b.user_id = uid) then raise exception 'blocked' using errcode = '42501'; end if;
  young := p.created_at > now() - interval '3 days';
  if young and p_text ~* '(https?://|www\.)' then raise exception 'links_later' using errcode = 'P0001'; end if;
  if p_table = 'thread' then
    select count(*), max(created_at) into n, last from public.forum_threads where author = uid and created_at > now() - interval '24 hours';
    cap := case when young then 3 else 12 end;
  else
    select count(*), max(created_at) into n, last from public.forum_comments where author = uid and created_at > now() - interval '24 hours';
    cap := case when young then 15 else 80 end;
  end if;
  if n >= cap then raise exception 'daily_limit' using errcode = 'P0001'; end if;
  if last is not null and last > now() - interval '20 seconds' then raise exception 'slow_down' using errcode = 'P0001'; end if;
  return uid;
end $$;

create or replace function public.forum_post(p_kind text, p_title text, p_body text default '', p_place text default null, p_room text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid; title text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')); body text := btrim(coalesce(p_body, '')); new_id uuid;
begin
  if p_kind not in ('question', 'tasting', 'study') then raise exception 'bad kind' using errcode = '22023'; end if;
  if char_length(title) < 8 or char_length(title) > 140 then raise exception 'title_length' using errcode = 'P0001'; end if;
  if char_length(body) > 6000 then raise exception 'body_length' using errcode = 'P0001'; end if;
  if p_place is not null and p_room is not null then p_room := null; end if;
  uid := public.forum_writer(title || ' ' || body, 'thread');
  insert into public.forum_threads (author, kind, place_id, room, title, body)
  values (uid, p_kind, nullif(left(btrim(p_place), 120), ''), p_room, title, body) returning id into new_id;
  return new_id;
end $$;

-- a reply; an answer to a reply hangs on the same first-level reply, so the page keeps one level of nesting
create or replace function public.forum_reply(p_thread uuid, p_body text, p_parent uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid; body text := btrim(coalesce(p_body, '')); t public.forum_threads; par public.forum_comments; new_id uuid;
begin
  if char_length(body) < 1 or char_length(body) > 4000 then raise exception 'body_length' using errcode = 'P0001'; end if;
  select * into t from public.forum_threads where id = p_thread and not deleted;
  if not found or not public.forum_visible(t.author, 'thread:' || t.id) then raise exception 'no such thread' using errcode = 'P0002'; end if;
  if p_parent is not null then
    select * into par from public.forum_comments where id = p_parent and thread_id = p_thread;
    if not found then raise exception 'no such reply' using errcode = 'P0002'; end if;
    p_parent := coalesce(par.parent_id, par.id);
  end if;
  uid := public.forum_writer(body, 'comment');
  insert into public.forum_comments (thread_id, parent_id, author, body) values (p_thread, p_parent, uid, body) returning id into new_id;
  update public.forum_threads set replies = replies + 1, last_activity = now() where id = p_thread;
  return new_id;
end $$;

-- upvote, or take the vote back; nobody votes for their own words
create or replace function public.forum_vote(p_kind text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); owner uuid; was boolean; s integer;
begin
  if uid is null then raise exception 'sign_in' using errcode = '42501'; end if;
  if exists (select 1 from public.moderation_blocks b where b.user_id = uid) then raise exception 'blocked' using errcode = '42501'; end if;
  if p_kind = 'thread' then select author into owner from public.forum_threads where id = p_id and not deleted;
  elsif p_kind = 'comment' then select author into owner from public.forum_comments where id = p_id and not deleted;
  else raise exception 'bad kind' using errcode = '22023'; end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if owner = uid then raise exception 'own' using errcode = 'P0001'; end if;
  delete from public.forum_votes where user_id = uid and target = p_id;
  was := found;
  if not was then
    if (select count(*) from public.forum_votes where user_id = uid and created_at > now() - interval '1 hour') >= 120 then raise exception 'slow_down' using errcode = 'P0001'; end if;
    insert into public.forum_votes (user_id, target, kind) values (uid, p_id, p_kind);
  end if;
  if p_kind = 'thread' then update public.forum_threads set score = greatest(score + case when was then -1 else 1 end, 0) where id = p_id returning score into s;
  else update public.forum_comments set score = greatest(score + case when was then -1 else 1 end, 0) where id = p_id returning score into s; end if;
  return jsonb_build_object('score', s, 'voted', not was);
end $$;

-- remove your own thread or reply (the admin can remove any, desk posts included)
create or replace function public.forum_delete(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); adm boolean := public.is_admin(); tid uuid;
begin
  if uid is null then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_kind = 'thread' then
    update public.forum_threads set deleted = true where id = p_id and not deleted and (author = uid or adm);
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  elsif p_kind = 'comment' then
    update public.forum_comments set deleted = true where id = p_id and not deleted and (author = uid or adm) returning thread_id into tid;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    update public.forum_threads set replies = greatest(replies - 1, 0) where id = tid;
  else raise exception 'bad kind' using errcode = '22023'; end if;
end $$;

-- ---------- the desks of the atlas (admin only): a thread, or a reply, signed by a desk
create or replace function public.forum_desk_post(p_desk text, p_kind text, p_title text, p_body text default '', p_place text default null, p_room text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_place is not null and p_room is not null then p_room := null; end if;
  insert into public.forum_threads (desk, kind, place_id, room, title, body)
  values (p_desk, p_kind, nullif(btrim(p_place), ''), p_room, btrim(p_title), btrim(coalesce(p_body, ''))) returning id into new_id;
  return new_id;
end $$;
create or replace function public.forum_desk_reply(p_desk text, p_thread uuid, p_body text, p_parent uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare par public.forum_comments; new_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_parent is not null then
    select * into par from public.forum_comments where id = p_parent and thread_id = p_thread;
    if not found then raise exception 'no such reply' using errcode = 'P0002'; end if;
    p_parent := coalesce(par.parent_id, par.id);
  end if;
  insert into public.forum_comments (thread_id, parent_id, desk, body) values (p_thread, p_parent, p_desk, btrim(p_body)) returning id into new_id;
  update public.forum_threads set replies = replies + 1, last_activity = now() where id = p_thread;
  return new_id;
end $$;

-- ---------- reporting: the Passport function, now also for threads and replies
-- For a thread or a reply p_item is its id and the author is read from the content itself (p_handle is not needed).
-- Desk posts have no member behind them and are not reported here: write to hello@openwineatlas.com.
create or replace function public.report_content(p_kind text, p_handle text, p_item text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid; item text;
begin
  if p_kind not in ('tasting', 'profile', 'thread', 'comment') then raise exception 'bad kind' using errcode = '22023'; end if;
  if p_kind in ('thread', 'comment') then
    if p_item !~ '^[0-9a-fA-F-]{36}$' then return; end if;
    if p_kind = 'thread' then select author into uid from public.forum_threads where id = p_item::uuid and not deleted;
    else select author into uid from public.forum_comments where id = p_item::uuid and not deleted; end if;
    item := p_kind || ':' || lower(p_item);
  else
    select id into uid from public.profiles where lower(handle) = lower(p_handle) and is_public;
    item := case when p_kind = 'tasting' then left(p_item, 120) end;
  end if;
  if uid is null then return; end if;
  if (select count(*) from public.reports r where r.target_user = uid and r.target_item is not distinct from item and r.status = 'open') >= 20 then return; end if;
  if (select count(*) from public.reports r where r.created_at > now() - interval '1 hour') >= 200 then return; end if;
  insert into public.reports (kind, target_user, target_item, reason, reporter)
  values (p_kind, uid, item, left(nullif(trim(p_reason), ''), 500), auth.uid());
end $$;

-- the admin list, with the reported thread or reply
create or replace function public.admin_reports()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'kind', g.kind, 'handle', p.handle, 'name', p.display_name, 'item', g.target_item,
      'count', g.n, 'last', g.last, 'reasons', g.reasons,
      'content', case
          when g.kind = 'tasting' then (select public.public_tasting_json(i, p) from public.atlas_items i
                   where i.user_id = g.target_user and i.kind = 'tasting' and i.item_id = g.target_item)
          when g.kind = 'thread' then (select jsonb_build_object('id', t.id, 'title', t.title, 'body', t.body, 'place_id', t.place_id, 'room', t.room)
                   from public.forum_threads t where 'thread:' || t.id = g.target_item)
          when g.kind = 'comment' then (select jsonb_build_object('id', c.id, 'thread', c.thread_id, 'body', c.body,
                          'title', (select t.title from public.forum_threads t where t.id = c.thread_id))
                   from public.forum_comments c where 'comment:' || c.id = g.target_item)
          else jsonb_build_object('bio', p.bio, 'location', p.location) end,
      'hidden', exists (select 1 from public.moderation_hidden h where h.user_id = g.target_user and h.item_id = g.target_item),
      'blocked', exists (select 1 from public.moderation_blocks b where b.user_id = g.target_user)) order by g.last desc)
    from (select r.kind, r.target_user, r.target_item, count(*) as n, max(r.created_at) as last,
                 coalesce(jsonb_agg(r.reason) filter (where r.reason is not null), '[]'::jsonb) as reasons
            from public.reports r where r.status = 'open' group by r.kind, r.target_user, r.target_item) g
    join public.profiles p on p.id = g.target_user), '[]'::jsonb);
end $$;

-- a short summary for the admin page
create or replace function public.admin_forum()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'threads', (select count(*) from public.forum_threads where not deleted),
    'threads_members', (select count(*) from public.forum_threads where not deleted and author is not null),
    'threads_7d', (select count(*) from public.forum_threads where not deleted and created_at > now() - interval '7 days'),
    'replies', (select count(*) from public.forum_comments where not deleted),
    'replies_members', (select count(*) from public.forum_comments where not deleted and author is not null),
    'replies_7d', (select count(*) from public.forum_comments where not deleted and created_at > now() - interval '7 days'),
    'writers_30d', (select count(distinct a) from (
        select author as a from public.forum_threads where author is not null and created_at > now() - interval '30 days'
        union all select author from public.forum_comments where author is not null and created_at > now() - interval '30 days') w),
    'votes', (select count(*) from public.forum_votes));
end $$;

revoke all on function public.forum_author_gone(), public.forum_author_json(uuid, text), public.forum_visible(uuid, text),
  public.forum_thread_json(public.forum_threads, boolean), public.forum_feed(text, text, text, text, integer, integer),
  public.forum_thread(uuid), public.forum_active_places(integer), public.forum_recent_tastings(integer),
  public.forum_writer(text, text), public.forum_post(text, text, text, text, text), public.forum_reply(uuid, text, uuid),
  public.forum_vote(text, uuid), public.forum_delete(text, uuid),
  public.forum_desk_post(text, text, text, text, text, text), public.forum_desk_reply(text, uuid, text, uuid),
  public.admin_forum() from public, anon, authenticated;
grant execute on function public.forum_feed(text, text, text, text, integer, integer), public.forum_thread(uuid),
  public.forum_active_places(integer), public.forum_recent_tastings(integer) to anon, authenticated;
grant execute on function public.forum_post(text, text, text, text, text), public.forum_reply(uuid, text, uuid),
  public.forum_vote(text, uuid), public.forum_delete(text, uuid),
  public.forum_desk_post(text, text, text, text, text, text), public.forum_desk_reply(text, uuid, text, uuid),
  public.admin_forum() to authenticated;
