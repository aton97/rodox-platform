-- Assigned instructors need the student's display name for nominal attendance.
create policy "Assigned instructors read enrolled student profiles"
on public.profiles
for select
to authenticated
using (
  exists (
    select 1
    from public.cohort_memberships membership
    where membership.user_id = profiles.id
      and membership.status = 'active'
      and (select private.is_assigned_cohort_instructor(membership.cohort_id))
  )
);
