-- CRM, members: every atlas account in the CRM, read live from the accounts and from what each one did.
-- Page: web/admin/crm.html, the Members view. Nothing is copied: joining, the Founding spot, visits, study, own
-- content, forum posts and replies, votes, feedback, newsletters and emails are counted from their own tables at
-- the moment the page is opened, so the register cannot go stale.
--
-- What the owner writes down by hand about a member (an email, a call, a note) lives in crm_activities like for any
-- other contact. For that a member gets a crm_contacts row of kind 'member', made the first time something is
-- written down. The Contacts view leaves these rows out; the Members view shows them inside the member.
--
-- Payments: there is no payment table yet. plan is 'founding' (spot reserved), 'free' or 'unconfirmed'; paying,
-- paid_total and paid_currency are returned empty and are to be filled from the payment tables when they exist.
--
-- Privacy: private content (saved places, private tasting notes, notes, study cards) shows as counts only.
-- Public posts and public tastings show their title, as they do on the site.

alter table public.crm_contacts drop constraint if exists crm_contacts_kind_check;
alter table public.crm_contacts add constraint crm_contacts_kind_check
  check (kind in ('school', 'body', 'winery', 'press', 'trade', 'person', 'other', 'member'));

-- one json row per account (all of them, or one)
create or replace function public.crm_members(p_user uuid default null)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  with items as (
    select i.user_id,
      count(*) filter (where i.kind = 'saved') as saved,
      count(*) filter (where i.kind = 'tasting') as tastings,
      count(*) filter (where i.kind = 'tasting' and (i.data ->> 'public') = 'true') as public_tastings,
      count(*) filter (where i.kind = 'note') as notes,
      count(*) filter (where i.kind = 'study' and i.item_id like 'c:%') as study_cards,
      max(i.updated_at) filter (where i.kind in ('saved', 'tasting', 'note') or (i.kind = 'study' and i.item_id like 'c:%')) as last_item
    from public.atlas_items i where not i.deleted and (p_user is null or i.user_id = p_user) group by 1),
  th as (select t.author as user_id, count(*) as n, max(t.created_at) as last
         from public.forum_threads t where t.author is not null and not t.deleted group by 1),
  cm as (select c.author as user_id, count(*) as n, max(c.created_at) as last
         from public.forum_comments c where c.author is not null and not c.deleted group by 1),
  vt as (select v.user_id, count(*) as n, max(v.created_at) as last from public.forum_votes v group by 1),
  fb as (select m.user_id, count(*) filter (where not m.from_team) as n, max(m.created_at) filter (where not m.from_team) as last
         from public.study_messages m group by 1),
  ls as (select lower(s.email) as email, count(*) as n, max(s.sent_at) as last from public.letter_sends s group by 1),
  wl as (select lower(w.email::text) as email, w.created_at as reserved_at, row_number() over (order by w.position) as spot
         from public.founding_waitlist w where w.status = 'confirmed'),
  ct as (select c.id, c.email, count(a.id) as acts,
           count(a.id) filter (where a.kind = 'email_in') as emails_in, count(a.id) filter (where a.kind = 'email_out') as emails_out,
           max(a.at) filter (where a.kind = 'email_in') as last_in, max(a.at) filter (where a.kind = 'email_out') as last_out,
           max(a.at) filter (where a.kind <> 'email_out') as last_act
         from public.crm_contacts c left join public.crm_activities a on a.contact_id = c.id
         where c.email is not null group by c.id)
  select jsonb_build_object(
    'id', u.id, 'email', u.email::text, 'name', p.display_name, 'handle', p.handle, 'is_public', coalesce(p.is_public, false),
    'level', p.level, 'studying', p.studying, 'location', p.location, 'purposes', coalesce(p.purposes, '{}'), 'work_role', p.work_role,
    'newsletter', coalesce(p.newsletter, false),
    'joined', u.created_at, 'confirmed', u.email_confirmed_at is not null,
    'signup_source', coalesce(u.raw_user_meta_data ->> 'signup_source', 'direct'),
    'last_seen', greatest(u.last_sign_in_at, aa.last_seen_at), 'opens', coalesce(aa.opens, 0), 'days_active', coalesce(aa.days_active, 0),
    'founding_spot', wl.spot, 'founding_at', wl.reserved_at,
    'tester', exists (select 1 from public.study_testers st where lower(st.email) = lower(u.email)),
    'saved', coalesce(items.saved, 0), 'tastings', coalesce(items.tastings, 0), 'public_tastings', coalesce(items.public_tastings, 0),
    'notes', coalesce(items.notes, 0), 'study_cards', coalesce(items.study_cards, 0),
    'threads', coalesce(th.n, 0), 'comments', coalesce(cm.n, 0), 'votes', coalesce(vt.n, 0), 'feedback', coalesce(fb.n, 0),
    'letters', coalesce(ls.n, 0), 'last_letter', ls.last,
    'contact_id', ct.id, 'emails_in', coalesce(ct.emails_in, 0), 'emails_out', coalesce(ct.emails_out, 0),
    'last_in', ct.last_in, 'last_out', ct.last_out, 'crm_activities', coalesce(ct.acts, 0),
    -- what they did towards us or the community: posts, replies, votes, public tastings, feedback, emails to us
    'interactions', coalesce(th.n, 0) + coalesce(cm.n, 0) + coalesce(vt.n, 0) + coalesce(items.public_tastings, 0)
                    + coalesce(fb.n, 0) + coalesce(ct.emails_in, 0),
    'last_activity', greatest(u.created_at, u.last_sign_in_at, aa.last_seen_at, items.last_item, th.last, cm.last, vt.last, fb.last, ct.last_act),
    'plan', case when u.email_confirmed_at is null then 'unconfirmed' when wl.spot is not null then 'founding' else 'free' end,
    'paying', false, 'paid_total', null, 'paid_currency', null)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.account_activity aa on aa.user_id = u.id
  left join items on items.user_id = u.id
  left join th on th.user_id = u.id
  left join cm on cm.user_id = u.id
  left join vt on vt.user_id = u.id
  left join fb on fb.user_id = u.id
  left join ls on ls.email = lower(u.email)
  left join wl on wl.email = lower(u.email)
  left join ct on ct.email = lower(u.email)
  where p_user is null or u.id = p_user
$$;
revoke all on function public.crm_members(uuid) from public, anon, authenticated;

-- admin: all members
create or replace function public.admin_crm_members()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(m order by m ->> 'last_activity' desc nulls last) from public.crm_members() m), '[]'::jsonb);
end $$;

-- admin: one member with everything that happened, newest first
create or replace function public.admin_crm_member(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m jsonb; v_email text; v_tz constant text := 'Europe/Zurich';
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select x into m from public.crm_members(p_user) x;
  if m is null then raise exception 'no such member' using errcode = 'P0002'; end if;
  v_email := lower(m ->> 'email');
  return jsonb_build_object('member', m || jsonb_build_object('bio', (select p.bio from public.profiles p where p.id = p_user)),
    'timeline', coalesce((select jsonb_agg(to_jsonb(e) order by e.at desc) from (
      select * from (
        select u.created_at as at, 'signup'::text as kind, 'Created an account'::text as title,
               ('Came in through: ' || coalesce(u.raw_user_meta_data ->> 'signup_source', 'direct'))::text as detail, null::uuid as activity_id, null::text as by
          from auth.users u where u.id = p_user
        union all select u.email_confirmed_at, 'confirm', 'Confirmed the email address', null, null, null
          from auth.users u where u.id = p_user and u.email_confirmed_at is not null
        union all select w.created_at, 'founding', 'Reserved Founding spot ' || (m ->> 'founding_spot'),
               case when w.source is not null then 'From: ' || w.source end, null, null
          from public.founding_waitlist w where w.status = 'confirmed' and lower(w.email::text) = v_email
        union all select p.onboarded_at, 'profile', 'Filled in the profile', nullif(concat_ws(' · ', p.level, p.studying, p.location), ''), null, null
          from public.profiles p where p.id = p_user and p.onboarded_at is not null
        union all select p.purposes_at, 'profile', 'Said why they use the atlas',
               nullif(concat_ws(' · ', array_to_string(p.purposes, ', '), p.work_role), ''), null, null
          from public.profiles p where p.id = p_user and p.purposes_at is not null
        union all select p.newsletter_at, 'newsletter', 'Opted in to the newsletter', null, null, null
          from public.profiles p where p.id = p_user and p.newsletter and p.newsletter_at is not null
        union all select s.sent_at, 'letter', 'Newsletter sent: ' || coalesce(li.subject, s.issue), s.issue, null, null
          from public.letter_sends s left join public.letter_issues li on li.id = s.issue where lower(s.email) = v_email
        union all select t.created_at, 'thread', 'Posted in the forum: ' || t.title, nullif(concat_ws(' · ', t.kind, t.room, t.place_id), ''), null, null
          from public.forum_threads t where t.author = p_user and not t.deleted
        union all select c.created_at, 'comment', 'Replied in the forum: ' || coalesce(t.title, ''), left(c.body, 400), null, null
          from public.forum_comments c left join public.forum_threads t on t.id = c.thread_id where c.author = p_user and not c.deleted
        union all select max(v.created_at), 'vote', 'Voted in the forum, ' || count(*) || case when count(*) = 1 then ' vote' else ' votes' end, null, null, null
          from public.forum_votes v where v.user_id = p_user group by (v.created_at at time zone v_tz)::date
        union all select i.updated_at, 'tasting', 'Published a tasting: ' || concat_ws(' ', i.data ->> 'wine', i.data ->> 'vintage'), i.data ->> 'place', null, null
          from public.atlas_items i where i.user_id = p_user and i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') = 'true'
        union all select max(i.updated_at), 'own', 'Wrote ' || count(*) || case when count(*) = 1 then ' private tasting note' else ' private tasting notes' end, null, null, null
          from public.atlas_items i where i.user_id = p_user and i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') is distinct from 'true'
          group by (i.updated_at at time zone v_tz)::date
        union all select max(i.updated_at), 'own', 'Wrote ' || count(*) || case when count(*) = 1 then ' note' else ' notes' end, null, null, null
          from public.atlas_items i where i.user_id = p_user and i.kind = 'note' and not i.deleted group by (i.updated_at at time zone v_tz)::date
        union all select max(i.updated_at), 'own', 'Saved ' || count(*) || case when count(*) = 1 then ' place' else ' places' end, null, null, null
          from public.atlas_items i where i.user_id = p_user and i.kind = 'saved' and not i.deleted group by (i.updated_at at time zone v_tz)::date
        union all select max(i.updated_at), 'study', 'Studied, ' || count(*) || case when count(*) = 1 then ' card' else ' cards' end || ' last answered that day', null, null, null
          from public.atlas_items i where i.user_id = p_user and i.kind = 'study' and i.item_id like 'c:%' and not i.deleted
          group by (i.updated_at at time zone v_tz)::date
        union all select sm.created_at, case when sm.from_team then 'team_reply' else 'feedback' end,
               case when sm.from_team then 'We answered in the study chat' else 'Sent feedback in the study chat' end, left(sm.body, 2000), null, null
          from public.study_messages sm where sm.user_id = p_user
        union all select st.added_at, 'tester', 'Given access to the study dashboard', st.note, null, null
          from public.study_testers st where lower(st.email) = v_email
        union all select q.created_at, 'report', 'Reported a quiz question', nullif(concat_ws(' · ', q.question, q.reason), ''), null, null
          from public.question_reports q where q.reporter = p_user
        union all select r.created_at, 'report', 'Reported content', nullif(concat_ws(' · ', r.kind, r.reason), ''), null, null
          from public.reports r where r.reporter = p_user
        union all select a.at, a.kind, a.subject, a.body, a.id, a.by
          from public.crm_activities a where a.contact_id = nullif(m ->> 'contact_id', '')::uuid
      ) x where x.at is not null order by x.at desc limit 400
    ) e), '[]'::jsonb));
end $$;

-- the CRM row of a member, made when missing (an existing contact with the same email is used as it is)
create or replace function public.crm_member_contact(p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_email text := lower(trim(p_email)); v_name text;
begin
  select c.id into v_id from public.crm_contacts c where c.email = v_email;
  if v_id is not null then return v_id; end if;
  select coalesce(nullif(trim(p.display_name), ''), u.email::text) into v_name
    from auth.users u left join public.profiles p on p.id = u.id where lower(u.email) = v_email;
  if v_name is null then raise exception 'no account with this email' using errcode = 'P0002'; end if;
  insert into public.crm_contacts (kind, name, email, status, source) values ('member', left(v_name, 200), v_email, 'prospect', 'Atlas member')
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.crm_member_contact(text) from public, anon, authenticated;

-- admin: write down something that happened with a member
create or replace function public.admin_crm_member_activity_add(p_user uuid, p_kind text, p_subject text default null, p_body text default null,
                                                                p_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_contact uuid; v_email text;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select u.email::text into v_email from auth.users u where u.id = p_user;
  if v_email is null then raise exception 'no such member' using errcode = 'P0002'; end if;
  v_contact := public.crm_member_contact(v_email);
  insert into public.crm_activities (contact_id, kind, subject, body, at, by)
  values (v_contact, p_kind, left(nullif(trim(p_subject), ''), 300), left(nullif(trim(p_body), ''), 20000), coalesce(p_at, now()), 'stefano')
  returning id into v_id;
  update public.crm_contacts set updated_at = now() where id = v_contact;
  return v_id;
end $$;

revoke all on function public.admin_crm_members(), public.admin_crm_member(uuid),
  public.admin_crm_member_activity_add(uuid, text, text, text, timestamptz) from public, anon;
grant execute on function public.admin_crm_members(), public.admin_crm_member(uuid),
  public.admin_crm_member_activity_add(uuid, text, text, text, timestamptz) to authenticated;

-- a member who deletes the account takes the CRM row and what was written down about them along
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid();
  delete from public.crm_contacts c where c.kind = 'member' and c.email = v_email;
  delete from auth.users where id = auth.uid();
end $$;
