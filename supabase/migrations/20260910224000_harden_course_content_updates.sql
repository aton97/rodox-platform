revoke update on public.course_assets from authenticated;
grant update (title, status, updated_at) on public.course_assets to authenticated;

drop policy if exists "Assigned instructors update course assets" on public.course_assets;

create policy "Assigned instructors update course assets"
on public.course_assets
for update
to authenticated
using (
  (select private.is_admin())
  or (select private.is_assigned_course_instructor(course_id))
)
with check (
  (select private.is_admin())
  or (
    (select private.is_assigned_course_instructor(course_id))
    and exists (
      select 1
      from public.lessons lesson
      where lesson.id = course_assets.lesson_id
        and lesson.course_id = course_assets.course_id
    )
  )
);

revoke update on public.course_recordings from authenticated;
grant update (
  live_session_id,
  title,
  description,
  youtube_url,
  provider,
  status,
  updated_at
) on public.course_recordings to authenticated;

drop policy if exists "Assigned instructors update recordings" on public.course_recordings;

create policy "Assigned instructors update recordings"
on public.course_recordings
for update
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.cohort_instructors instructor
    join public.cohorts cohort on cohort.id = instructor.cohort_id
    where instructor.cohort_id = course_recordings.cohort_id
      and instructor.user_id = (select auth.uid())
      and cohort.course_id = course_recordings.course_id
  )
)
with check (
  (select private.is_admin())
  or (
    exists (
      select 1
      from public.cohort_instructors instructor
      join public.cohorts cohort on cohort.id = instructor.cohort_id
      where instructor.cohort_id = course_recordings.cohort_id
        and instructor.user_id = (select auth.uid())
        and cohort.course_id = course_recordings.course_id
    )
    and (
      course_recordings.live_session_id is null
      or exists (
        select 1
        from public.live_sessions session
        where session.id = course_recordings.live_session_id
          and session.cohort_id = course_recordings.cohort_id
          and session.course_id = course_recordings.course_id
      )
    )
  )
);
