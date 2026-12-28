-- Wineries: the owner's register of every winery the atlas knows, and whether the winery has added its own profile.
-- Page: web/admin/wineries.html, next to the CRM. Nothing here is public: the table is closed to the browser and every
-- function checks public.is_admin().
--
-- The list itself comes from open sources (pipeline/wineries.py: Overture Maps places, OpenStreetMap, LWIN) as a file
-- that the owner loads on the page. Loading a newer file updates what the sources say and never touches what was
-- written here: profile, owner, outreach, notes, hidden.

create table if not exists public.wineries (
  id           text primary key check (char_length(id) <= 80),
  name         text not null check (char_length(name) between 1 and 200),
  country      text not null check (country ~ '^[A-Z]{2}$'),
  region       text check (char_length(region) <= 120),
  city         text check (char_length(city) <= 160),
  address      text check (char_length(address) <= 300),
  postcode     text check (char_length(postcode) <= 40),
  lat          double precision check (lat between -90 and 90),
  lon          double precision check (lon between -180 and 180),
  website      text check (char_length(website) <= 300),
  email        text check (char_length(email) <= 254),
  phone        text check (char_length(phone) <= 60),
  social       text check (char_length(social) <= 300),
  place_id     text check (char_length(place_id) <= 120),       -- the atlas place it lies in, or the nearest one
  place_name   text check (char_length(place_name) <= 200),
  place_km     real,                                             -- 0 when it lies inside the outline
  lwin_name    text check (char_length(lwin_name) <= 200),       -- the producer of this name in the LWIN list
  lwin_wines   integer,
  sources      text[] not null default '{}',
  quality      text not null default 'check' check (quality in ('sure', 'check')),
  -- what happens on the atlas; never changed by loading a file
  profile      text not null default 'none' check (profile in ('none', 'started', 'published')),
  profile_at   timestamptz,
  owner        uuid references auth.users (id) on delete set null,
  outreach     text not null default 'none' check (outreach in ('none', 'contacted', 'replied', 'talking', 'declined', 'no_contact')),
  contact_id   uuid references public.crm_contacts (id) on delete set null,
  notes        text check (char_length(notes) <= 8000),
  hidden       boolean not null default false,                   -- the winery asked not to be listed, or it is not a winery
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists wineries_country on public.wineries (country, name);
create index if not exists wineries_profile on public.wineries (profile) where profile <> 'none';
create index if not exists wineries_place on public.wineries (place_id);
create index if not exists wineries_owner on public.wineries (owner) where owner is not null;
create index if not exists wineries_contact on public.wineries (contact_id) where contact_id is not null;
alter table public.wineries enable row level security;
revoke all on public.wineries from anon, authenticated;

-- admin: load a piece of the file. Rows are arrays in the order of the columns below.
create or replace function public.admin_wineries_import(p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then raise exception 'send up to 2000 rows' using errcode = '22023'; end if;
  insert into public.wineries as w (id, name, country, region, city, address, postcode, lat, lon, website, email, phone, social,
                                    place_id, place_name, place_km, lwin_name, lwin_wines, sources, quality)
  select r ->> 0, r ->> 1, r ->> 2, r ->> 3, r ->> 4, r ->> 5, r ->> 6, (r ->> 7)::double precision, (r ->> 8)::double precision,
         r ->> 9, r ->> 10, r ->> 11, r ->> 12, r ->> 13, r ->> 14, (r ->> 15)::real, r ->> 16, (r ->> 17)::integer,
         string_to_array(coalesce(r ->> 18, ''), ','), r ->> 19
  from jsonb_array_elements(p_rows) r
  on conflict (id) do update set name = excluded.name, country = excluded.country, region = excluded.region, city = excluded.city,
    address = excluded.address, postcode = excluded.postcode, lat = excluded.lat, lon = excluded.lon, website = excluded.website,
    email = excluded.email, phone = excluded.phone, social = excluded.social, place_id = excluded.place_id, place_name = excluded.place_name,
    place_km = excluded.place_km, lwin_name = excluded.lwin_name, lwin_wines = excluded.lwin_wines, sources = excluded.sources,
    quality = case when w.quality = 'sure' then 'sure' else excluded.quality end, updated_at = now()
  where w.profile = 'none';   -- once a winery keeps its own profile, the open sources no longer overwrite it
  get diagnostics n = row_count;
  return n;
end $$;

-- admin: the numbers on top of the page and the countries for the filter
create or replace function public.admin_wineries_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select jsonb_build_object(
      'total', count(*) filter (where not hidden), 'sure', count(*) filter (where not hidden and quality = 'sure'),
      'started', count(*) filter (where profile = 'started'), 'published', count(*) filter (where profile = 'published'),
      'outreach', count(*) filter (where outreach <> 'none'), 'email', count(*) filter (where not hidden and email is not null),
      'hidden', count(*) filter (where hidden),
      'countries', (select coalesce(jsonb_agg(jsonb_build_array(c.country, c.n) order by c.n desc), '[]'::jsonb)
                    from (select country, count(*) n from public.wineries where not hidden group by 1) c))
    from public.wineries);
end $$;

-- admin: one page of the list
create or replace function public.admin_wineries_list(p jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(trim(p ->> 'q'), ''); pat text; v_sort text := coalesce(p ->> 'sort', 'name'); d text; res jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  pat := '%' || replace(replace(replace(coalesce(q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  if v_sort not in ('name', 'country', 'city', 'place_name', 'profile', 'outreach', 'lwin_wines', 'updated_at') then v_sort := 'name'; end if;
  d := case when p ->> 'dir' = 'desc' then 'desc' else 'asc' end;
  execute format($q$
    with f as (
      select w.* from public.wineries w
      where w.hidden = (coalesce($1 ->> 'show', '') = 'hidden')
        and ($2::text is null or w.name ilike $3 or w.city ilike $3 or w.place_name ilike $3 or w.website ilike $3 or w.email ilike $3 or w.notes ilike $3)
        and (nullif($1 ->> 'country', '') is null or w.country = $1 ->> 'country')
        and (nullif($1 ->> 'profile', '') is null or w.profile = $1 ->> 'profile')
        and (nullif($1 ->> 'quality', '') is null or w.quality = $1 ->> 'quality')
        and (nullif($1 ->> 'outreach', '') is null or w.outreach = $1 ->> 'outreach')
        and (nullif($1 ->> 'has', '') is null or case $1 ->> 'has' when 'email' then w.email is not null when 'website' then w.website is not null
             when 'wines' then w.lwin_wines > 0 when 'noweb' then w.website is null else true end))
    select jsonb_build_object('total', (select count(*) from f), 'rows', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id, name, country, region, city, website, email, phone, place_id, place_name, place_km, lwin_wines, sources, quality,
             profile, outreach, updated_at
      from f order by %I %s nulls last, name, id limit least(greatest(coalesce(($1 ->> 'limit')::int, 100), 1), 1000) offset greatest(coalesce(($1 ->> 'offset')::int, 0), 0)) x), '[]'::jsonb))
  $q$, v_sort, d) into res using p, q, pat;
  return res;
end $$;

create or replace function public.admin_winery_get(p_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select to_jsonb(w) || jsonb_build_object('owner_email', (select u.email from auth.users u where u.id = w.owner))
          from public.wineries w where w.id = p_id);
end $$;

-- admin: what the owner of the atlas writes down about a winery. 'contact' = true also makes it a contact in the CRM,
-- which writes countries by name ('country_name').
create or replace function public.admin_winery_save(p_id text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare w public.wineries; v_contact uuid; v_mail text;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into w from public.wineries where id = p_id for update;
  if not found then raise exception 'no such winery' using errcode = 'P0002'; end if;
  v_contact := w.contact_id;
  if (p ->> 'contact')::boolean is true and v_contact is null then
    v_mail := nullif(lower(trim(w.email)), '');
    select c.id into v_contact from public.crm_contacts c where v_mail is not null and c.email = v_mail;
    if v_contact is null then
      insert into public.crm_contacts (kind, name, country, city, website, email, status, source)
      values ('winery', w.name, coalesce(nullif(left(trim(p ->> 'country_name'), 80), ''), w.country), left(w.city, 120), w.website, v_mail, 'prospect', 'Winery list') returning id into v_contact;
    end if;
  end if;
  update public.wineries set outreach = coalesce(nullif(p ->> 'outreach', ''), outreach),
    notes = case when p ? 'notes' then nullif(trim(p ->> 'notes'), '') else notes end,
    hidden = coalesce((p ->> 'hidden')::boolean, hidden), quality = coalesce(nullif(p ->> 'quality', ''), quality),
    contact_id = v_contact, updated_at = now() where id = p_id;
end $$;

revoke all on function public.admin_wineries_import(jsonb), public.admin_wineries_stats(), public.admin_wineries_list(jsonb),
  public.admin_winery_get(text), public.admin_winery_save(text, jsonb) from public, anon;
grant execute on function public.admin_wineries_import(jsonb), public.admin_wineries_stats(), public.admin_wineries_list(jsonb),
  public.admin_winery_get(text), public.admin_winery_save(text, jsonb) to authenticated;
