create or replace function private.is_assigned_cohort_instructor(requested_cohort_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohort_instructors ci
    where ci.cohort_id = requested_cohort_id
      and ci.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_active_cohort_member(requested_cohort_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohort_memberships membership
    where membership.cohort_id = requested_cohort_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  );
$$;

revoke all on function private.is_assigned_cohort_instructor(uuid) from public, anon, authenticated;
revoke all on function private.is_active_cohort_member(uuid) from public, anon, authenticated;
grant execute on function private.is_assigned_cohort_instructor(uuid) to authenticated;
grant execute on function private.is_active_cohort_member(uuid) to authenticated;

drop policy if exists "Assigned instructors read memberships" on public.cohort_memberships;
create policy "Assigned instructors read memberships"
on public.cohort_memberships for select to authenticated
using ((select private.is_assigned_cohort_instructor(cohort_id)));

drop policy if exists "Users read permitted cohort memberships" on public.cohort_memberships;
create policy "Users read permitted cohort memberships"
on public.cohort_memberships for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
  or (select private.is_assigned_cohort_instructor(cohort_id))
);

drop policy if exists "Assigned instructors read cohorts" on public.cohorts;
create policy "Assigned instructors read cohorts"
on public.cohorts for select to authenticated
using ((select private.is_assigned_cohort_instructor(id)));

drop policy if exists "Authorized users read cohort instructors" on public.cohort_instructors;
create policy "Authorized users read cohort instructors"
on public.cohort_instructors for select to authenticated
using (
  (select private.is_admin())
  or user_id = (select auth.uid())
  or (select private.is_active_cohort_member(cohort_id))
);
