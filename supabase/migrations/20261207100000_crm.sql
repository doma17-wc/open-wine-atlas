-- CRM: the owner's register of contacts (schools, wine bodies, wineries, press, people) and what happened with each.
-- Page: web/admin/crm.html. Nothing here is public: both tables are closed to the browser and every function checks
-- public.is_admin(). The daily outreach job writes to the same tables with the service role.
--
-- "Did they sign up?" is answered from the accounts: an account with the contact's email, or with the same email
-- domain when that domain is the organisation's own (not gmail and the like).

create table if not exists public.crm_contacts (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null default 'school' check (kind in ('school', 'body', 'winery', 'press', 'trade', 'person', 'other')),
  name            text not null check (char_length(name) between 1 and 200),
  country         text check (char_length(country) <= 80),
  city            text check (char_length(city) <= 120),
  language        text check (char_length(language) <= 40),
  website         text check (char_length(website) <= 300),
  email           text check (email is null or (email = lower(email) and char_length(email) <= 254)),
  contact_person  text check (char_length(contact_person) <= 160),
  role            text check (char_length(role) <= 160),
  instagram       text check (char_length(instagram) <= 120),
  linkedin        text check (char_length(linkedin) <= 300),
  programmes      text check (char_length(programmes) <= 300),   -- what they teach or do, e.g. "WSET 1 to 3"
  status          text not null default 'prospect'
                  check (status in ('prospect', 'contacted', 'replied', 'talking', 'trial', 'customer', 'declined', 'no_contact')),
  source          text check (char_length(source) <= 200),       -- where the contact came from
  notes           text check (char_length(notes) <= 8000),
  next_action     text check (char_length(next_action) <= 300),
  next_action_at  date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists crm_contacts_email on public.crm_contacts (email) where email is not null;
create index if not exists crm_contacts_status on public.crm_contacts (status);
alter table public.crm_contacts enable row level security;
revoke all on public.crm_contacts from anon, authenticated;

create table if not exists public.crm_activities (
  id          uuid primary key default gen_random_uuid(),
  contact_id  uuid not null references public.crm_contacts (id) on delete cascade,
  at          timestamptz not null default now(),
  kind        text not null check (kind in ('email_out', 'email_in', 'call', 'meeting', 'message', 'note', 'signup', 'trial', 'status')),
  subject     text check (char_length(subject) <= 300),
  body        text check (char_length(body) <= 20000),
  by          text not null default 'stefano' check (char_length(by) <= 60),   -- stefano, claude, system
  created_at  timestamptz not null default now()
);
create index if not exists crm_activities_contact on public.crm_activities (contact_id, at desc);
alter table public.crm_activities enable row level security;
revoke all on public.crm_activities from anon, authenticated;

-- the organisation's own email domain, or null for a mailbox provider
create or replace function public.crm_domain(p_email text)
returns text language sql immutable set search_path = '' as $$
  select case when d is null or d in ('gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.fr', 'hotmail.it', 'hotmail.co.uk',
      'live.com', 'msn.com', 'yahoo.com', 'yahoo.fr', 'yahoo.it', 'yahoo.co.uk', 'yahoo.de', 'icloud.com', 'me.com', 'mac.com', 'aol.com',
      'gmx.ch', 'gmx.de', 'gmx.net', 'gmx.at', 'web.de', 'bluewin.ch', 'hispeed.ch', 'sunrise.ch', 'libero.it', 'virgilio.it', 'tiscali.it',
      'orange.fr', 'free.fr', 'wanadoo.fr', 'laposte.net', 'proton.me', 'protonmail.com', 'qq.com', '163.com', 'naver.com', 'mail.com')
    then null else d end
  from (select nullif(lower(split_part(coalesce(p_email, ''), '@', 2)), '') as d) x
$$;

-- accounts that belong to a contact: the same email, or the organisation's own domain
create or replace function public.crm_accounts(p_email text)
returns table (email text, created_at timestamptz, last_sign_in_at timestamptz, founding boolean)
language sql stable security definer set search_path = '' as $$
  select u.email::text, u.created_at, u.last_sign_in_at,
         exists (select 1 from public.founding_waitlist w where w.status = 'confirmed' and lower(w.email::text) = lower(u.email))
  from auth.users u
  where p_email is not null and (lower(u.email) = lower(p_email)
     or (public.crm_domain(p_email) is not null and lower(split_part(u.email, '@', 2)) = public.crm_domain(p_email)))
$$;
revoke all on function public.crm_accounts(text) from public, anon, authenticated;

-- admin: every contact with its last activity and its accounts
create or replace function public.admin_crm_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object(
      'activities', (select count(*) from public.crm_activities a where a.contact_id = c.id),
      'last_at', (select max(a.at) from public.crm_activities a where a.contact_id = c.id),
      'last_kind', (select a.kind from public.crm_activities a where a.contact_id = c.id order by a.at desc limit 1),
      'last_out', (select max(a.at) from public.crm_activities a where a.contact_id = c.id and a.kind = 'email_out'),
      'last_in', (select max(a.at) from public.crm_activities a where a.contact_id = c.id and a.kind = 'email_in'),
      'accounts', (select count(*) from public.crm_accounts(c.email))
    ) order by c.created_at desc) from public.crm_contacts c), '[]'::jsonb);
end $$;

-- admin: one contact with everything that happened and the accounts behind it
create or replace function public.admin_crm_get(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.crm_contacts;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into c from public.crm_contacts where id = p_id;
  if not found then raise exception 'no such contact' using errcode = 'P0002'; end if;
  return jsonb_build_object('contact', to_jsonb(c),
    'activities', coalesce((select jsonb_agg(to_jsonb(a) order by a.at desc) from public.crm_activities a where a.contact_id = p_id), '[]'::jsonb),
    'accounts', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.crm_accounts(c.email) x), '[]'::jsonb));
end $$;

-- admin: add a contact (no id) or change one. A change of status is written to the activities.
create or replace function public.admin_crm_save(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; old_status text; new_status text := coalesce(nullif(p ->> 'status', ''), 'prospect');
        t text; f text[] := array['country', 'city', 'language', 'website', 'contact_person', 'role', 'instagram', 'linkedin', 'programmes',
                                   'source', 'notes', 'next_action'];
        v jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if nullif(trim(p ->> 'name'), '') is null then raise exception 'a name is needed' using errcode = '22023'; end if;
  foreach t in array f loop v := v || jsonb_build_object(t, nullif(trim(p ->> t), '')); end loop;
  if v_id is null then
    insert into public.crm_contacts (kind, name, email, status, next_action_at, country, city, language, website, contact_person, role,
                                     instagram, linkedin, programmes, source, notes, next_action)
    values (coalesce(nullif(p ->> 'kind', ''), 'school'), trim(p ->> 'name'), nullif(lower(trim(p ->> 'email')), ''), new_status,
            nullif(p ->> 'next_action_at', '')::date, v ->> 'country', v ->> 'city', v ->> 'language', v ->> 'website', v ->> 'contact_person',
            v ->> 'role', v ->> 'instagram', v ->> 'linkedin', v ->> 'programmes', v ->> 'source', v ->> 'notes', v ->> 'next_action')
    returning id into v_id;
  else
    select status into old_status from public.crm_contacts where id = v_id;
    if not found then raise exception 'no such contact' using errcode = 'P0002'; end if;
    update public.crm_contacts set kind = coalesce(nullif(p ->> 'kind', ''), kind), name = trim(p ->> 'name'),
      email = nullif(lower(trim(p ->> 'email')), ''), status = new_status, next_action_at = nullif(p ->> 'next_action_at', '')::date,
      country = v ->> 'country', city = v ->> 'city', language = v ->> 'language', website = v ->> 'website',
      contact_person = v ->> 'contact_person', role = v ->> 'role', instagram = v ->> 'instagram', linkedin = v ->> 'linkedin',
      programmes = v ->> 'programmes', source = v ->> 'source', notes = v ->> 'notes', next_action = v ->> 'next_action', updated_at = now()
    where id = v_id;
    if old_status is distinct from new_status then
      insert into public.crm_activities (contact_id, kind, subject, by) values (v_id, 'status', old_status || ' → ' || new_status, 'stefano');
    end if;
  end if;
  return v_id;
end $$;

-- admin: write down something that happened with a contact
create or replace function public.admin_crm_activity_add(p_contact uuid, p_kind text, p_subject text default null, p_body text default null,
                                                         p_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.crm_activities (contact_id, kind, subject, body, at, by)
  values (p_contact, p_kind, left(nullif(trim(p_subject), ''), 300), left(nullif(trim(p_body), ''), 20000), coalesce(p_at, now()), 'stefano')
  returning id into v_id;
  update public.crm_contacts set updated_at = now() where id = p_contact;
  return v_id;
end $$;

create or replace function public.admin_crm_activity_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.crm_activities where id = p_id;
end $$;

-- admin: remove a contact and its activities
create or replace function public.admin_crm_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.crm_contacts where id = p_id;
end $$;

revoke all on function public.admin_crm_list(), public.admin_crm_get(uuid), public.admin_crm_save(jsonb),
  public.admin_crm_activity_add(uuid, text, text, text, timestamptz), public.admin_crm_activity_delete(uuid),
  public.admin_crm_delete(uuid) from public, anon;
grant execute on function public.admin_crm_list(), public.admin_crm_get(uuid), public.admin_crm_save(jsonb),
  public.admin_crm_activity_add(uuid, text, text, text, timestamptz), public.admin_crm_activity_delete(uuid),
  public.admin_crm_delete(uuid) to authenticated;
