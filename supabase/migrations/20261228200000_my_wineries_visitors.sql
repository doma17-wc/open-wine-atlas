-- /my-winery also has to answer somebody who is not signed in: it only learns that, and whether the wineries are open.
create or replace function public.my_wineries() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return jsonb_build_object('signed_in', false, 'open', public.wineries_open()); end if;
  return jsonb_build_object('signed_in', true, 'open', public.wineries_open(),
    'claims', (select coalesce(jsonb_agg(jsonb_build_object('name', c.winery_name, 'status', c.status, 'at', c.created_at) order by c.created_at desc), '[]'::jsonb)
               from public.winery_claims c where c.user_id = auth.uid() and c.status <> 'approved'),
    'wineries', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'country', w.country, 'place', w.place_name, 'city', w.city, 'address', w.address, 'postcode', w.postcode,
        'website', w.website, 'phone', w.phone, 'social', w.social, 'profile', w.profile, 'plan', public.winery_plan_now(w.plan, w.plan_until), 'plan_until', w.plan_until,
        'page', (select to_jsonb(g) - 'winery_id' from public.winery_pages g where g.winery_id = w.id),
        'counts', (select coalesce(jsonb_agg(jsonb_build_array(n.day, n.what, n.n) order by n.day), '[]'::jsonb) from public.winery_counts n where n.winery_id = w.id and n.day > current_date - 30)) order by w.name), '[]'::jsonb)
      from public.wineries w where w.owner = auth.uid() and not w.hidden));
end $$;
grant execute on function public.my_wineries() to anon;
