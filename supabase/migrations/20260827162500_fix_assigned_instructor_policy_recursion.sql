create or replace function private.is_assigned_course_instructor(requested_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohorts ch
    join public.cohort_instructors ci on ci.cohort_id = ch.id
    where ch.course_id = requested_course_id
      and ci.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_assigned_course_instructor(uuid) from public, anon, authenticated;
grant execute on function private.is_assigned_course_instructor(uuid) to authenticated;

drop policy if exists "Assigned instructors read courses" on public.courses;
create policy "Assigned instructors read courses"
on public.courses for select to authenticated
using ((select private.is_assigned_course_instructor(id)));

drop policy if exists "Assigned instructors read modules" on public.modules;
create policy "Assigned instructors read modules"
on public.modules for select to authenticated
using ((select private.is_assigned_course_instructor(course_id)));

drop policy if exists "Assigned instructors read lessons" on public.lessons;
create policy "Assigned instructors read lessons"
on public.lessons for select to authenticated
using ((select private.is_assigned_course_instructor(course_id)));

drop policy if exists "Assigned instructors read course assets" on public.course_assets;
create policy "Assigned instructors read course assets"
on public.course_assets for select to authenticated
using ((select private.is_assigned_course_instructor(course_id)));
