-- Premium: when it opens, who has it, and the requests schools send from the Classroom page.
--
-- Closed (the start): nobody sees Premium, its prices or the page of the Classroom, except the atlas team.
-- premium_state.mode is set on the admin page:
--   hidden  closed, whatever the date
--   auto    opens by itself at opens_at
--   open    open now
-- Once open there are two phases. Until launch_until every signed-in member has Premium and the launch price holds;
-- after it Premium needs a subscription, a paid class, or the invitation of the atlas team.
-- The dates and the prices live in the table only, never in this file or in the pages: the repository is public and
-- the prices are not announced before the opening.

create table if not exists public.premium_state (
  one            boolean primary key default true check (one),
  mode           text not null default 'hidden' check (mode in ('hidden', 'auto', 'open')),
  opens_at       timestamptz,
  launch_until   timestamptz,   -- the first moment after the launch offer
  founding_until timestamptz,   -- the same for members who reserved a Founding spot
  offer          jsonb not null default '{}'::jsonb,   -- { currency, launch, renew, year, month }
  apps           jsonb not null default '{}'::jsonb,   -- { ios, android }: the pages of the app in the two stores
  pay_ready      boolean not null default false,       -- the purchase in the apps is connected and tested
  changed_at     timestamptz not null default now()
);
insert into public.premium_state (one) values (true) on conflict do nothing;
alter table public.premium_state enable row level security;
revoke all on public.premium_state from anon, authenticated;

-- Premium is bought in the apps only, through Apple and Google. The people who check the apps there must see the purchase
-- before the opening, and again later although everyone has Premium in the launch weeks: for these accounts Premium is
-- open at the normal price, and they have it only after buying it.
create table if not exists public.premium_preview (
  email    text primary key check (email = lower(email)),
  note     text,
  added_at timestamptz not null default now()
);
alter table public.premium_preview enable row level security;
revoke all on public.premium_preview from anon, authenticated;

-- a school that pays for its classes: until when its students have Premium, and for how many
alter table public.classroom_teachers add column if not exists premium_until date;
alter table public.classroom_teachers add column if not exists seats integer check (seats between 1 and 5000);

create or replace function public.premium_phase()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when s.mode = 'hidden' or (s.mode = 'auto' and (s.opens_at is null or now() < s.opens_at)) then 'closed'
    when s.launch_until is not null and now() < s.launch_until then 'launch'
    else 'regular' end
  from public.premium_state s
$$;

-- Premium through a class: the teacher's school has paid, and the student is among the first `seats` who joined one of
-- the teacher's classes. Returns the last day, or null. The teacher has it too.
create or replace function public.premium_by_class(p_user uuid)
returns date language sql stable security definer set search_path = '' as $$
  select max(x.until) from (
    select t.premium_until as until
      from public.classroom_teachers t join auth.users u on lower(u.email) = t.email
     where u.id = p_user and t.premium_until >= current_date
    union all
    select r.premium_until
      from (select m.user_id, t.premium_until, t.seats,
                   row_number() over (partition by c.teacher order by min(m.joined_at), m.user_id) as place
              from public.class_members m
              join public.classes c on c.id = m.class_id
              join auth.users u on u.id = c.teacher
              join public.classroom_teachers t on t.email = lower(u.email)
             where t.premium_until >= current_date
               and c.teacher in (select c2.teacher from public.class_members m2 join public.classes c2 on c2.id = m2.class_id where m2.user_id = p_user)
             group by c.teacher, m.user_id, t.premium_until, t.seats) r
     where r.user_id = p_user and (r.seats is null or r.place <= r.seats)) x
$$;

-- what the page needs to know about the visitor. Prices are in the answer only when Premium is open, or for the team.
create or replace function public.premium_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s public.premium_state; ph text := public.premium_phase(); uid uuid := auth.uid(); team boolean := false;
  tester boolean := false; pre boolean := false; ent jsonb; cls date; found_ boolean := false; why text; until_ timestamptz;
begin
  select * into s from public.premium_state;
  if uid is not null then
    team := coalesce(public.is_admin(), false);
    tester := public.study_has_access();
    pre := exists (select 1 from public.premium_preview v join auth.users u on lower(u.email) = v.email where u.id = uid);
    if pre then ph := 'regular'; end if;
  end if;
  if ph = 'closed' and not team then return jsonb_build_object('open', false, 'study', tester); end if;
  if uid is not null then
    ent := public.my_entitlement();
    cls := public.premium_by_class(uid);
    found_ := exists (select 1 from public.founding_waitlist w join auth.users u on lower(u.email) = lower(w.email::text)
                       where u.id = uid and w.status = 'confirmed');
    if (ent ->> 'premium')::boolean then why := 'paid'; until_ := (ent ->> 'until')::timestamptz;
    elsif cls is not null then why := 'class'; until_ := (cls + 1)::timestamp at time zone 'Europe/Zurich';
    elsif tester then why := 'team';
    elsif ph = 'launch' then why := 'launch'; until_ := s.launch_until;
    end if;
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'open', true, 'hidden', case when ph = 'closed' then true end, 'team', case when team then true end,
    'phase', case when ph = 'closed' then 'launch' else ph end,
    'premium', why is not null, 'study', why is not null, 'why', why, 'until', until_, 'signed_in', uid is not null,
    'store', ent ->> 'store', 'renews', (ent ->> 'renews')::boolean,
    'founding', case when found_ and (s.founding_until is null or now() < s.founding_until) then true end,
    'opens_at', s.opens_at, 'launch_until', s.launch_until, 'founding_until', case when found_ or team then s.founding_until end,
    'offer', s.offer, 'pay', s.pay_ready or pre, 'apps', s.apps,
    -- which set of products the app shows (RevenueCat offerings): the launch price, or the normal one
    'offering', case when not pre and (ph in ('closed', 'launch') or (found_ and (s.founding_until is null or now() < s.founding_until)))
                     then 'founding' else 'default' end));
end $$;

-- admin: the switch, and how many have Premium
create or replace function public.admin_premium()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select jsonb_build_object('mode', s.mode, 'phase', public.premium_phase(), 'opens_at', s.opens_at, 'launch_until', s.launch_until,
      'founding_until', s.founding_until, 'offer', s.offer, 'pay_ready', s.pay_ready, 'changed_at', s.changed_at,
      'paying', (select count(distinct x.user_id) from public.store_subscriptions x where x.entitlement = 'premium'
                  and x.status in ('active', 'grace', 'cancelled') and (x.expires_at is null or x.expires_at > now()) and x.id not like 'sandbox:%'))
    from public.premium_state s);
end $$;

-- it cannot open while nobody can pay: the buttons would lead nowhere
create or replace function public.admin_premium_set(p_mode text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_mode not in ('hidden', 'auto', 'open') then raise exception 'unknown mode' using errcode = '22023'; end if;
  if p_mode <> 'hidden' and not (select s.pay_ready from public.premium_state s) then raise exception 'payment not ready' using errcode = '55000'; end if;
  update public.premium_state set mode = p_mode, changed_at = now() where one;
end $$;

-- admin: a school has paid (or the date ends): Premium for the teacher and the first p_seats students
create or replace function public.admin_classroom_teacher_premium(p_email text, p_until date, p_seats integer default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.classroom_teachers set premium_until = p_until, seats = p_seats where email = lower(trim(p_email));
  if not found then raise exception 'no such teacher' using errcode = '22023'; end if;
end $$;

-- the list of teachers on the admin page, now with what their school has paid for
create or replace function public.admin_classroom()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'open', coalesce((select s.open from public.classroom_state s), false), 'changed_at', (select s.changed_at from public.classroom_state s),
    'classes', (select count(*) from public.classes), 'students', (select count(distinct m.user_id) from public.class_members m),
    'teachers', coalesce((select jsonb_agg(jsonb_build_object('email', t.email, 'note', t.note, 'added_at', t.added_at, 'user_id', u.id,
          'premium_until', t.premium_until, 'seats', t.seats,
          'name', p.display_name, 'last_seen', a.last_seen_at, 'classes', (select count(*) from public.classes c where c.teacher = u.id),
          'students', (select count(distinct m.user_id) from public.class_members m join public.classes c on c.id = m.class_id where c.teacher = u.id)) order by t.added_at desc)
        from public.classroom_teachers t
        left join auth.users u on lower(u.email) = t.email
        left join public.profiles p on p.id = u.id
        left join public.account_activity a on a.user_id = u.id), '[]'::jsonb));
end $$;

-- ---------- a school writes from the Classroom page. The function `school` calls this with the service role after its own
-- checks, and mails the message to the atlas. Here it lands in the CRM: one contact per email, one line per message.
create table if not exists public.school_request_log (   -- only to slow down abuse; rows go after two days
  ip text not null,                                     -- a short keyed hash, never the address
  at timestamptz not null default now()
);
alter table public.school_request_log enable row level security;
revoke all on public.school_request_log from anon, authenticated;

create or replace function public.school_request_add(p_name text, p_email text, p_school text, p_students text, p_message text, p_ip text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare em text := lower(trim(p_email)); cid uuid; txt text;
begin
  if em !~ '^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$' or char_length(em) > 254 then raise exception 'invalid email' using errcode = '22023'; end if;
  delete from public.school_request_log where at < now() - interval '2 days';
  if (select count(*) from public.school_request_log l where l.ip = p_ip and l.at > now() - interval '1 hour') >= 4
     or (select count(*) from public.school_request_log l where l.at > now() - interval '1 day') >= 200 then
    raise exception 'too many' using errcode = '54000'; end if;
  insert into public.school_request_log (ip) values (p_ip);
  txt := concat_ws(E'\n', 'Name: ' || left(trim(p_name), 160), 'School: ' || nullif(left(trim(coalesce(p_school, '')), 200), ''),
                   'Students: ' || nullif(left(trim(coalesce(p_students, '')), 60), ''), nullif(left(trim(coalesce(p_message, '')), 4000), ''));
  select c.id into cid from public.crm_contacts c where c.email = em;
  if cid is null then
    insert into public.crm_contacts (kind, name, email, contact_person, status, source, next_action, next_action_at)
    values ('school', coalesce(nullif(left(trim(coalesce(p_school, '')), 200), ''), left(trim(p_name), 160)), em, left(trim(p_name), 160),
            'replied', 'Classroom page', 'Send an offer for the Classroom', current_date) returning id into cid;
  else
    update public.crm_contacts set status = case when status in ('prospect', 'contacted', 'no_contact', 'declined') then 'replied' else status end,
      next_action = 'Send an offer for the Classroom', next_action_at = current_date, updated_at = now() where id = cid;
  end if;
  insert into public.crm_activities (contact_id, kind, subject, body, by) values (cid, 'message', 'Classroom request', txt, 'form');
  return cid;
end $$;

revoke all on function public.premium_phase(), public.premium_by_class(uuid),
  public.school_request_add(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.school_request_add(text, text, text, text, text, text) to service_role;
revoke all on function public.premium_status(), public.admin_premium(), public.admin_premium_set(text),
  public.admin_classroom_teacher_premium(text, date, integer), public.admin_classroom() from public, anon, authenticated;
grant execute on function public.premium_status() to anon, authenticated;
grant execute on function public.admin_premium(), public.admin_premium_set(text),
  public.admin_classroom_teacher_premium(text, date, integer), public.admin_classroom() to authenticated;
