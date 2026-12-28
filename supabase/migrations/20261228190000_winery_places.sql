-- A winery in La Morra is also a Barolo winery: the search looks at every place around it, not only the smallest.
-- Row 20 of the winery file (pipeline/wineries.py) holds those names.
alter table public.wineries add column if not exists around text check (char_length(around) <= 400);
alter table public.wineries drop column if exists look;
alter table public.wineries add column look text generated always as
  (public.winery_plain(name) || ' ' || public.winery_plain(city) || ' ' || public.winery_plain(place_name) || ' ' || public.winery_plain(around)) stored;

create or replace function public.admin_wineries_import(p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then raise exception 'send up to 2000 rows' using errcode = '22023'; end if;
  insert into public.wineries as w (id, name, country, region, city, address, postcode, lat, lon, website, email, phone, social,
                                    place_id, place_name, place_km, lwin_name, lwin_wines, sources, quality, around)
  select r ->> 0, r ->> 1, r ->> 2, r ->> 3, r ->> 4, r ->> 5, r ->> 6, (r ->> 7)::double precision, (r ->> 8)::double precision,
         r ->> 9, r ->> 10, r ->> 11, r ->> 12, r ->> 13, r ->> 14, (r ->> 15)::real, r ->> 16, (r ->> 17)::integer,
         string_to_array(coalesce(r ->> 18, ''), ','), r ->> 19, r ->> 20
  from jsonb_array_elements(p_rows) r
  on conflict (id) do update set name = excluded.name, country = excluded.country, region = excluded.region, city = excluded.city,
    address = excluded.address, postcode = excluded.postcode, lat = excluded.lat, lon = excluded.lon, website = excluded.website,
    email = excluded.email, phone = excluded.phone, social = excluded.social, place_id = excluded.place_id, place_name = excluded.place_name,
    place_km = excluded.place_km, lwin_name = excluded.lwin_name, lwin_wines = excluded.lwin_wines, sources = excluded.sources, around = excluded.around,
    quality = case when w.quality = 'sure' then 'sure' else excluded.quality end, updated_at = now()
  where w.profile = 'none';   -- once a winery keeps its own profile, the open sources no longer overwrite it
  get diagnostics n = row_count;
  return n;
end $$;
