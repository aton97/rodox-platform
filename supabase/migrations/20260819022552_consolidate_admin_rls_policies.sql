drop policy "Admins read all profiles" on public.profiles;
drop policy "Users read own profile" on public.profiles;
create policy "Users read permitted profiles" on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select private.is_admin()));

drop policy "Admins read all courses" on public.courses;
drop policy "Users read published or owned courses" on public.courses;
create policy "Users read permitted courses" on public.courses for select to authenticated
using (status = 'published' or instructor_id = (select auth.uid()) or (select private.is_admin()));

drop policy "Admins update all courses" on public.courses;
drop policy "Instructors update own courses" on public.courses;
create policy "Users update permitted courses" on public.courses for update to authenticated
using (instructor_id = (select auth.uid()) or (select private.is_admin()))
with check (instructor_id = (select auth.uid()) or (select private.is_admin()));

drop policy "Admins read all modules" on public.modules;
drop policy "Users read accessible modules" on public.modules;
create policy "Users read permitted modules" on public.modules for select to authenticated
using (
  (select private.is_admin()) or exists (
    select 1 from public.courses c
    where c.id = modules.course_id and (c.status = 'published' or c.instructor_id = (select auth.uid()))
  )
);

drop policy "Admins read all lessons" on public.lessons;
drop policy "Users read accessible lessons" on public.lessons;
create policy "Users read permitted lessons" on public.lessons for select to authenticated
using (
  (select private.is_admin())
  or exists (select 1 from public.courses c where c.id = lessons.course_id and c.instructor_id = (select auth.uid()))
  or is_preview
  or exists (select 1 from public.enrollments e where e.course_id = lessons.course_id and e.user_id = (select auth.uid()))
);

drop policy "Admins read all enrollments" on public.enrollments;
drop policy "Users read own enrollments" on public.enrollments;
create policy "Users read permitted enrollments" on public.enrollments for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy "Admins read moderation history" on public.moderation_events;
drop policy "Course owners read moderation history" on public.moderation_events;
create policy "Users read permitted moderation history" on public.moderation_events for select to authenticated
using (
  (select private.is_admin()) or exists (
    select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())
  )
);
