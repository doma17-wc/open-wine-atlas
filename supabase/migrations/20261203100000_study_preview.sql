-- The study dashboard in private preview, and a feedback chat between its testers and the atlas team.
--
-- Access: an admin adds a tester by email on the admin page. The email can be added before the person has an
-- account: access starts as soon as an account with that address signs in. Removing the email ends access.
-- The atlas team (public.admins) always has access. The browser asks study_preview() after sign-in.
--
-- Feedback: a tester writes to the atlas team from the dashboard; the admin page lists the conversations and
-- answers them. Every message belongs to one tester's conversation. Both tables are closed to the browser:
-- everything goes through the functions below, which check who is asking.

create table if not exists public.study_testers (
  email     text primary key check (email = lower(email) and email like '_%@_%.__%' and char_length(email) <= 254),
  note      text check (char_length(note) <= 200),
  added_at  timestamptz not null default now(),
  added_by  uuid references auth.users (id) on delete set null
);
alter table public.study_testers enable row level security;
revoke all on public.study_testers from anon, authenticated;

create table if not exists public.study_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,  -- whose conversation
  from_team  boolean not null default false,                               -- written by the atlas team
  author     uuid references auth.users (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  context    text check (char_length(context) <= 120),                     -- where the tester wrote from, e.g. "study"
  created_at timestamptz not null default now(),
  read_at    timestamptz                                                   -- read by the other side
);
create index if not exists study_messages_thread on public.study_messages (user_id, created_at);
alter table public.study_messages enable row level security;
revoke all on public.study_messages from anon, authenticated;

-- the email of the signed-in account
create or replace function public.study_me_email()
returns text language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = auth.uid()
$$;

create or replace function public.study_has_access()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_admin()
    or exists (select 1 from public.study_testers t where t.email = public.study_me_email()))
$$;

-- the browser, after sign-in: may this account open the dashboard, and how many answers has it not read
create or replace function public.study_preview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.study_has_access() then return jsonb_build_object('access', false); end if;
  return jsonb_build_object('access', true, 'unread',
    (select count(*) from public.study_messages m where m.user_id = auth.uid() and m.from_team and m.read_at is null));
end $$;

-- a tester's own conversation, oldest first; opening it marks the team's answers read
create or replace function public.study_feedback_thread()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare out jsonb;
begin
  if not public.study_has_access() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'team', m.from_team, 'body', m.body, 'at', m.created_at) order by m.created_at), '[]'::jsonb)
    into out from public.study_messages m where m.user_id = auth.uid();
  update public.study_messages set read_at = now() where user_id = auth.uid() and from_team and read_at is null;
  return out;
end $$;

-- a tester writes to the team: at most 60 messages a day
create or replace function public.study_feedback_send(p_body text, p_context text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.study_messages;
begin
  if not public.study_has_access() then raise exception 'not allowed' using errcode = '42501'; end if;
  if nullif(trim(p_body), '') is null then raise exception 'empty' using errcode = '22023'; end if;
  if (select count(*) from public.study_messages m where m.user_id = auth.uid() and not m.from_team and m.created_at > now() - interval '1 day') >= 60 then
    raise exception 'too many messages today' using errcode = '54000';
  end if;
  insert into public.study_messages (user_id, from_team, author, body, context)
  values (auth.uid(), false, auth.uid(), left(trim(p_body), 4000), left(nullif(trim(p_context), ''), 120)) returning * into r;
  return jsonb_build_object('id', r.id, 'team', false, 'body', r.body, 'at', r.created_at);
end $$;

-- admin: the testers, with their account when there is one
create or replace function public.admin_study_testers()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', t.email, 'note', t.note, 'added_at', t.added_at,
      'user_id', u.id, 'name', p.display_name, 'last_seen', a.last_seen_at) order by t.added_at desc)
    from public.study_testers t
    left join auth.users u on lower(u.email) = t.email
    left join public.profiles p on p.id = u.id
    left join public.account_activity a on a.user_id = u.id), '[]'::jsonb);
end $$;

create or replace function public.admin_study_tester_add(p_email text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.study_testers (email, note, added_by) values (lower(trim(p_email)), left(nullif(trim(p_note), ''), 200), auth.uid())
  on conflict (email) do update set note = coalesce(excluded.note, public.study_testers.note);
end $$;

create or replace function public.admin_study_tester_remove(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.study_testers where email = lower(trim(p_email));
end $$;

-- admin: one line per conversation, newest first, with what the tester wrote and the team has not read
create or replace function public.admin_study_threads()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', g.user_id, 'email', u.email, 'name', p.display_name,
      'last', g.last, 'last_body', g.last_body, 'last_team', g.last_team, 'unread', g.unread, 'count', g.n) order by g.last desc)
    from (select m.user_id, max(m.created_at) as last, count(*) as n,
                 count(*) filter (where not m.from_team and m.read_at is null) as unread,
                 (array_agg(m.body order by m.created_at desc))[1] as last_body,
                 (array_agg(m.from_team order by m.created_at desc))[1] as last_team
            from public.study_messages m group by m.user_id) g
    left join auth.users u on u.id = g.user_id
    left join public.profiles p on p.id = g.user_id), '[]'::jsonb);
end $$;

-- admin: one conversation, oldest first; opening it marks the tester's messages read
create or replace function public.admin_study_thread(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare out jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'team', m.from_team, 'body', m.body, 'context', m.context,
      'at', m.created_at, 'read', m.read_at is not null) order by m.created_at), '[]'::jsonb)
    into out from public.study_messages m where m.user_id = p_user;
  update public.study_messages set read_at = now() where user_id = p_user and not from_team and read_at is null;
  return out;
end $$;

-- admin: answer a tester (also to start a conversation with a tester who has an account)
create or replace function public.admin_study_reply(p_user uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if nullif(trim(p_body), '') is null then raise exception 'empty' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then raise exception 'no such account' using errcode = '22023'; end if;
  insert into public.study_messages (user_id, from_team, author, body) values (p_user, true, auth.uid(), left(trim(p_body), 4000));
end $$;

revoke all on function public.study_me_email(), public.study_has_access() from public, anon, authenticated;
revoke all on function public.study_preview(), public.study_feedback_thread(), public.study_feedback_send(text, text),
  public.admin_study_testers(), public.admin_study_tester_add(text, text), public.admin_study_tester_remove(text),
  public.admin_study_threads(), public.admin_study_thread(uuid), public.admin_study_reply(uuid, text) from public, anon, authenticated;
grant execute on function public.study_preview(), public.study_feedback_thread(), public.study_feedback_send(text, text),
  public.admin_study_testers(), public.admin_study_tester_add(text, text), public.admin_study_tester_remove(text),
  public.admin_study_threads(), public.admin_study_thread(uuid), public.admin_study_reply(uuid, text) to authenticated;
