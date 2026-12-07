-- Why a member is here: studying for a wine exam, working in wine, or for the passion of it. More than one can be
-- true (a sommelier preparing a diploma), so it is a small set, not one choice. A member who works in wine can also
-- say in which role. Both are private: the Passport does not show them, and they only order the tools of My atlas
-- and tell the atlas team who the atlas is used by.
--
-- `level` stays: the Passport and the forum read it. The page keeps it in step with the answers given here.

alter table public.profiles add column if not exists purposes text[] not null default '{}';
alter table public.profiles add column if not exists work_role text;
-- when the question was answered or put aside, so it is asked once
alter table public.profiles add column if not exists purposes_at timestamptz;

alter table public.profiles drop constraint if exists profiles_purposes_known;
alter table public.profiles add constraint profiles_purposes_known
  check (purposes <@ array['study', 'work', 'passion']::text[] and cardinality(purposes) <= 3);
alter table public.profiles drop constraint if exists profiles_work_role_known;
alter table public.profiles add constraint profiles_work_role_known
  check (work_role is null or work_role in ('sommelier', 'buyer', 'retail', 'winemaker', 'educator', 'writer', 'other'));

-- ---------- admin: how many members gave each reason and each role, and how many were never asked
create or replace function public.admin_purposes()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'answered', (select count(*) from public.profiles where cardinality(purposes) > 0),
    'not_answered', (select count(*) from public.profiles where cardinality(purposes) = 0),
    'purposes', coalesce((select jsonb_object_agg(p, n) from (
        select p, count(*) n from public.profiles, unnest(purposes) p group by 1) x), '{}'::jsonb),
    -- the same answers as groups that do not overlap
    'groups', coalesce((select jsonb_object_agg(g, n) from (
        select case when purposes @> array['study', 'work'] then 'study_work'
                    when purposes @> array['work'] then 'work'
                    when purposes @> array['study'] then 'study'
                    else 'passion' end g, count(*) n
          from public.profiles where cardinality(purposes) > 0 group by 1) x), '{}'::jsonb),
    'roles', coalesce((select jsonb_object_agg(r, n) from (
        select coalesce(work_role, 'not set') r, count(*) n from public.profiles
         where purposes @> array['work'] group by 1) x), '{}'::jsonb));
end $$;

revoke all on function public.admin_purposes() from public, anon;
grant execute on function public.admin_purposes() to authenticated;
