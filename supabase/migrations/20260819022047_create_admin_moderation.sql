alter table public.profiles
  add column platform_role text not null default 'member'
  check (platform_role in ('member', 'admin'));

alter table public.courses
  add column moderation_status text not null default 'not_submitted'
    check (moderation_status in ('not_submitted', 'pending', 'approved', 'rejected')),
  add column moderation_note text not null default '',
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users(id) on delete set null;

create index courses_moderation_status_idx on public.courses(moderation_status);

create table public.moderation_events (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  admin_id uuid not null references auth.users(id) on delete restrict,
  decision text not null check (decision in ('approved', 'rejected')),
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index moderation_events_course_id_idx on public.moderation_events(course_id);
create index moderation_events_admin_id_idx on public.moderation_events(admin_id);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and platform_role = 'admin'
  );
$$;
revoke execute on function private.is_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

create or replace function public.claim_initial_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  lock table public.profiles in share row exclusive mode;
  if exists (select 1 from public.profiles where platform_role = 'admin') then return false; end if;
  update public.profiles set platform_role = 'admin', updated_at = now() where id = current_user_id;
  return found;
end;
$$;
revoke execute on function public.claim_initial_admin() from public, anon;
grant execute on function public.claim_initial_admin() to authenticated;

create or replace function public.submit_course_for_review(course_uuid uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.courses c
  set moderation_status = 'pending', moderation_note = '', reviewed_at = null, reviewed_by = null
  where c.id = course_uuid
    and c.instructor_id = auth.uid()
    and c.status = 'draft'
    and exists (select 1 from public.lessons l where l.course_id = c.id);
  return found;
end;
$$;
revoke execute on function public.submit_course_for_review(uuid) from public, anon;
grant execute on function public.submit_course_for_review(uuid) to authenticated;

create or replace function private.guard_course_moderation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.is_admin() and (
    new.status is distinct from old.status
    or new.moderation_status is distinct from old.moderation_status
    or new.moderation_note is distinct from old.moderation_note
    or new.reviewed_at is distinct from old.reviewed_at
    or new.reviewed_by is distinct from old.reviewed_by
  ) and not (
    old.status = 'draft' and new.status = old.status
    and old.moderation_status <> 'pending' and new.moderation_status = 'pending'
    and new.moderation_note = '' and new.reviewed_at is null and new.reviewed_by is null
    and new.instructor_id = auth.uid()
  ) then raise exception 'Only administrators may change moderation fields'; end if;
  return new;
end;
$$;
create trigger guard_course_moderation_before_update
before update on public.courses for each row execute function private.guard_course_moderation();

alter table public.moderation_events enable row level security;
revoke all on public.moderation_events from anon, authenticated;
grant select, insert on public.moderation_events to authenticated;

create policy "Admins read all profiles" on public.profiles
for select to authenticated using ((select private.is_admin()));
create policy "Admins read all courses" on public.courses
for select to authenticated using ((select private.is_admin()));
create policy "Admins update all courses" on public.courses
for update to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
create policy "Admins read all modules" on public.modules
for select to authenticated using ((select private.is_admin()));
create policy "Admins read all lessons" on public.lessons
for select to authenticated using ((select private.is_admin()));
create policy "Admins read all enrollments" on public.enrollments
for select to authenticated using ((select private.is_admin()));
create policy "Admins read moderation history" on public.moderation_events
for select to authenticated using ((select private.is_admin()));
create policy "Course owners read moderation history" on public.moderation_events
for select to authenticated using (
  exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
);
create policy "Admins create moderation history" on public.moderation_events
for insert to authenticated
with check ((select private.is_admin()) and admin_id = (select auth.uid()));

revoke update on public.profiles from authenticated;
grant update (full_name, updated_at) on public.profiles to authenticated;
