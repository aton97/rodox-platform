drop policy if exists "Instructors register own course assets" on public.course_assets;
drop policy if exists "Instructors delete own course assets" on public.course_assets;
drop policy if exists "Assigned instructors create assets" on public.course_assets;
drop policy if exists "Assigned instructors delete assets" on public.course_assets;

create policy "Assigned instructors register course assets" on public.course_assets for insert to authenticated with check (
  uploader_id=(select auth.uid()) and exists (
    select 1 from public.lessons l
    join public.cohorts ch on ch.course_id=l.course_id
    join public.cohort_instructors ci on ci.cohort_id=ch.id
    where l.id=course_assets.lesson_id and l.course_id=course_assets.course_id and ci.user_id=(select auth.uid())
  )
);
create policy "Assigned instructors delete own course assets" on public.course_assets for delete to authenticated using (
  (select private.is_admin()) or (uploader_id=(select auth.uid()) and exists (
    select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id
    where ch.course_id=course_assets.course_id and ci.user_id=(select auth.uid())
  ))
);

drop policy if exists "Instructors upload course files" on storage.objects;
drop policy if exists "Instructors delete course files" on storage.objects;
create policy "Assigned instructors upload course files" on storage.objects for insert to authenticated with check (
  bucket_id='course-assets' and exists (
    select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id
    where ch.course_id::text=(storage.foldername(name))[1] and ci.user_id=(select auth.uid())
  )
);
create policy "Assigned instructors delete course files" on storage.objects for delete to authenticated using (
  bucket_id='course-assets' and exists (
    select 1 from public.cohorts ch join public.cohort_instructors ci on ci.cohort_id=ch.id
    where ch.course_id::text=(storage.foldername(name))[1] and ci.user_id=(select auth.uid())
  )
);
