-- The public page of tasting notes (/notes, web/notes.js): every note members published, in one place, with a search.
--
-- Nothing new becomes public. It reads the notes that the place pages, the Passports and the forum already show, with
-- the same rules: published by the member, public Passport, not hidden, author not blocked by the team or by the reader.

-- lower case and without accents, so "chateau" finds "Château"
create or replace function public.notes_fold(p text)
returns text language sql immutable set search_path = '' as $$
  select translate(lower(coalesce(p, '')), 'àáâãäåçèéêëìíîïñòóôõöøùúûüýÿčćđěłńňřśšťůźżžőűășț’', 'aaaaaaceeeeiiiinoooooouuuuyyccdelnnrsstuzzzouast''');
$$;

-- p_q      words found in the wine, the vintage, the place or the member's name; all of them must be there
-- p_wine   one wine: its LWIN number (7 digits), else its name as written
-- p_country two letters
-- p_sort   'new' (latest first, at most 3 notes per member before the next member's turn, so that somebody who publishes
--          a whole cellar at once does not fill the page) or 'top' (highest score first)
create or replace function public.public_notes(p_q text default null, p_wine text default null, p_country text default null,
                                               p_sort text default 'new', p_limit integer default 20, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  off integer := least(greatest(coalesce(p_offset, 0), 0), 100000);
  words text[] := (array(select w from regexp_split_to_table(left(public.notes_fold(btrim(p_q)), 100), '\s+') w where w <> ''))[1:8];
  v_wine text := nullif(btrim(left(p_wine, 200)), '');
  v_cc text := nullif(upper(btrim(left(p_country, 4))), '');
  out jsonb;
begin
  with pub as (
    select i.user_id, i.item_id, i.updated_at as u, i.data ->> 'country' as cc,
           case when (i.data ->> 'date') ~ '^\d{4}-\d{2}-\d{2}$' then i.data ->> 'date' end as d,
           case when (i.data ->> 'score') ~ '^\d{2,3}$' and (i.data ->> 'score')::int between 50 and 100 then (i.data ->> 'score')::int end as score
      from public.atlas_items i join public.profiles p on p.id = i.user_id
     where i.kind = 'tasting' and not i.deleted and (i.data ->> 'public') = 'true' and p.is_public
       and not exists (select 1 from public.moderation_blocks b where b.user_id = i.user_id)
       and not exists (select 1 from public.moderation_hidden h where h.user_id = i.user_id and h.item_id = i.item_id)
       and not exists (select 1 from public.member_blocks mb where mb.blocker = auth.uid() and mb.blocked = i.user_id)
       and (v_wine is null or case when v_wine ~ '^\d{7}$' then (i.data ->> 'lwin') = v_wine
                                 else public.notes_fold(btrim(i.data ->> 'wine')) = public.notes_fold(v_wine) end)
       and (cardinality(words) = 0 or not exists (select 1 from unnest(words) w where position(w in
             public.notes_fold(concat_ws(' ', i.data ->> 'wine', i.data ->> 'vintage', i.data ->> 'place', p.display_name, p.handle))) = 0))),
  sel as (select * from pub where v_cc is null or pub.cc = v_cc),
  ranked as (select s.*, (row_number() over (partition by s.user_id order by s.u desc, s.d desc nulls last, s.item_id) - 1) / 3 as turn from sel s),
  page as (
    select r.*, row_number() over (order by
        case when p_sort = 'top' then -coalesce(r.score, 0) end,
        case when p_sort = 'top' then null else r.turn end,
        case when p_sort = 'top' then null else r.u end desc nulls last,
        r.d desc nulls last, r.user_id, r.item_id) as n
      from ranked r
     order by n limit lim offset off)
  select jsonb_build_object(
    'total', (select count(*) from sel),
    'members', (select count(distinct user_id) from sel),
    'countries', coalesce((select jsonb_agg(jsonb_build_array(c.cc, c.n) order by c.n desc, c.cc) from (select pub.cc, count(*) as n from pub where pub.cc is not null group by pub.cc) c), '[]'::jsonb),
    'notes', coalesce((select jsonb_agg(public.public_tasting_json(i, p) order by g.n)
        from page g join public.atlas_items i on i.user_id = g.user_id and i.kind = 'tasting' and i.item_id = g.item_id
        join public.profiles p on p.id = g.user_id), '[]'::jsonb)
  ) into out;
  return out;
end $$;

revoke all on function public.notes_fold(text), public.public_notes(text, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.public_notes(text, text, text, text, integer, integer) to anon, authenticated;
