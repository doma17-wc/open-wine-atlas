-- What the App Store and Google Play ask of an app with member content, and the base for the store apps.
--
-- 1. Members block members. A blocked member's threads, replies and shared tastings disappear from the forum for the
--    member who blocked them, at once and everywhere the forum reads through forum_visible(). The blocked member is
--    not told. Blocks are private: nobody else sees them, the admin page only sees the totals.
-- 2. A word filter on everything written in the forum. moderation_words holds case-insensitive regular expressions,
--    matched on whole words; the admin page can add more. A post that matches is refused with 'words'.
-- 3. Store subscriptions. In the iOS and Android apps Premium is bought through Apple or Google (RevenueCat joins
--    them with Stripe on the web). store_subscriptions holds one row per subscription from any store; the function
--    `revenuecat` writes it, my_entitlement() tells the page whether the member has Premium and from where.
-- 4. Push tokens of the apps (daily challenge, replies), one row per device.
--
-- Every table is closed to the browser: reading and writing go through the functions below.

-- ---------- 1. blocks between members
create table if not exists public.member_blocks (
  blocker    uuid not null references auth.users (id) on delete cascade,
  blocked    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint member_blocks_not_self check (blocker <> blocked)
);
create index if not exists member_blocks_blocked on public.member_blocks (blocked);
alter table public.member_blocks enable row level security;
revoke all on public.member_blocks from anon, authenticated;

-- may the reader see something this member wrote? Now also false when the reader blocked the author.
create or replace function public.forum_visible(p_author uuid, p_item text)
returns boolean language sql stable set search_path = '' as $$
  select p_author is null
      or (not exists (select 1 from public.moderation_blocks b where b.user_id = p_author)
          and not exists (select 1 from public.moderation_hidden h where h.user_id = p_author and h.item_id = p_item)
          and not exists (select 1 from public.member_blocks mb where mb.blocker = auth.uid() and mb.blocked = p_author));
$$;

create or replace function public.block_member(p_handle text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); target uuid;
begin
  if uid is null then raise exception 'sign_in' using errcode = '42501'; end if;
  select id into target from public.profiles where lower(handle) = lower(btrim(coalesce(p_handle, '')));
  if target is null or target = uid then return; end if;
  if (select count(*) from public.member_blocks where blocker = uid) >= 500 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into public.member_blocks (blocker, blocked) values (uid, target) on conflict do nothing;
end $$;

create or replace function public.unblock_member(p_handle text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in' using errcode = '42501'; end if;
  delete from public.member_blocks mb using public.profiles p
   where mb.blocker = auth.uid() and mb.blocked = p.id and lower(p.handle) = lower(btrim(coalesce(p_handle, '')));
end $$;

-- the members I blocked, newest first (handle and name only)
create or replace function public.my_blocked_members()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('handle', p.handle, 'name', p.display_name, 'at', mb.created_at))
                            order by mb.created_at desc), '[]'::jsonb)
    from public.member_blocks mb join public.profiles p on p.id = mb.blocked
   where mb.blocker = auth.uid() and p.handle is not null;
$$;

-- shared tastings in the feed also leave out blocked members
create or replace function public.forum_recent_tastings(p_limit integer default 10)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.u desc), '[]'::jsonb) from (
    select public.public_tasting_json(i, p) as j, i.updated_at as u
      from public.atlas_items i join public.profiles p on p.id = i.user_id
     where i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') = 'true' and p.is_public
       and not exists (select 1 from public.moderation_blocks b where b.user_id = i.user_id)
       and not exists (select 1 from public.moderation_hidden h where h.user_id = i.user_id and h.item_id = i.item_id)
       and not exists (select 1 from public.member_blocks mb where mb.blocker = auth.uid() and mb.blocked = i.user_id)
     order by i.updated_at desc
     limit least(greatest(coalesce(p_limit, 10), 1), 30)) x;
$$;

-- ---------- 2. word filter
create table if not exists public.moderation_words (
  pattern    text primary key check (char_length(pattern) between 3 and 80),
  added_at   timestamptz not null default now()
);
alter table public.moderation_words enable row level security;
revoke all on public.moderation_words from anon, authenticated;

-- A first list of strong insults in the atlas languages. Patterns match whole words only, so wine words that contain
-- them are safe. Left out on purpose because they are wine words, names or ordinary words elsewhere: "con", "cul"
-- (cul de bouteille), "troia" (Uva di Troia), "negri" (Nino Negri), "bastard" (the old wine and Bastardo),
-- "retard" (French for delay), "chink". The admin page adds more (admin_words()).
insert into public.moderation_words (pattern) values
  ('fuck\w*'), ('motherfuck\w*'), ('cunts?'), ('dickhead\w*'), ('assholes?'), ('wankers?'),
  ('nigg(er|a)s?'), ('faggots?'), ('kikes?'),
  ('cazz[oi]'), ('stronz[oaie]'), ('vaffancul\w*'), ('puttan[ae]'), ('coglion[ei]'), ('froci(o)?'),
  ('connards?'), ('connasses?'), ('salopes?'), ('encul\w*'), ('pédés?'), ('putes?'),
  ('arschl[oö]ch(er)?'), ('fotzen?'), ('wichser'), ('hurensohn\w*'), ('schwuchtel\w*'),
  ('gilipollas'), ('cabr[oó]n(es)?'), ('hijos? de puta'), ('maric[oó]n(es)?'), ('pendejos?')
on conflict do nothing;

create or replace function public.forum_words_ok(p_text text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.moderation_words w where coalesce(p_text, '') ~* ('(^|[^[:alnum:]])' || w.pattern || '($|[^[:alnum:]])'));
$$;

-- the writer check of the forum, with the word filter added (everything else as in 20261128000000_forum.sql)
create or replace function public.forum_writer(p_text text, p_table text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); p public.profiles; young boolean; n integer; last timestamptz; cap integer;
begin
  if uid is null then raise exception 'sign_in' using errcode = '42501'; end if;
  select * into p from public.profiles where id = uid;
  if p.handle is null then raise exception 'handle_needed' using errcode = 'P0001'; end if;
  if exists (select 1 from public.moderation_blocks b where b.user_id = uid) then raise exception 'blocked' using errcode = '42501'; end if;
  if not public.forum_words_ok(p_text) then raise exception 'words' using errcode = 'P0001'; end if;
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

-- admin: the word list and the block totals
create or replace function public.admin_words(p_add text default null, p_remove text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if nullif(btrim(p_add), '') is not null then
    perform '' ~* btrim(p_add); -- a bad expression fails here, before it is stored
    insert into public.moderation_words (pattern) values (lower(btrim(p_add))) on conflict do nothing;
  end if;
  if nullif(btrim(p_remove), '') is not null then delete from public.moderation_words where pattern = btrim(p_remove); end if;
  return jsonb_build_object(
    'words', (select coalesce(jsonb_agg(pattern order by pattern), '[]'::jsonb) from public.moderation_words),
    'blocks', (select count(*) from public.member_blocks),
    'blocked_by_3_or_more', (select count(*) from (select blocked from public.member_blocks group by blocked having count(*) >= 3) x));
end $$;

-- ---------- 3. store subscriptions (App Store, Google Play, Stripe), written by the function `revenuecat`
create table if not exists public.store_subscriptions (
  id             text primary key,               -- store + original transaction id
  user_id        uuid references auth.users (id) on delete set null,
  store          text not null check (store in ('app_store', 'play_store', 'stripe', 'promotional')),
  product_id     text not null,
  entitlement    text not null default 'premium',
  status         text not null check (status in ('active', 'grace', 'cancelled', 'expired', 'refunded', 'paused')),
  period         text check (period in ('monthly', 'annual')),
  offer          text,                           -- founding, intro, null
  price          numeric(10, 2),
  currency       text,
  expires_at     timestamptz,
  will_renew     boolean,
  updated_at     timestamptz not null default now(),
  last_event     jsonb
);
create index if not exists store_subscriptions_user on public.store_subscriptions (user_id, expires_at desc);
alter table public.store_subscriptions enable row level security;
revoke all on public.store_subscriptions from anon, authenticated;

-- does the signed-in member have Premium, and through which store (the app hides web prices when the store is Apple
-- or Google, and the web page sends App Store and Play subscribers to their store to manage them)
create or replace function public.my_entitlement()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_strip_nulls(jsonb_build_object('premium', true, 'store', s.store, 'period', s.period, 'offer', s.offer,
             'until', s.expires_at, 'renews', s.will_renew))
      from public.store_subscriptions s
     where s.user_id = auth.uid() and s.entitlement = 'premium'
       and s.status in ('active', 'grace', 'cancelled') and (s.expires_at is null or s.expires_at > now())
     order by s.expires_at desc nulls first limit 1), jsonb_build_object('premium', false));
$$;

-- ---------- 4. push tokens of the store apps
create table if not exists public.push_tokens (
  token      text primary key check (char_length(token) between 10 and 4096),
  user_id    uuid references auth.users (id) on delete cascade,
  platform   text not null check (platform in ('ios', 'android')),
  lang       text,
  topics     text[] not null default array['daily', 'replies'],
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

create or replace function public.register_push(p_token text, p_platform text, p_lang text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_platform not in ('ios', 'android') or char_length(coalesce(p_token, '')) < 10 then return; end if;
  insert into public.push_tokens (token, user_id, platform, lang) values (p_token, auth.uid(), p_platform, left(p_lang, 5))
  on conflict (token) do update set user_id = coalesce(auth.uid(), public.push_tokens.user_id), lang = excluded.lang, seen_at = now();
end $$;

create or replace function public.unregister_push(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token;
$$;

grant execute on function public.block_member(text), public.unblock_member(text), public.my_blocked_members(),
  public.my_entitlement() to authenticated;
grant execute on function public.register_push(text, text, text), public.unregister_push(text) to anon, authenticated;
revoke execute on function public.forum_words_ok(text) from anon, authenticated;
revoke execute on function public.admin_words(text, text) from anon;
