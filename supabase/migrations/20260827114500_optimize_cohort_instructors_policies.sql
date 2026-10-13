drop policy if exists "Admins manage cohort instructors" on public.cohort_instructors;
drop policy if exists "Instructors read own group assignments" on public.cohort_instructors;
drop policy if exists "Students read instructors in their groups" on public.cohort_instructors;

create policy "Authorized users read cohort instructors"
on public.cohort_instructors
for select
to authenticated
using (
  (select private.is_admin())
  or user_id = (select auth.uid())
  or exists (
    select 1
    from public.cohort_memberships membership
    where membership.cohort_id = cohort_instructors.cohort_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  )
);

create policy "Admins insert cohort instructors"
on public.cohort_instructors for insert to authenticated
with check ((select private.is_admin()));

create policy "Admins update cohort instructors"
on public.cohort_instructors for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "Admins delete cohort instructors"
on public.cohort_instructors for delete to authenticated
using ((select private.is_admin()));
