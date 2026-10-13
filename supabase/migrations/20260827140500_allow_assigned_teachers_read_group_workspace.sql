create policy "Assigned instructors read cohorts" on public.cohorts for select to authenticated using (
  exists (select 1 from public.cohort_instructors ci where ci.cohort_id=cohorts.id and ci.user_id=(select auth.uid()))
);
create policy "Assigned instructors read live sessions" on public.live_sessions for select to authenticated using (
  exists (select 1 from public.cohort_instructors ci where ci.cohort_id=live_sessions.cohort_id and ci.user_id=(select auth.uid()))
);
create policy "Assigned instructors read memberships" on public.cohort_memberships for select to authenticated using (
  exists (select 1 from public.cohort_instructors ci where ci.cohort_id=cohort_memberships.cohort_id and ci.user_id=(select auth.uid()))
);
