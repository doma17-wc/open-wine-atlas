-- The public list of wineries (web/wineries.html), the page a winery keeps itself (web/my-winery.html) and the requests
-- of owners, which the atlas answers by hand.
--
-- What everybody sees: name, country, appellation, a dot on the map. Address, website and phone need an atlas account
-- (or Premium: winery_state.details). A winery with a running plan shows its whole page to everybody.
-- The email address from the open sources is never sent to the browser: it only helps the admin to check an owner.
--
-- Until winery_state.open is true, only the admin gets an answer from the public functions.

alter table public.wineries add column if not exists plan text not null default 'basic' check (plan in ('basic', 'confirmed', 'premium'));
alter table public.wineries add column if not exists plan_until date;   -- last day; empty = no end

-- small letters without accents, so that "chateau" finds "Château"
create or replace function public.winery_plain(t text) returns text language sql immutable parallel safe set search_path = '' as $$
  select pg_catalog.lower(pg_catalog.regexp_replace(pg_catalog.normalize(coalesce(t, ''), 'NFD'), U&'[\0300-\036F]', '', 'g'))
$$;
alter table public.wineries add column if not exists look text generated always as
  (public.winery_plain(name) || ' ' || public.winery_plain(city) || ' ' || public.winery_plain(place_name)) stored;
create index if not exists wineries_plan on public.wineries (plan) where plan <> 'basic';

create table if not exists public.winery_state (
  one boolean primary key default true check (one),
  open boolean not null default false,
  details text not null default 'account' check (details in ('account', 'premium'))
);
insert into public.winery_state (one) values (true) on conflict do nothing;

create table if not exists public.winery_pages (
  winery_id  text primary key references public.wineries (id) on delete cascade,
  about      text check (char_length(about) <= 1500),
  photos     jsonb not null default '[]'::jsonb,   -- [{"path": "<winery>/<file>", "text": "..."}]
  tours      jsonb not null default '[]'::jsonb,   -- [{"name", "about", "length", "languages", "price", "url"}]
  wines      jsonb not null default '[]'::jsonb,   -- [{"name", "about"}]
  links      jsonb not null default '[]'::jsonb,   -- [{"name", "url"}]
  visits     text check (char_length(visits) <= 400),
  updated_at timestamptz not null default now()
);

create table if not exists public.winery_claims (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  winery_id   text references public.wineries (id) on delete set null,   -- empty: a winery that is not on the list yet
  winery_name text not null check (char_length(winery_name) between 2 and 200),
  person      text not null check (char_length(person) between 2 and 120),
  role        text check (char_length(role) <= 120),
  message     text check (char_length(message) <= 1500),
  status      text not null default 'new' check (status in ('new', 'approved', 'declined')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
create index if not exists winery_claims_status on public.winery_claims (status, created_at);
create index if not exists winery_claims_user on public.winery_claims (user_id);
create index if not exists winery_claims_winery on public.winery_claims (winery_id);

-- how often a winery was looked at: a number per day, nothing about who
create table if not exists public.winery_counts (
  winery_id text not null references public.wineries (id) on delete cascade,
  day date not null default current_date,
  what text not null check (what in ('open', 'website', 'phone', 'tour', 'link', 'map')),
  n integer not null default 1,
  primary key (winery_id, day, what)
);
-- how many full entries an account opened today, against copying the whole list; emptied by the next day's first opening
create table if not exists public.winery_reads (
  user_id uuid primary key references auth.users (id) on delete cascade,
  day date not null default current_date,
  n integer not null default 1
);

alter table public.winery_state enable row level security;
alter table public.winery_pages enable row level security;
alter table public.winery_claims enable row level security;
alter table public.winery_counts enable row level security;
alter table public.winery_reads enable row level security;
revoke all on public.winery_state, public.winery_pages, public.winery_claims, public.winery_counts, public.winery_reads from anon, authenticated;

create or replace function public.winery_plan_now(p_plan text, p_until date) returns text language sql stable set search_path = '' as $$
  select case when p_until is null or p_until >= current_date then p_plan else 'basic' end
$$;
create or replace function public.wineries_open() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.open from public.winery_state s), false) or coalesce(public.is_admin(), false)
$$;
create or replace function public.winery_is_mine(p_id text) returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.wineries w where w.id = p_id and w.owner = auth.uid() and not w.hidden)
$$;

-- everybody: the countries and how many wineries each has
create or replace function public.wineries_start() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.wineries_open() then return jsonb_build_object('open', false); end if;
  return jsonb_build_object('open', true, 'details', (select s.details from public.winery_state s),
    'hidden', not (select s.open from public.winery_state s),
    'countries', (select coalesce(jsonb_agg(jsonb_build_array(c.country, c.n) order by c.n desc), '[]'::jsonb) from
      (select country, count(*) n from public.wineries where not hidden and (quality = 'sure' or profile <> 'none') group by 1) c));
end $$;

-- everybody: one page of the list. First the name that was searched, then wineries with a running plan (the page says so),
-- then the ones with most wines in the LWIN list. p: q, country, place, box [west, south, east, north], own (only wineries with their own page), offset
create or replace function public.wineries_browse(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare words text[]; full_ text := trim(left(public.winery_plain(p ->> 'q'), 80)); b double precision[]; res jsonb; own boolean := coalesce((p ->> 'own')::boolean, false);
begin
  if not public.wineries_open() then return jsonb_build_object('open', false); end if;
  select array_agg('%' || replace(replace(replace(x, '\', '\\'), '%', '\%'), '_', '\_') || '%') into words
    from (select x from regexp_split_to_table(full_, '\s+') x where x <> '' limit 6) t;
  if jsonb_typeof(p -> 'box') = 'array' and jsonb_array_length(p -> 'box') = 4 then
    select array_agg(x::double precision order by i) into b from jsonb_array_elements_text(p -> 'box') with ordinality t(x, i);
  end if;
  with f as (
    select w.id, w.name, w.country, w.place_id, w.place_name, w.lat, w.lon, public.winery_plan_now(w.plan, w.plan_until) as pl, w.lwin_wines,
           case when full_ = '' then 0 when public.winery_plain(w.name) = full_ then 0 when public.winery_plain(w.name) like '%' || replace(replace(replace(full_, '\', '\\'), '%', '\%'), '_', '\_') || '%' then 1 else 2 end as hit
    from public.wineries w
    where not w.hidden and (w.quality = 'sure' or w.profile <> 'none')
      and (words is null or w.look like all (words))
      and (nullif(p ->> 'country', '') is null or w.country = p ->> 'country')
      and (nullif(p ->> 'place', '') is null or w.place_id = p ->> 'place')
      and (b is null or (w.lat between b[2] and b[4] and w.lon between b[1] and b[3]))
      and (not own or w.plan <> 'basic'))
  select jsonb_build_object('open', true, 'total', count(*),
      'box', case when count(*) > 0 then jsonb_build_array(min(lon), min(lat), max(lon), max(lat)) end,
      'rows', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'place', x.place_name,
                 'lat', x.lat, 'lon', x.lon, 'plan', nullif(x.pl, 'basic'),
                 'photo', case when x.pl <> 'basic' then g.photos -> 0 ->> 'path' end,
                 'line', case when x.pl <> 'basic' then left(g.about, 160) end)) order by x.hit, x.o, x.lwin_wines desc nulls last, x.name, x.id), '[]'::jsonb)
               from (select f.*, case f.pl when 'premium' then 0 when 'confirmed' then 1 else 2 end as o from f
                     order by f.hit, o, f.lwin_wines desc nulls last, f.name, f.id limit 40 offset least(greatest(coalesce((p ->> 'offset')::int, 0), 0), 100000)) x
               left join public.winery_pages g on g.winery_id = x.id))
    into res from f;
  return res;
end $$;

create or replace function public.winery_count(p_id text, p_what text) returns void language sql volatile security definer set search_path = '' as $$
  insert into public.winery_counts as c (winery_id, what) select w.id, p_what from public.wineries w
   where w.id = p_id and not w.hidden and p_what in ('open', 'website', 'phone', 'tour', 'link', 'map') and public.wineries_open()
     and w.owner is distinct from auth.uid()
  on conflict (winery_id, day, what) do update set n = c.n + 1
$$;

-- everybody: one winery. 'locked' says what is missing: 'account', 'premium' or 'limit'
create or replace function public.winery_open(p_id text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare w public.wineries; g public.winery_pages; pl text; res jsonb; lock_ text; used integer; adm boolean := coalesce(public.is_admin(), false); mine boolean;
begin
  if not public.wineries_open() then return jsonb_build_object('open', false); end if;
  select * into w from public.wineries x where x.id = p_id and not x.hidden and (x.quality = 'sure' or x.profile <> 'none' or adm);
  if not found then return null; end if;
  pl := public.winery_plan_now(w.plan, w.plan_until);
  mine := w.owner is not null and w.owner = auth.uid();
  res := jsonb_build_object('open', true, 'id', w.id, 'name', w.name, 'country', w.country, 'place_id', w.place_id, 'place', w.place_name, 'place_km', w.place_km,
    'lat', w.lat, 'lon', w.lon, 'plan', pl, 'mine', mine, 'sources', w.sources, 'kept', w.profile = 'published',
    'has', jsonb_build_object('address', coalesce(w.address, w.city) is not null, 'website', w.website is not null, 'phone', w.phone is not null, 'social', w.social is not null, 'wines', w.lwin_wines));
  if pl = 'basic' and not adm and not mine then
    if auth.uid() is null then lock_ := 'account';
    elsif (select s.details from public.winery_state s) = 'premium' and not coalesce((public.premium_status() ->> 'premium')::boolean, false) then lock_ := 'premium';
    else
      insert into public.winery_reads as r (user_id) values (auth.uid())
        on conflict (user_id) do update set n = case when r.day = current_date then r.n + 1 else 1 end, day = current_date returning n into used;
      if used > 150 then lock_ := 'limit'; end if;
    end if;
  end if;
  perform public.winery_count(p_id, 'open');
  if lock_ is not null then return res || jsonb_build_object('locked', lock_); end if;
  res := res || jsonb_build_object('address', w.address, 'postcode', w.postcode, 'city', w.city, 'website', w.website, 'phone', w.phone, 'social', w.social,
    'lwin', w.lwin_name, 'wines', w.lwin_wines);
  if pl <> 'basic' then
    select * into g from public.winery_pages x where x.winery_id = p_id;
    if found then
      res := res || jsonb_build_object('page', case when pl = 'premium'
        then jsonb_build_object('about', g.about, 'photos', g.photos, 'tours', g.tours, 'wines', g.wines, 'links', g.links, 'visits', g.visits)
        else jsonb_build_object('about', left(g.about, 400), 'photos', coalesce(jsonb_path_query_array(g.photos, '$[0]'), '[]'::jsonb), 'visits', g.visits) end);
    end if;
  end if;
  return res;
end $$;

-- a member who runs a winery asks for its page
create or replace function public.winery_claim(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; w text := nullif(p ->> 'winery_id', '');
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.wineries_open() then raise exception 'not open yet' using errcode = '55000'; end if;
  if (p ->> 'adult')::boolean is not true then raise exception 'You must be 18 or over.' using errcode = '22023'; end if;
  if w is not null and exists (select 1 from public.wineries x where x.id = w and x.owner is not null) then raise exception 'Somebody already looks after this page. Write to hello@openwineatlas.com.' using errcode = '23505'; end if;
  if w is not null and exists (select 1 from public.winery_claims c where c.user_id = auth.uid() and c.winery_id = w and c.status = 'new') then raise exception 'We already have your request.' using errcode = '23505'; end if;
  if (select count(*) from public.winery_claims c where c.user_id = auth.uid() and c.status = 'new') >= 5 then raise exception 'We are still looking at your other requests.' using errcode = '54000'; end if;
  insert into public.winery_claims (user_id, winery_id, winery_name, person, role, message)
  values (auth.uid(), w, coalesce((select x.name from public.wineries x where x.id = w), trim(p ->> 'winery_name')), trim(p ->> 'person'), nullif(trim(p ->> 'role'), ''), nullif(trim(p ->> 'message'), ''))
  returning id into v;
  return v;
end $$;

-- a member: the wineries I look after, my requests, and the numbers of the last 30 days
create or replace function public.my_wineries() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return jsonb_build_object('signed_in', false); end if;
  return jsonb_build_object('signed_in', true, 'open', public.wineries_open(),
    'claims', (select coalesce(jsonb_agg(jsonb_build_object('name', c.winery_name, 'status', c.status, 'at', c.created_at) order by c.created_at desc), '[]'::jsonb)
               from public.winery_claims c where c.user_id = auth.uid() and c.status <> 'approved'),
    'wineries', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'country', w.country, 'place', w.place_name, 'city', w.city, 'address', w.address, 'postcode', w.postcode,
        'website', w.website, 'phone', w.phone, 'social', w.social, 'profile', w.profile, 'plan', public.winery_plan_now(w.plan, w.plan_until), 'plan_until', w.plan_until,
        'page', (select to_jsonb(g) - 'winery_id' from public.winery_pages g where g.winery_id = w.id),
        'counts', (select coalesce(jsonb_agg(jsonb_build_array(n.day, n.what, n.n) order by n.day), '[]'::jsonb) from public.winery_counts n where n.winery_id = w.id and n.day > current_date - 30)) order by w.name), '[]'::jsonb)
      from public.wineries w where w.owner = auth.uid() and not w.hidden));
end $$;

create or replace function public.winery_url(t text) returns text language plpgsql immutable set search_path = '' as $$
declare u text := nullif(trim(t), '');
begin
  if u is null then return null; end if;
  if u !~* '^https?://' then u := 'https://' || u; end if;
  if char_length(u) > 300 or u !~* '^https?://[^\s/"<>]+\.[^\s"<>]+$' then raise exception 'This link does not look right: %', left(t, 80) using errcode = '22023'; end if;
  return u;
end $$;

-- the owner writes the page. Everything is kept whatever the plan; the plan decides what the public sees.
create or replace function public.my_winery_save(p_id text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare f jsonb := '[]'::jsonb; t jsonb := '[]'::jsonb; wi jsonb := '[]'::jsonb; l jsonb := '[]'::jsonb; x jsonb;
begin
  if not public.winery_is_mine(p_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if pg_column_size(p) > 60000 then raise exception 'too long' using errcode = '22023'; end if;
  for x in select v from jsonb_array_elements(coalesce(p -> 'photos', '[]'::jsonb)) with ordinality q(v, i) where i <= 20 loop
    if (x ->> 'path') !~ '^[a-z0-9]+/[A-Za-z0-9-]+\.(webp|jpg|png)$' or split_part(x ->> 'path', '/', 1) <> p_id then raise exception 'unknown photo' using errcode = '22023'; end if;
    f := f || jsonb_build_array(jsonb_build_object('path', x ->> 'path', 'text', left(trim(coalesce(x ->> 'text', '')), 160)));
  end loop;
  for x in select v from jsonb_array_elements(coalesce(p -> 'tours', '[]'::jsonb)) with ordinality q(v, i) where i <= 12 and trim(coalesce(v ->> 'name', '')) <> '' loop
    t := t || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('name', left(trim(x ->> 'name'), 120), 'about', nullif(left(trim(x ->> 'about'), 600), ''), 'length', nullif(left(trim(x ->> 'length'), 40), ''),
      'languages', nullif(left(trim(x ->> 'languages'), 80), ''), 'price', nullif(left(trim(x ->> 'price'), 40), ''), 'url', public.winery_url(x ->> 'url'))));
  end loop;
  for x in select v from jsonb_array_elements(coalesce(p -> 'wines', '[]'::jsonb)) with ordinality q(v, i) where i <= 40 and trim(coalesce(v ->> 'name', '')) <> '' loop
    wi := wi || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('name', left(trim(x ->> 'name'), 160), 'about', nullif(left(trim(x ->> 'about'), 300), ''))));
  end loop;
  for x in select v from jsonb_array_elements(coalesce(p -> 'links', '[]'::jsonb)) with ordinality q(v, i) where i <= 10 and trim(coalesce(v ->> 'url', '')) <> '' loop
    l := l || jsonb_build_array(jsonb_build_object('name', coalesce(nullif(left(trim(x ->> 'name'), 80), ''), 'Link'), 'url', public.winery_url(x ->> 'url')));
  end loop;
  insert into public.winery_pages as g (winery_id, about, photos, tours, wines, links, visits)
  values (p_id, nullif(left(trim(p ->> 'about'), 1500), ''), f, t, wi, l, nullif(left(trim(p ->> 'visits'), 400), ''))
  on conflict (winery_id) do update set about = excluded.about, photos = excluded.photos, tours = excluded.tours, wines = excluded.wines, links = excluded.links, visits = excluded.visits, updated_at = now();
  update public.wineries set address = nullif(left(trim(p ->> 'address'), 300), ''), postcode = nullif(left(trim(p ->> 'postcode'), 40), ''), city = nullif(left(trim(p ->> 'city'), 160), ''),
    website = public.winery_url(p ->> 'website'), phone = nullif(left(trim(p ->> 'phone'), 60), ''), social = public.winery_url(p ->> 'social'),
    profile = 'published', profile_at = now(), updated_at = now() where id = p_id;
end $$;

-- admin: the requests, with what helps to check them
create or replace function public.admin_winery_claims() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select jsonb_build_object('state', (select to_jsonb(s) - 'one' from public.winery_state s), 'rows', coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'at', c.created_at, 'status', c.status,
      'winery_id', c.winery_id, 'winery_name', c.winery_name, 'person', c.person, 'role', c.role, 'message', c.message, 'account', u.email,
      'country', w.country, 'website', w.website, 'winery_email', w.email,
      -- the account's address is the winery's own: the same address, or the same domain as its website
      'match', coalesce(lower(u.email) = lower(w.email), false) or coalesce(split_part(lower(u.email), '@', 2) =
         regexp_replace(lower(split_part(split_part(regexp_replace(w.website, '^https?://', '', 'i'), '/', 1), ':', 1)), '^www\.', ''), false)) order by (c.status = 'new') desc, c.created_at desc), '[]'::jsonb))
    from public.winery_claims c join auth.users u on u.id = c.user_id left join public.wineries w on w.id = c.winery_id);
end $$;

-- admin: answer a request. A winery that was not on the list is created with p ->> 'country' and a position.
create or replace function public.admin_winery_claim_decide(p_id uuid, p_ok boolean, p jsonb default '{}'::jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare c public.winery_claims; v text;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into c from public.winery_claims x where x.id = p_id and x.status = 'new' for update;
  if not found then raise exception 'already answered' using errcode = 'P0002'; end if;
  v := c.winery_id;
  if p_ok then
    if v is null then
      v := 'a' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
      insert into public.wineries (id, name, country, lat, lon, sources, quality) values (v, c.winery_name, p ->> 'country', (p ->> 'lat')::double precision, (p ->> 'lon')::double precision, array['Owner'], 'sure');
    end if;
    update public.wineries set owner = c.user_id, profile = 'started', profile_at = now(), quality = 'sure', updated_at = now() where id = v and owner is null;
    if not found then raise exception 'this winery already has an owner' using errcode = '23505'; end if;
  end if;
  update public.winery_claims set status = case when p_ok then 'approved' else 'declined' end, winery_id = v, decided_at = now() where id = p_id;
  return v;
end $$;

create or replace function public.admin_winery_plan(p_id text, p_plan text, p_until date default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.wineries set plan = p_plan, plan_until = p_until, updated_at = now() where id = p_id and (p_plan = 'basic' or owner is not null);
  if not found then raise exception 'First the owner has to be confirmed' using errcode = '22023'; end if;
end $$;

create or replace function public.admin_winery_state(p_open boolean, p_details text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.winery_state set open = p_open, details = p_details where one;
end $$;

-- the admin's detail view also shows the owner's plan (admin_winery_get returns every column of the table)

revoke all on function public.winery_plain(text), public.winery_plan_now(text, date), public.wineries_open(), public.winery_is_mine(text), public.winery_url(text),
  public.wineries_start(), public.wineries_browse(jsonb), public.winery_count(text, text), public.winery_open(text), public.winery_claim(jsonb), public.my_wineries(), public.my_winery_save(text, jsonb),
  public.admin_winery_claims(), public.admin_winery_claim_decide(uuid, boolean, jsonb), public.admin_winery_plan(text, text, date), public.admin_winery_state(boolean, text) from public, anon, authenticated;
grant execute on function public.wineries_start(), public.wineries_browse(jsonb), public.winery_count(text, text), public.winery_open(text) to anon, authenticated;
grant execute on function public.winery_is_mine(text), public.winery_claim(jsonb), public.my_wineries(), public.my_winery_save(text, jsonb),
  public.admin_winery_claims(), public.admin_winery_claim_decide(uuid, boolean, jsonb), public.admin_winery_plan(text, text, date), public.admin_winery_state(boolean, text) to authenticated;

-- photos: everybody may look, only the owner of a winery may add to or delete from its folder
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('wineries', 'wineries', true, 3145728, array['image/webp', 'image/jpeg', 'image/png']) on conflict (id) do nothing;
    create policy "winery owner adds photos" on storage.objects for insert to authenticated
      with check (bucket_id = 'wineries' and public.winery_is_mine((storage.foldername(name))[1]));
    create policy "winery owner sees own photos" on storage.objects for select to authenticated
      using (bucket_id = 'wineries' and public.winery_is_mine((storage.foldername(name))[1]));
    create policy "winery owner deletes photos" on storage.objects for delete to authenticated
      using (bucket_id = 'wineries' and public.winery_is_mine((storage.foldername(name))[1]));
  end if;
end $$;
