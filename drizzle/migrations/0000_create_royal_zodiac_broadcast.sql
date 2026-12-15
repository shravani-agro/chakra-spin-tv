create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create index user_roles_user_id_idx on public.user_roles (user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users can read their own roles"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()));

create or replace function public.grant_first_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('royal-zodiac-first-admin'));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end;
$$;
revoke execute on function public.grant_first_admin() from public, anon;
create trigger on_auth_user_created_first_admin
after insert on auth.users
for each row execute function public.grant_first_admin();

create or replace function public.has_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where role = 'admin')
$$;
revoke execute on function public.has_admin() from public;
grant execute on function public.has_admin() to anon, authenticated, service_role;

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  starts_at timestamptz not null unique,
  status text not null default 'pending' check (status in ('pending', 'published')),
  official_patti text,
  official_ank text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  constraint official_patti_format check (official_patti is null or official_patti ~ '^[0-9]{3}$'),
  constraint official_ank_format check (official_ank is null or official_ank ~ '^[0-9]$'),
  constraint official_ank_mapping check (
    official_patti is null or official_ank = ((substring(official_patti from 1 for 1)::int + substring(official_patti from 2 for 1)::int + substring(official_patti from 3 for 1)::int) % 10)::text
  ),
  constraint publication_consistency check (
    (status = 'pending' and official_patti is null and official_ank is null and published_at is null)
    or (status = 'published' and official_patti is not null and official_ank is not null and published_at is not null)
  )
);
grant select on public.sessions to anon, authenticated;
grant insert, update on public.sessions to authenticated;
grant all on public.sessions to service_role;
alter table public.sessions enable row level security;
create index sessions_starts_at_desc_idx on public.sessions (starts_at desc);
create index sessions_status_starts_at_idx on public.sessions (status, starts_at desc);

create policy "Anyone can watch sessions"
on public.sessions for select to anon
using (true);
create policy "Signed-in viewers can watch sessions"
on public.sessions for select to authenticated
using (true);
create policy "Admins can create sessions"
on public.sessions for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can manage pending sessions"
on public.sessions for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.protect_published_result()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'published' then
      raise exception 'Published results are immutable';
    end if;
    return old;
  end if;
  if old.status = 'published' then
    raise exception 'Published results are immutable';
  end if;
  return new;
end;
$$;
create trigger protect_published_sessions
before update or delete on public.sessions
for each row execute function public.protect_published_result();

create table public.result_activity (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions(id) on delete restrict not null,
  actor_id uuid not null,
  patti text not null,
  ank text not null,
  published_at timestamptz not null default now()
);
grant select, insert on public.result_activity to authenticated;
grant all on public.result_activity to service_role;
alter table public.result_activity enable row level security;
create index result_activity_session_id_idx on public.result_activity (session_id);
create index result_activity_actor_id_idx on public.result_activity (actor_id, published_at desc);
create policy "Admins can read publication activity"
on public.result_activity for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can record publication activity"
on public.result_activity for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')) and actor_id = (select auth.uid()));

create table public.display_settings (
  id smallint primary key default 1 check (id = 1),
  brand_name text not null default 'ROYAL ZODIAC',
  chakra_url text,
  animation_speed integer not null default 3 check (animation_speed between 1 and 5),
  sound_enabled boolean not null default false,
  theme text not null default 'royal-crimson' check (theme in ('royal-crimson', 'champagne-ivory', 'deep-burgundy')),
  countdown_seconds integer not null default 300 check (countdown_seconds between 60 and 900),
  youtube_url text,
  video_enabled boolean not null default false,
  video_duration_seconds integer not null default 60 check (video_duration_seconds between 10 and 3600),
  demo_running boolean not null default false,
  demo_started_at timestamptz,
  demo_remaining_seconds integer not null default 300 check (demo_remaining_seconds between 0 and 900),
  updated_at timestamptz not null default now()
);
grant select on public.display_settings to anon, authenticated;
grant update on public.display_settings to authenticated;
grant all on public.display_settings to service_role;
alter table public.display_settings enable row level security;
create policy "Anyone can read display settings"
on public.display_settings for select to anon
using (true);
create policy "Signed-in viewers can read display settings"
on public.display_settings for select to authenticated
using (true);
create policy "Admins can update display settings"
on public.display_settings for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

insert into public.display_settings (id) values (1);

with bounds as (
  select date_trunc('hour', now() at time zone 'Asia/Kolkata') as local_hour
), hourly as (
  select local_hour + (n * interval '1 hour') as local_start
  from bounds, generate_series(0, 2) as n
)
insert into public.sessions (session_date, starts_at)
select local_start::date, (local_start at time zone 'Asia/Kolkata')
from hourly
on conflict (starts_at) do nothing;

create policy "Public can view broadcast artwork"
on storage.objects for select to anon, authenticated
using (bucket_id = 'broadcast-assets');
create policy "Admins can upload broadcast artwork"
on storage.objects for insert to authenticated
with check (bucket_id = 'broadcast-assets' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update broadcast artwork"
on storage.objects for update to authenticated
using (bucket_id = 'broadcast-assets' and (select public.has_role((select auth.uid()), 'admin')))
with check (bucket_id = 'broadcast-assets' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete broadcast artwork"
on storage.objects for delete to authenticated
using (bucket_id = 'broadcast-assets' and (select public.has_role((select auth.uid()), 'admin')));
