create policy "Assigned instructors read courses" on public.courses for select to authenticated using (
  exists (select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id where ch.course_id=courses.id and ci.user_id=(select auth.uid()))
);
create policy "Assigned instructors read modules" on public.modules for select to authenticated using (
  exists (select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id where ch.course_id=modules.course_id and ci.user_id=(select auth.uid()))
);
create policy "Assigned instructors read lessons" on public.lessons for select to authenticated using (
  exists (select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id where ch.course_id=lessons.course_id and ci.user_id=(select auth.uid()))
);
create policy "Assigned instructors read course assets" on public.course_assets for select to authenticated using (
  exists (select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id where ch.course_id=course_assets.course_id and ci.user_id=(select auth.uid()))
);
