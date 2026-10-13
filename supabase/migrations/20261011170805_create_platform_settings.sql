create table public.platform_settings (
  id text primary key default 'default' check (id = 'default'),
  institution_name text not null default 'RODOx',
  institution_email text not null default '',
  institution_phone text not null default '',
  institution_address text not null default '',
  timezone text not null default 'America/Lima',
  locale text not null default 'es-PE',
  default_group_capacity integer not null default 20 check (default_group_capacity between 1 and 500),
  default_class_duration_minutes integer not null default 120 check (default_class_duration_minutes between 15 and 480),
  minimum_attendance_percent integer not null default 70 check (minimum_attendance_percent between 0 and 100),
  passing_grade numeric(5,2) not null default 11 check (passing_grade between 0 and 20),
  allow_late_submissions boolean not null default false,
  notify_new_enrollment boolean not null default true,
  notify_class_changes boolean not null default true,
  notify_pending_submissions boolean not null default true,
  notify_certificate_issued boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

alter table public.platform_settings enable row level security;

create policy "Admins read platform settings"
on public.platform_settings for select to authenticated
using ((select private.is_admin()));

create policy "Admins update platform settings"
on public.platform_settings for update to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

revoke all on public.platform_settings from public, anon;
grant select, update on public.platform_settings to authenticated;

insert into public.platform_settings (id) values ('default')
on conflict (id) do nothing;
