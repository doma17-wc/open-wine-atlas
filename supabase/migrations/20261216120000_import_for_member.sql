-- The atlas team loads a member's tasting notes for them, from the file the member sent (import dialog, web/import.js).
--
-- Only an admin can call these. They add notes and do nothing else: no reading of the member's notes, no changing, no
-- deleting. A note that is already there, or that the member deleted, is left as it is. Every note arrives private, also
-- when the file or the browser says otherwise: what becomes public is the member's own choice.

-- the account behind an email: is there one, how many notes does it hold, is its Passport public
create or replace function public.admin_import_member(p_email text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true,
    'notes', (select count(*) from public.atlas_items i where i.user_id = u and i.kind = 'tasting' and not i.deleted),
    'passport_public', coalesce((select p.is_public from public.profiles p where p.id = u), false));
end $$;

-- at most 200 notes a call; returns how many were added
create or replace function public.admin_import_tastings(p_email text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare u uuid; n integer;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'no account' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 200 then
    raise exception 'bad rows' using errcode = '22023'; end if;
  insert into public.atlas_items (user_id, kind, item_id, data, deleted)
  select u, 'tasting', r ->> 'at', r - 'public', false
    from jsonb_array_elements(p_rows) r
   where jsonb_typeof(r) = 'object' and char_length(r ->> 'at') between 1 and 120
     and char_length(coalesce(r ->> 'placeId', '')) between 1 and 120
  on conflict (user_id, kind, item_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.admin_import_member(text), public.admin_import_tastings(text, jsonb) from public, anon, authenticated;
grant execute on function public.admin_import_member(text), public.admin_import_tastings(text, jsonb) to authenticated;
