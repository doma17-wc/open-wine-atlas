-- The Classroom stays hidden until it opens: who may teach before that, and the switch that opens it.
--
-- Closed (the start): only the atlas team and the emails in classroom_teachers see the Classroom and can make classes.
-- An admin adds a teacher by email on the admin page, also before the person has an account. Their students join with the
-- class code and see the Classroom from then on. Nobody else sees that it exists.
-- Open: every signed-in member sees it and can make classes. The switch is on the admin page and can be turned back;
-- classes made in the meantime stay, and their teachers see them again when it is on or when they are on the list.

create table if not exists public.classroom_state (
  one        boolean primary key default true check (one),
  open       boolean not null default false,
  changed_at timestamptz not null default now()
);
insert into public.classroom_state (one) values (true) on conflict do nothing;
alter table public.classroom_state enable row level security;
revoke all on public.classroom_state from anon, authenticated;

create or replace function public.classroom_is_teacher()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_admin()
    or exists (select 1 from public.classroom_state s where s.open)
    or exists (select 1 from public.classroom_teachers t join auth.users u on lower(u.email) = t.email where u.id = auth.uid()))
$$;

-- admin: is it open, who teaches by invitation, and how many classes and students there are
create or replace function public.admin_classroom()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'open', coalesce((select s.open from public.classroom_state s), false), 'changed_at', (select s.changed_at from public.classroom_state s),
    'classes', (select count(*) from public.classes), 'students', (select count(distinct m.user_id) from public.class_members m),
    'teachers', coalesce((select jsonb_agg(jsonb_build_object('email', t.email, 'note', t.note, 'added_at', t.added_at, 'user_id', u.id,
          'name', p.display_name, 'last_seen', a.last_seen_at, 'classes', (select count(*) from public.classes c where c.teacher = u.id),
          'students', (select count(distinct m.user_id) from public.class_members m join public.classes c on c.id = m.class_id where c.teacher = u.id)) order by t.added_at desc)
        from public.classroom_teachers t
        left join auth.users u on lower(u.email) = t.email
        left join public.profiles p on p.id = u.id
        left join public.account_activity a on a.user_id = u.id), '[]'::jsonb));
end $$;

create or replace function public.admin_classroom_teacher_add(p_email text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.classroom_teachers (email, note) values (lower(trim(p_email)), left(nullif(trim(p_note), ''), 200))
  on conflict (email) do update set note = coalesce(excluded.note, public.classroom_teachers.note);
end $$;

-- the teacher no longer sees the Classroom; the classes stay, so access can be given back without losing anything
create or replace function public.admin_classroom_teacher_remove(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.classroom_teachers where email = lower(trim(p_email));
end $$;

create or replace function public.admin_classroom_open(p_open boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.classroom_state set open = coalesce(p_open, false), changed_at = now() where one;
end $$;

revoke all on function public.classroom_is_teacher() from public, anon, authenticated;
revoke all on function public.admin_classroom(), public.admin_classroom_teacher_add(text, text), public.admin_classroom_teacher_remove(text),
  public.admin_classroom_open(boolean) from public, anon, authenticated;
grant execute on function public.admin_classroom(), public.admin_classroom_teacher_add(text, text), public.admin_classroom_teacher_remove(text),
  public.admin_classroom_open(boolean) to authenticated;
