create or replace function private.is_active_course_member(requested_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohort_memberships membership
    join public.cohorts cohort on cohort.id = membership.cohort_id
    where cohort.course_id = requested_course_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and cohort.status in ('open', 'in_progress', 'completed')
  );
$$;

revoke all on function private.is_active_course_member(uuid) from public, anon, authenticated;
grant execute on function private.is_active_course_member(uuid) to authenticated;

create policy "Active members read assigned courses"
on public.courses for select to authenticated
using ((select private.is_active_course_member(id)));

create policy "Active members read assigned cohorts"
on public.cohorts for select to authenticated
using ((select private.is_active_cohort_member(id)));

create policy "Active members read assigned modules"
on public.modules for select to authenticated
using ((select private.is_active_course_member(course_id)));

create policy "Active members read assigned lessons"
on public.lessons for select to authenticated
using ((select private.is_active_course_member(course_id)));

create policy "Active members read assigned course assets"
on public.course_assets for select to authenticated
using ((select private.is_active_course_member(course_id)));
