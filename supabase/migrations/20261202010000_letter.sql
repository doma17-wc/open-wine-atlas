-- The Atlas Letter: issues, sending runs and the record of what went to whom.
-- Only the `letter` Edge Function (service role) and the database owner touch these tables. No public access.
create table if not exists public.letter_issues (
  id         text primary key,                       -- e.g. "001-founding"
  audience   text not null check (audience in ('founding', 'optin')),
  subject    text not null,
  preheader  text,
  html       text,                                   -- empty: read from /letters/<id> on the site. {{unsub}} is replaced per recipient
  body_text  text,                                   -- empty: read from /letters/<id>.txt
  created_at timestamptz not null default now()
);

-- a run is the permission to send: a row is added by hand (SQL), then the function is called with its id.
create table if not exists public.letter_runs (
  id          uuid primary key default gen_random_uuid(),
  issue       text not null references public.letter_issues (id),
  mode        text not null check (mode in ('test', 'send')),
  test_to     text,                                  -- test mode: the one address that receives it
  status      text not null default 'queued' check (status in ('queued', 'running', 'partial', 'done', 'failed')),
  sent        integer not null default 0,
  remaining   integer,
  last_error  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (mode <> 'test' or test_to is not null)
);

create table if not exists public.letter_sends (
  issue     text not null references public.letter_issues (id),
  email     text not null,
  resend_id text,
  sent_at   timestamptz not null default now(),
  primary key (issue, email)
);

alter table public.letter_issues enable row level security;
alter table public.letter_runs   enable row level security;
alter table public.letter_sends  enable row level security;
revoke all on public.letter_issues, public.letter_runs, public.letter_sends from anon, authenticated;

-- who still has to receive an issue. "founding": confirmed Founding list. "optin": accounts that ticked the
-- Atlas Letter box and are not on the Founding list. Anyone already sent this issue is left out.
create or replace function public.letter_recipients(p_issue text)
returns table (kind text, rid text, email text)
language sql stable security definer set search_path = '' as $$
  select 'l', w.id::text, w.email::text
  from public.founding_waitlist w
  where w.status = 'confirmed'
    and (select i.audience from public.letter_issues i where i.id = p_issue) = 'founding'
    and not exists (select 1 from public.letter_sends s where s.issue = p_issue and s.email = w.email::text)
  union all
  select 'p', u.id::text, u.email::text
  from public.profiles p join auth.users u on u.id = p.id
  where p.newsletter
    and (select i.audience from public.letter_issues i where i.id = p_issue) = 'optin'
    and not exists (select 1 from public.founding_waitlist w where w.email = u.email and w.status = 'confirmed')
    and not exists (select 1 from public.letter_sends s where s.issue = p_issue and s.email = u.email::text)
  order by 3
$$;
revoke all on function public.letter_recipients(text) from public, anon, authenticated;
grant execute on function public.letter_recipients(text) to service_role;
