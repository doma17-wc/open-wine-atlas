-- The Atlas Letter: an account receives it only after ticking the box. `newsletter_at` keeps the time of the
-- last choice, as the record of consent (or of its withdrawal). Founding Members gave their consent with the
-- spot (founding_waitlist.consent_version) and are not touched here.
alter table public.profiles
  add column if not exists newsletter    boolean not null default false,
  add column if not exists newsletter_at timestamptz;

create index if not exists profiles_newsletter on public.profiles (id) where newsletter;
