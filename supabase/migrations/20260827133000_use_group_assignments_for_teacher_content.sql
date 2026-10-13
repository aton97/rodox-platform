drop policy if exists "Users read permitted recordings" on public.course_recordings;
drop policy if exists "Instructors create recordings" on public.course_recordings;
drop policy if exists "Instructors update recordings" on public.course_recordings;
drop policy if exists "Instructors delete recordings" on public.course_recordings;
drop policy if exists "Users read permitted announcements" on public.course_announcements;
drop policy if exists "Instructors create announcements" on public.course_announcements;
drop policy if exists "Instructors update announcements" on public.course_announcements;
drop policy if exists "Instructors delete announcements" on public.course_announcements;

create policy "Users read permitted recordings" on public.course_recordings for select to authenticated using (
  (select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_recordings.cohort_id and ci.user_id=(select auth.uid())) or exists (select 1 from public.cohort_memberships cm where cm.cohort_id=course_recordings.cohort_id and cm.user_id=(select auth.uid()) and cm.status='active')
);
create policy "Assigned instructors create recordings" on public.course_recordings for insert to authenticated with check (
  (select private.is_admin()) or exists (select 1 from public.cohort_instructors ci join public.cohorts ch on ch.id=ci.cohort_id where ci.cohort_id=course_recordings.cohort_id and ci.user_id=(select auth.uid()) and ch.course_id=course_recordings.course_id)
);
create policy "Assigned instructors update recordings" on public.course_recordings for update to authenticated using ((select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_recordings.cohort_id and ci.user_id=(select auth.uid()))) with check ((select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_recordings.cohort_id and ci.user_id=(select auth.uid())));
create policy "Assigned instructors delete recordings" on public.course_recordings for delete to authenticated using ((select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_recordings.cohort_id and ci.user_id=(select auth.uid())));

create policy "Users read permitted announcements" on public.course_announcements for select to authenticated using (
  (select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_announcements.cohort_id and ci.user_id=(select auth.uid())) or exists (select 1 from public.cohort_memberships cm where cm.cohort_id=course_announcements.cohort_id and cm.user_id=(select auth.uid()) and cm.status='active')
);
create policy "Assigned instructors create announcements" on public.course_announcements for insert to authenticated with check (
  (select private.is_admin()) or exists (select 1 from public.cohort_instructors ci join public.cohorts ch on ch.id=ci.cohort_id where ci.cohort_id=course_announcements.cohort_id and ci.user_id=(select auth.uid()) and ch.course_id=course_announcements.course_id)
);
create policy "Assigned instructors update announcements" on public.course_announcements for update to authenticated using ((select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_announcements.cohort_id and ci.user_id=(select auth.uid()))) with check ((select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_announcements.cohort_id and ci.user_id=(select auth.uid())));
create policy "Assigned instructors delete announcements" on public.course_announcements for delete to authenticated using ((select private.is_admin()) or exists (select 1 from public.cohort_instructors ci where ci.cohort_id=course_announcements.cohort_id and ci.user_id=(select auth.uid())));

drop policy if exists "Instructors create assets" on public.course_assets;
drop policy if exists "Instructors delete assets" on public.course_assets;
create policy "Assigned instructors create assets" on public.course_assets for insert to authenticated with check (
  (select private.is_admin()) or (uploader_id=(select auth.uid()) and exists (select 1 from public.cohort_instructors ci join public.cohorts ch on ch.id=ci.cohort_id where ci.user_id=(select auth.uid()) and ch.course_id=course_assets.course_id))
);
create policy "Assigned instructors delete assets" on public.course_assets for delete to authenticated using (
  (select private.is_admin()) or (uploader_id=(select auth.uid()) and exists (select 1 from public.cohort_instructors ci join public.cohorts ch on ch.id=ci.cohort_id where ci.user_id=(select auth.uid()) and ch.course_id=course_assets.course_id))
);
