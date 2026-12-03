-- Reports on study questions (web/study.js, "Report an error in this question").
-- A signed-in member says what is wrong with a question; the atlas team reads the reports on the admin page and
-- marks each one fixed or dismissed. The table is closed to the browser: members write through report_question(),
-- the admin page reads admin_question_reports() and closes a report with admin_question_report_set().
-- A report keeps the card key, the text of the question as the member saw it, what they wrote and who sent it.

create table if not exists public.question_reports (
  id         uuid primary key default gen_random_uuid(),
  card_key   text not null check (char_length(card_key) between 1 and 200),
  question   text check (char_length(question) <= 500),
  reason     text check (char_length(reason) <= 500),
  reporter   uuid references auth.users (id) on delete set null,
  status     text not null default 'open' check (status in ('open', 'fixed', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists question_reports_open on public.question_reports (created_at) where status = 'open';
alter table public.question_reports enable row level security;
revoke all on public.question_reports from anon, authenticated;

-- a member reports a question: signed in only, at most 30 a day each
create or replace function public.report_question(p_key text, p_question text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if nullif(trim(p_key), '') is null then raise exception 'no question' using errcode = '22023'; end if;
  if (select count(*) from public.question_reports r where r.reporter = auth.uid() and r.created_at > now() - interval '1 day') >= 30 then return; end if;
  insert into public.question_reports (card_key, question, reason, reporter)
  values (left(trim(p_key), 200), left(nullif(trim(p_question), ''), 500), left(nullif(trim(p_reason), ''), 500), auth.uid());
end $$;

-- admin: the open reports, newest first, one entry per question with every reason given
create or replace function public.admin_question_reports()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('key', g.card_key, 'question', g.question, 'count', g.n, 'last', g.last, 'reasons', g.reasons) order by g.last desc)
    from (select r.card_key, max(r.question) as question, count(*) as n, max(r.created_at) as last,
                 coalesce(jsonb_agg(r.reason order by r.created_at) filter (where r.reason is not null), '[]'::jsonb) as reasons
            from public.question_reports r where r.status = 'open' group by r.card_key) g), '[]'::jsonb);
end $$;

-- admin: close every open report on one question, as fixed or dismissed
create or replace function public.admin_question_report_set(p_key text, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('fixed', 'dismissed') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.question_reports set status = p_status where card_key = p_key and status = 'open';
end $$;

revoke all on function public.report_question(text, text, text), public.admin_question_reports(), public.admin_question_report_set(text, text) from public, anon, authenticated;
grant execute on function public.report_question(text, text, text), public.admin_question_reports(), public.admin_question_report_set(text, text) to authenticated;
