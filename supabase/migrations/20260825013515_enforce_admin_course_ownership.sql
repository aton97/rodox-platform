-- Course lifecycle belongs to administrators. Instructors only manage the
-- learning resources, recordings and announcements of assigned courses.

alter table public.profiles drop constraint if exists profiles_platform_role_check;
alter table public.profiles add constraint profiles_platform_role_check
  check (platform_role in ('member', 'instructor', 'admin'));

create policy "Admins update user roles" on public.profiles for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "Instructors create own courses" on public.courses;
drop policy if exists "Users update permitted courses" on public.courses;
drop policy if exists "Instructors delete own courses" on public.courses;
create policy "Admins create courses" on public.courses for insert to authenticated
with check ((select private.is_admin()));
create policy "Admins update courses" on public.courses for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete courses" on public.courses for delete to authenticated
using ((select private.is_admin()));

drop policy if exists "Instructors create modules in own courses" on public.modules;
drop policy if exists "Instructors update modules in own courses" on public.modules;
drop policy if exists "Instructors delete modules in own courses" on public.modules;
create policy "Admins create modules" on public.modules for insert to authenticated
with check ((select private.is_admin()));
create policy "Admins update modules" on public.modules for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete modules" on public.modules for delete to authenticated
using ((select private.is_admin()));

drop policy if exists "Instructors create lessons in own courses" on public.lessons;
drop policy if exists "Instructors update lessons in own courses" on public.lessons;
drop policy if exists "Instructors delete lessons in own courses" on public.lessons;
create policy "Admins create lessons" on public.lessons for insert to authenticated
with check ((select private.is_admin()));
create policy "Admins update lessons" on public.lessons for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete lessons" on public.lessons for delete to authenticated
using ((select private.is_admin()));

drop policy if exists "Instructors create cohorts" on public.cohorts;
drop policy if exists "Instructors update cohorts" on public.cohorts;
drop policy if exists "Instructors delete draft cohorts" on public.cohorts;
create policy "Admins create cohorts" on public.cohorts for insert to authenticated
with check ((select private.is_admin()));
create policy "Admins update cohorts" on public.cohorts for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete cohorts" on public.cohorts for delete to authenticated
using ((select private.is_admin()));

drop policy if exists "Instructors create live sessions" on public.live_sessions;
drop policy if exists "Instructors update live sessions" on public.live_sessions;
drop policy if exists "Instructors delete live sessions" on public.live_sessions;
create policy "Admins create live sessions" on public.live_sessions for insert to authenticated
with check ((select private.is_admin()));
create policy "Admins update live sessions" on public.live_sessions for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete live sessions" on public.live_sessions for delete to authenticated
using ((select private.is_admin()));
