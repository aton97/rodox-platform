create or replace function private.can_instructor_read_student_profile(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohort_memberships as membership
    join public.cohort_instructors as instructor
      on instructor.cohort_id = membership.cohort_id
    where membership.user_id = target_profile_id
      and membership.status = 'active'
      and instructor.user_id = (select auth.uid())
  );
$$;

revoke all on function private.can_instructor_read_student_profile(uuid) from public;
revoke all on function private.can_instructor_read_student_profile(uuid) from anon;
grant execute on function private.can_instructor_read_student_profile(uuid) to authenticated;

drop policy if exists "Assigned instructors read enrolled student profiles" on public.profiles;

create policy "Assigned instructors read enrolled student profiles"
on public.profiles
for select
to authenticated
using ((select private.can_instructor_read_student_profile(profiles.id)));
