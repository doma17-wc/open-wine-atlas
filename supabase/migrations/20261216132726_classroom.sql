-- The Classroom: a teacher's classes, the work set for them, and what the students answered (web/classroom.js).
--
-- Who teaches: the atlas team (public.admins) and the emails in classroom_teachers. Anyone with an account can join a
-- class with its code. A course is a list of work a teacher prepares once and uses in several classes, each with its
-- own dates: class_dates says which work a class has, and for which day. A work holds its questions as they were
-- written or picked, so every student of every class answers the same ones; class_results keeps a copy of what a
-- student answered, so changing a work later does not touch what is already done.
--
-- A teacher sees, of a student: the name the student chose for the class, when they joined and were last there, and
-- the answers to the work of that class. Nothing else from the student's atlas. A student never sees the results or
-- the names of the others. Leaving a class deletes the student's results in it.
--
-- Every table is closed to the browser: everything goes through the functions below, which check who is asking.

create table if not exists public.classroom_teachers (
  email     text primary key check (email = lower(email) and email like '_%@_%.__%' and char_length(email) <= 254),
  note      text check (char_length(note) <= 200),
  added_at  timestamptz not null default now()
);

create table if not exists public.class_courses (
  id         uuid primary key default gen_random_uuid(),
  teacher    uuid not null references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index if not exists class_courses_teacher on public.class_courses (teacher);

create table if not exists public.classes (
  id         uuid primary key default gen_random_uuid(),
  teacher    uuid not null references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  code       text not null unique check (code ~ '^[A-Z]{3,12}-[A-Z2-9]{5}$'),
  next_at    timestamptz,
  exam_on    date,
  course_id  uuid references public.class_courses (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists classes_teacher on public.classes (teacher);

create table if not exists public.class_members (
  class_id  uuid not null references public.classes (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 60),
  joined_at timestamptz not null default now(),
  seen_at   timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_members_user on public.class_members (user_id);

create table if not exists public.class_works (
  id         uuid primary key default gen_random_uuid(),
  teacher    uuid not null references auth.users (id) on delete cascade,
  course_id  uuid references public.class_courses (id) on delete cascade,
  pos        integer not null default 0,
  title      text not null check (char_length(title) between 1 and 100),
  about      text check (char_length(about) <= 200),
  questions  jsonb not null check (jsonb_typeof(questions) = 'array' and pg_column_size(questions) <= 131072),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists class_works_teacher on public.class_works (teacher);
create index if not exists class_works_course on public.class_works (course_id);

create table if not exists public.class_dates (
  class_id uuid not null references public.classes (id) on delete cascade,
  work_id  uuid not null references public.class_works (id) on delete cascade,
  due      date,                                  -- null: in the course, no day yet, students do not see it
  primary key (class_id, work_id)
);
create index if not exists class_dates_work on public.class_dates (work_id);

create table if not exists public.class_results (
  class_id  uuid not null,
  work_id   uuid not null references public.class_works (id) on delete cascade,
  user_id   uuid not null,
  opened_at timestamptz not null default now(),
  done_at   timestamptz,                          -- the first time it was finished
  last_at   timestamptz,
  tries     integer not null default 0,
  best      integer,                              -- right answers in the best round
  total     integer,                              -- questions in that round
  items     jsonb not null default '[]'::jsonb,   -- the latest round: [{k, q, r, ok}]
  primary key (class_id, work_id, user_id),
  foreign key (class_id, user_id) references public.class_members (class_id, user_id) on delete cascade
);
create index if not exists class_results_work on public.class_results (work_id);

create table if not exists public.class_questions (
  id         uuid primary key default gen_random_uuid(),
  teacher    uuid not null references auth.users (id) on delete cascade,
  data       jsonb not null check (pg_column_size(data) <= 8192),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists class_questions_teacher on public.class_questions (teacher);

-- wrong codes, so that codes cannot be guessed one after the other
create table if not exists public.class_join_tries (
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists class_join_tries_user on public.class_join_tries (user_id, at);

do $$
declare t text;
begin
  foreach t in array array['classroom_teachers', 'class_courses', 'classes', 'class_members', 'class_works', 'class_dates',
                           'class_results', 'class_questions', 'class_join_tries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- who is asking
create or replace function public.classroom_is_teacher()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_admin()
    or exists (select 1 from public.classroom_teachers t join auth.users u on lower(u.email) = t.email where u.id = auth.uid()))
$$;

create or replace function public.classroom_need_teacher()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.classroom_is_teacher() then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;

-- the class, if it belongs to the teacher who asks
create or replace function public.classroom_mine(p_class uuid)
returns public.classes language plpgsql stable security definer set search_path = '' as $$
declare c public.classes;
begin
  perform public.classroom_need_teacher();
  select * into c from public.classes x where x.id = p_class and x.teacher = auth.uid();
  if c.id is null then raise exception 'no such class' using errcode = '42501'; end if;
  return c;
end $$;

-- one question: what it must hold, and nothing more than the page knows. Raises when it cannot be used.
create or replace function public.classroom_question_clean(q jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare opts jsonb; n integer; a integer;
begin
  if jsonb_typeof(q) is distinct from 'object' or coalesce(char_length(trim(q ->> 'q')), 0) not between 3 and 400
     or coalesce(q ->> 'kind', '') not in ('mc', 'find') then raise exception 'a question is not complete' using errcode = '22023'; end if;
  if q ->> 'kind' = 'find' then
    if nullif(q ->> 'place', '') is null then raise exception 'a map question needs a place' using errcode = '22023'; end if;
  else
    opts := q -> 'options';
    if jsonb_typeof(opts) is distinct from 'array' then raise exception 'a question has no answers' using errcode = '22023'; end if;
    n := jsonb_array_length(opts);
    if n not between 2 and 6 or jsonb_typeof(q -> 'answer') is distinct from 'number' then raise exception 'a question has no answers' using errcode = '22023'; end if;
    a := (q ->> 'answer')::numeric::integer;
    if a < 0 or a >= n or exists (select 1 from jsonb_array_elements(opts) o where jsonb_typeof(o) <> 'string' or char_length(trim(o #>> '{}')) not between 1 and 200)
       or (select count(distinct lower(trim(o #>> '{}'))) from jsonb_array_elements(opts) o) <> n then raise exception 'a question has no clear answer' using errcode = '22023'; end if;
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'k', left(q ->> 'k', 200), 'kind', q ->> 'kind', 'q', trim(q ->> 'q'), 'options', opts, 'answer', a,
    'explain', left(q ->> 'explain', 600), 'place', left(nullif(q ->> 'place', ''), 160), 'frame', left(nullif(q ->> 'frame', ''), 160),
    'map', case when q ->> 'map' in ('identify', 'find') then q ->> 'map' end, 'r', left(nullif(trim(q ->> 'r'), ''), 80),
    'src', left(nullif(trim(q ->> 'src'), ''), 300), 'own', case when q ->> 'own' = 'true' then true end));
end $$;

create or replace function public.classroom_questions_clean(qs jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(qs) is distinct from 'array' or jsonb_array_length(qs) not between 1 and 60 then
    raise exception 'between 1 and 60 questions' using errcode = '22023'; end if;
  return (select jsonb_agg(public.classroom_question_clean(x.v) order by x.n) from jsonb_array_elements(qs) with ordinality x(v, n));
end $$;

-- ---------- what the page shows first
create or replace function public.classroom_access()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('teacher', public.classroom_is_teacher(),
    'member', exists (select 1 from public.class_members m where m.user_id = auth.uid()))
$$;

create or replace function public.classroom_me()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); teach boolean; out jsonb;
begin
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  teach := public.classroom_is_teacher();
  out := jsonb_build_object('teacher', teach, 'name', (select p.display_name from public.profiles p where p.id = me));
  if teach then
    out := out || jsonb_build_object(
      'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code, 'next_at', c.next_at, 'exam_on', c.exam_on,
            'course_id', c.course_id, 'students', (select count(*) from public.class_members m where m.class_id = c.id),
            'works', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'title', w.title, 'due', d.due, 'n', jsonb_array_length(w.questions),
                  'done', (select count(*) from public.class_results r where r.class_id = c.id and r.work_id = w.id and r.done_at is not null)) order by d.due nulls last, w.pos)
                from public.class_dates d join public.class_works w on w.id = d.work_id where d.class_id = c.id), '[]'::jsonb)) order by c.created_at)
          from public.classes c where c.teacher = me), '[]'::jsonb),
      'courses', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name,
            'classes', coalesce((select jsonb_agg(c.id) from public.classes c where c.course_id = k.id), '[]'::jsonb),
            'works', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'title', w.title, 'about', w.about, 'n', jsonb_array_length(w.questions)) order by w.pos, w.created_at)
                from public.class_works w where w.course_id = k.id), '[]'::jsonb)) order by k.created_at)
          from public.class_courses k where k.teacher = me), '[]'::jsonb),
      'questions', coalesce((select jsonb_agg(q.data || jsonb_build_object('id', q.id) order by q.updated_at desc)
          from public.class_questions q where q.teacher = me), '[]'::jsonb));
  end if;
  update public.class_members m set seen_at = now() where m.user_id = me and m.seen_at < now() - interval '10 minutes';
  return out || jsonb_build_object('joined', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'next_at', c.next_at, 'exam_on', c.exam_on,
        'as', m.name, 'teacher', (select p.display_name from public.profiles p where p.id = c.teacher),
        'works', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'title', w.title, 'about', w.about, 'due', d.due, 'n', jsonb_array_length(w.questions),
              'done_at', r.done_at, 'best', r.best, 'total', r.total, 'tries', coalesce(r.tries, 0)) order by d.due, w.pos)
            from public.class_dates d join public.class_works w on w.id = d.work_id
            left join public.class_results r on r.class_id = c.id and r.work_id = w.id and r.user_id = me
            where d.class_id = c.id and d.due is not null), '[]'::jsonb)) order by m.joined_at)
      from public.class_members m join public.classes c on c.id = m.class_id where m.user_id = me), '[]'::jsonb));
end $$;

-- ---------- the teacher: one class with its students and their answers
create or replace function public.classroom_class(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.classes := public.classroom_mine(p_class);
begin
  return jsonb_build_object('id', c.id,
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.name, 'joined_at', m.joined_at, 'seen_at', m.seen_at) order by lower(m.name), m.joined_at)
        from public.class_members m where m.class_id = c.id), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object('u', r.user_id, 'w', r.work_id, 'opened_at', r.opened_at, 'done_at', r.done_at,
          'last_at', r.last_at, 'tries', r.tries, 'best', r.best, 'total', r.total, 'items', r.items))
        from public.class_results r where r.class_id = c.id), '[]'::jsonb));
end $$;

create or replace function public.classroom_work(p_work uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare w public.class_works;
begin
  perform public.classroom_need_teacher();
  select * into w from public.class_works x where x.id = p_work and x.teacher = auth.uid();
  if w.id is null then raise exception 'no such work' using errcode = '42501'; end if;
  return jsonb_build_object('id', w.id, 'title', w.title, 'about', w.about, 'course_id', w.course_id, 'questions', w.questions,
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', d.class_id, 'due', d.due)) from public.class_dates d where d.work_id = w.id), '[]'::jsonb));
end $$;

-- a place of the atlas in capitals and five characters that cannot be mixed up when read aloud
create or replace function public.classroom_new_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare names text[] := array['VOUGEOT','MARGAUX','BAROLO','RIOJA','PRIORAT','CHABLIS','MOSEL','TOKAJ','VOLNAY','POMMARD','SANCERRE','VOUVRAY','CHINON',
    'BANDOL','GIGONDAS','SOAVE','TAURASI','ETNA','DOURO','DAO','RUEDA','TORO','NAPA','SONOMA','BAROSSA','MARLBORO','WACHAU','VALAIS','LAVAUX','CORNAS'];
  abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; h text; c text; i integer;
begin
  loop
    h := replace(gen_random_uuid()::text, '-', '');
    c := names[1 + (('x' || substr(h, 1, 4))::bit(16)::integer % array_length(names, 1))] || '-';
    for i in 0..4 loop c := c || substr(abc, 1 + (('x' || substr(h, 18 + i * 2, 2))::bit(8)::integer % char_length(abc)), 1); end loop;
    exit when not exists (select 1 from public.classes x where x.code = c);
  end loop;
  return c;
end $$;

create or replace function public.classroom_save_class(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; v_name text := left(trim(coalesce(p ->> 'name', '')), 80);
begin
  perform public.classroom_need_teacher();
  if v_name = '' then raise exception 'a class needs a name' using errcode = '22023'; end if;
  if v_id is null then
    if (select count(*) from public.classes c where c.teacher = auth.uid()) >= 60 then raise exception 'too many classes' using errcode = '54000'; end if;
    insert into public.classes (teacher, name, code, next_at, exam_on)
    values (auth.uid(), v_name, public.classroom_new_code(), nullif(p ->> 'next_at', '')::timestamptz, nullif(p ->> 'exam_on', '')::date) returning id into v_id;
  else
    perform public.classroom_mine(v_id);
    update public.classes c set name = v_name, next_at = nullif(p ->> 'next_at', '')::timestamptz, exam_on = nullif(p ->> 'exam_on', '')::date where c.id = v_id;
  end if;
  return v_id;
end $$;

create or replace function public.classroom_new_class_code(p_class uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform public.classroom_mine(p_class);
  v := public.classroom_new_code();
  update public.classes c set code = v where c.id = p_class;
  return v;
end $$;

create or replace function public.classroom_delete_class(p_class uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.classroom_mine(p_class);
  delete from public.classes c where c.id = p_class;
  -- work set for that class alone goes with it
  delete from public.class_works w where w.teacher = auth.uid() and w.course_id is null and not exists (select 1 from public.class_dates d where d.work_id = w.id);
end $$;

create or replace function public.classroom_remove(p_class uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.classroom_mine(p_class);
  delete from public.class_members m where m.class_id = p_class and m.user_id = p_user;
end $$;

-- ---------- the teacher: work, courses, dates
-- p: {id, title, about, course_id, questions, classes: [{id, due}]}. Work of a course is in every class that uses the course.
create or replace function public.classroom_save_work(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; v_course uuid := nullif(p ->> 'course_id', '')::uuid; w public.class_works;
  v_title text := left(trim(coalesce(p ->> 'title', '')), 100); v_about text := left(nullif(trim(coalesce(p ->> 'about', '')), ''), 200);
  qs jsonb := public.classroom_questions_clean(p -> 'questions'); x jsonb;
begin
  perform public.classroom_need_teacher();
  if v_title = '' then raise exception 'the work needs a name' using errcode = '22023'; end if;
  if v_id is null then
    if v_course is not null and not exists (select 1 from public.class_courses k where k.id = v_course and k.teacher = auth.uid()) then
      raise exception 'no such course' using errcode = '42501'; end if;
    if v_course is null and jsonb_typeof(p -> 'classes') is distinct from 'array' then raise exception 'choose a class' using errcode = '22023'; end if;
    if (select count(*) from public.class_works y where y.teacher = auth.uid()) >= 1000 then raise exception 'too much work' using errcode = '54000'; end if;
    insert into public.class_works (teacher, course_id, pos, title, about, questions)
    values (auth.uid(), v_course, coalesce((select max(y.pos) + 1 from public.class_works y where y.course_id = v_course), 1), v_title, v_about, qs) returning * into w;
    if v_course is not null then
      insert into public.class_dates (class_id, work_id) select c.id, w.id from public.classes c where c.course_id = v_course on conflict do nothing;
    end if;
  else
    update public.class_works y set title = v_title, about = v_about, questions = qs, updated_at = now() where y.id = v_id and y.teacher = auth.uid() returning * into w;
    if w.id is null then raise exception 'no such work' using errcode = '42501'; end if;
  end if;
  if jsonb_typeof(p -> 'classes') = 'array' then
    if jsonb_array_length(p -> 'classes') > 60 then raise exception 'too many classes' using errcode = '22023'; end if;
    for x in select * from jsonb_array_elements(p -> 'classes') loop
      perform public.classroom_mine((x ->> 'id')::uuid);
      insert into public.class_dates (class_id, work_id, due) values ((x ->> 'id')::uuid, w.id, nullif(x ->> 'due', '')::date)
      on conflict (class_id, work_id) do update set due = excluded.due;
    end loop;
  end if;
  return w.id;
end $$;

-- the day of a work in one class; p_remove takes the work out of that class (and what was answered there)
create or replace function public.classroom_set_date(p_class uuid, p_work uuid, p_due date default null, p_remove boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.classroom_mine(p_class);
  if not exists (select 1 from public.class_works w where w.id = p_work and w.teacher = auth.uid()) then raise exception 'no such work' using errcode = '42501'; end if;
  if p_remove then
    delete from public.class_results r where r.class_id = p_class and r.work_id = p_work;
    delete from public.class_dates d where d.class_id = p_class and d.work_id = p_work;
    delete from public.class_works w where w.id = p_work and w.course_id is null and not exists (select 1 from public.class_dates d where d.work_id = w.id);
  else
    insert into public.class_dates (class_id, work_id, due) values (p_class, p_work, p_due) on conflict (class_id, work_id) do update set due = excluded.due;
  end if;
end $$;

create or replace function public.classroom_delete_work(p_work uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.classroom_need_teacher();
  delete from public.class_works w where w.id = p_work and w.teacher = auth.uid();
end $$;

-- p: {id, name, order: [work ids]}
create or replace function public.classroom_save_course(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; v_name text := left(trim(coalesce(p ->> 'name', '')), 80);
begin
  perform public.classroom_need_teacher();
  if v_name = '' then raise exception 'a course needs a name' using errcode = '22023'; end if;
  if v_id is null then
    if (select count(*) from public.class_courses k where k.teacher = auth.uid()) >= 60 then raise exception 'too many courses' using errcode = '54000'; end if;
    insert into public.class_courses (teacher, name) values (auth.uid(), v_name) returning id into v_id;
  else
    update public.class_courses k set name = v_name where k.id = v_id and k.teacher = auth.uid();
    if not found then raise exception 'no such course' using errcode = '42501'; end if;
  end if;
  if jsonb_typeof(p -> 'order') = 'array' then
    update public.class_works w set pos = o.n from (select v #>> '{}' as id, n from jsonb_array_elements(p -> 'order') with ordinality t(v, n)) o
     where w.id::text = o.id and w.course_id = v_id and w.teacher = auth.uid();
  end if;
  return v_id;
end $$;

create or replace function public.classroom_delete_course(p_course uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.classroom_need_teacher();
  delete from public.class_courses k where k.id = p_course and k.teacher = auth.uid();
end $$;

-- a class takes a course over, with a day for each piece of work: {"<work id>": "2027-01-14"}. The work of the course it
-- had before leaves, except what somebody already did.
create or replace function public.classroom_use_course(p_class uuid, p_course uuid, p_dates jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.classes := public.classroom_mine(p_class);
begin
  if not exists (select 1 from public.class_courses k where k.id = p_course and k.teacher = auth.uid()) then raise exception 'no such course' using errcode = '42501'; end if;
  if c.course_id is distinct from p_course then
    delete from public.class_dates d using public.class_works w
     where d.class_id = c.id and w.id = d.work_id and w.course_id = c.course_id
       and not exists (select 1 from public.class_results r where r.class_id = c.id and r.work_id = w.id and r.done_at is not null);
    update public.classes x set course_id = p_course where x.id = c.id;
  end if;
  insert into public.class_dates (class_id, work_id, due)
  select c.id, w.id, nullif(p_dates ->> w.id::text, '')::date from public.class_works w where w.course_id = p_course
  on conflict (class_id, work_id) do update set due = excluded.due;
end $$;

-- ---------- the teacher: their own questions
create or replace function public.classroom_save_question(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; d jsonb := public.classroom_question_clean(p) - 'k' || '{"own": true}'::jsonb;
begin
  perform public.classroom_need_teacher();
  if v_id is null then
    if (select count(*) from public.class_questions q where q.teacher = auth.uid()) >= 1000 then raise exception 'too many questions' using errcode = '54000'; end if;
    insert into public.class_questions (teacher, data) values (auth.uid(), d) returning id into v_id;
  else
    update public.class_questions q set data = d, updated_at = now() where q.id = v_id and q.teacher = auth.uid();
    if not found then raise exception 'no such question' using errcode = '42501'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.classroom_delete_question(p_question uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.classroom_need_teacher();
  delete from public.class_questions q where q.id = p_question and q.teacher = auth.uid();
end $$;

-- ---------- the student
-- what a code opens, before joining: the class and the teacher's name. Ten wrong codes an hour at most.
create or replace function public.classroom_code(p_code text)
returns public.classes language plpgsql security definer set search_path = '' as $$
declare c public.classes; v text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.class_join_tries t where t.user_id = auth.uid() and t.at > now() - interval '1 hour') >= 10 then
    raise exception 'too many tries' using errcode = '54000'; end if;
  select * into c from public.classes x where replace(x.code, '-', '') = v;
  return c;
end $$;

create or replace function public.classroom_look(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.classes := public.classroom_code(p_code);
begin
  if c.id is null then
    insert into public.class_join_tries (user_id) values (auth.uid());
    return jsonb_build_object('found', false);
  end if;
  return jsonb_build_object('found', true, 'name', c.name, 'teacher', (select p.display_name from public.profiles p where p.id = c.teacher),
    'member', exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = auth.uid()), 'mine', c.teacher = auth.uid());
end $$;

create or replace function public.classroom_join(p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.classes := public.classroom_code(p_code); v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 60);
begin
  if c.id is null then
    insert into public.class_join_tries (user_id) values (auth.uid());
    return jsonb_build_object('found', false);
  end if;
  if v_name = '' then raise exception 'your teacher needs a name' using errcode = '22023'; end if;
  if c.teacher = auth.uid() then raise exception 'this is your own class' using errcode = '22023'; end if;
  if (select count(*) from public.class_members m where m.class_id = c.id) >= 300 then raise exception 'the class is full' using errcode = '54000'; end if;
  insert into public.class_members (class_id, user_id, name) values (c.id, auth.uid(), v_name)
  on conflict (class_id, user_id) do update set name = excluded.name, seen_at = now();
  delete from public.class_join_tries t where t.user_id = auth.uid();
  return jsonb_build_object('found', true, 'id', c.id);
end $$;

create or replace function public.classroom_leave(p_class uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  delete from public.class_members m where m.class_id = p_class and m.user_id = auth.uid();
end $$;

-- the questions of a work the student's class has, with a day set
create or replace function public.classroom_start(p_class uuid, p_work uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w public.class_works;
begin
  select x.* into w from public.class_works x join public.class_dates d on d.work_id = x.id and d.class_id = p_class and d.due is not null
    join public.class_members m on m.class_id = d.class_id and m.user_id = auth.uid() where x.id = p_work;
  if w.id is null then raise exception 'no such work' using errcode = '42501'; end if;
  insert into public.class_results (class_id, work_id, user_id) values (p_class, p_work, auth.uid()) on conflict do nothing;
  update public.class_members m set seen_at = now() where m.class_id = p_class and m.user_id = auth.uid();
  return jsonb_build_object('id', w.id, 'title', w.title, 'stamp', w.updated_at, 'questions', w.questions);
end $$;

-- p_rights: one true or false per question, in the order classroom_start gave them. The server writes down which
-- question each answer belongs to; when the teacher changed the work in the meantime the round is not counted.
create or replace function public.classroom_finish(p_class uuid, p_work uuid, p_stamp timestamptz, p_rights boolean[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w public.class_works; v_items jsonb; v_right integer; n integer; r public.class_results;
begin
  select x.* into w from public.class_works x join public.class_dates d on d.work_id = x.id and d.class_id = p_class and d.due is not null
    join public.class_members m on m.class_id = d.class_id and m.user_id = auth.uid() where x.id = p_work;
  if w.id is null then raise exception 'no such work' using errcode = '42501'; end if;
  n := jsonb_array_length(w.questions);
  if w.updated_at is distinct from p_stamp or cardinality(p_rights) is distinct from n or array_position(p_rights, null) is not null then
    return jsonb_build_object('saved', false); end if;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', q.v ->> 'k', 'q', left(q.v ->> 'q', 200), 'r', q.v ->> 'r', 'ok', p_rights[q.n])) order by q.n),
         count(*) filter (where p_rights[q.n]) into v_items, v_right from jsonb_array_elements(w.questions) with ordinality q(v, n);
  insert into public.class_results as c (class_id, work_id, user_id, done_at, last_at, tries, best, total, items)
  values (p_class, p_work, auth.uid(), now(), now(), 1, v_right, n, v_items)
  on conflict (class_id, work_id, user_id) do update set done_at = coalesce(c.done_at, now()), last_at = now(), tries = c.tries + 1, items = excluded.items,
    total = case when c.best is null or excluded.best::numeric / excluded.total >= c.best::numeric / c.total then excluded.total else c.total end,
    best = case when c.best is null or excluded.best::numeric / excluded.total >= c.best::numeric / c.total then excluded.best else c.best end
  returning * into r;
  update public.class_members m set seen_at = now() where m.class_id = p_class and m.user_id = auth.uid();
  return jsonb_build_object('saved', true, 'right', v_right, 'total', n, 'best', r.best, 'tries', r.tries);
end $$;

-- ---------- who may call what: helpers for nobody, the rest for signed-in members
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'classroom\_%' loop
    execute 'revoke all on function ' || f.sig || ' from public, anon, authenticated';
    if f.proname not in ('classroom_is_teacher', 'classroom_need_teacher', 'classroom_mine', 'classroom_question_clean', 'classroom_questions_clean',
                         'classroom_new_code', 'classroom_code') then
      execute 'grant execute on function ' || f.sig || ' to authenticated';
    end if;
  end loop;
end $$;
