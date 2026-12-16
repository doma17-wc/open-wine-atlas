-- Shared tasting notes up to 6,000 characters (they were cut at 3,000), and a flawed bottle is named as one.
-- The journal keeps the same limit (NOTE_MAX in web/index.src.html). Notes already shared are not changed: the full text
-- is in atlas_items, only the public view was cut.
create or replace function public.public_tasting_json(i public.atlas_items, p public.profiles)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', i.item_id,
    'handle', p.handle,
    'name', p.display_name,
    'place_id', left(i.data ->> 'placeId', 120),
    'place', left(i.data ->> 'place', 140),
    'country', left(i.data ->> 'country', 4),
    'wine', left(i.data ->> 'wine', 140),
    'vintage', case when (i.data ->> 'vintage') ~ '^\d{4}$' then (i.data ->> 'vintage')::int end,
    'score', case when (i.data ->> 'score') ~ '^\d{2,3}$' and (i.data ->> 'score')::int between 50 and 100 then (i.data ->> 'score')::int end,
    'date', case when (i.data ->> 'date') ~ '^\d{4}-\d{2}-\d{2}$' then i.data ->> 'date' end,
    'note', left(i.data ->> 'note', 6000),
    'lwin', case when (i.data ->> 'lwin') ~ '^\d{7}$' then i.data ->> 'lwin' end,
    'flawed', case when (i.data ->> 'flawed') = 'true' then true end,
    'venue', left(i.data #>> '{tastedAt,venue}', 80),
    'city', left(i.data #>> '{tastedAt,city}', 80),
    'city_cc', left(i.data #>> '{tastedAt,cc}', 2),
    'city_lat', case when (i.data #>> '{tastedAt,lat}') ~ '^-?\d{1,2}(\.\d+)?$' then round((i.data #>> '{tastedAt,lat}')::numeric, 2) end,
    'city_lon', case when (i.data #>> '{tastedAt,lon}') ~ '^-?\d{1,3}(\.\d+)?$' then round((i.data #>> '{tastedAt,lon}')::numeric, 2) end,
    'lat', case when (i.data ->> 'lat') ~ '^-?\d{1,2}(\.\d+)?$' then round((i.data ->> 'lat')::numeric, 3) end,
    'lon', case when (i.data ->> 'lon') ~ '^-?\d{1,3}(\.\d+)?$' then round((i.data ->> 'lon')::numeric, 3) end
  ));
$$;
