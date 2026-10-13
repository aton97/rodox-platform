drop policy if exists "Instructors manage group attendance" on public.attendance_records;
drop policy if exists "Assigned instructors read group attendance" on public.attendance_records;
drop policy if exists "Assigned instructors create started attendance" on public.attendance_records;
drop policy if exists "Assigned instructors update started attendance" on public.attendance_records;
drop policy if exists "Assigned instructors delete started attendance" on public.attendance_records;

create policy "Assigned instructors read group attendance"
on public.attendance_records
for select
to authenticated
using (
  exists (
    select 1
    from public.live_sessions session
    join public.cohort_instructors instructor
      on instructor.cohort_id = session.cohort_id
    where session.id = attendance_records.session_id
      and instructor.user_id = (select auth.uid())
  )
);

create policy "Assigned instructors create started attendance"
on public.attendance_records
for insert
to authenticated
with check (
  exists (
    select 1
    from public.live_sessions session
    join public.cohort_instructors instructor
      on instructor.cohort_id = session.cohort_id
    where session.id = attendance_records.session_id
      and session.starts_at <= now()
      and session.status <> 'cancelled'
      and instructor.user_id = (select auth.uid())
  )
);

create policy "Assigned instructors update started attendance"
on public.attendance_records
for update
to authenticated
using (
  exists (
    select 1
    from public.live_sessions session
    join public.cohort_instructors instructor
      on instructor.cohort_id = session.cohort_id
    where session.id = attendance_records.session_id
      and session.starts_at <= now()
      and session.status <> 'cancelled'
      and instructor.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.live_sessions session
    join public.cohort_instructors instructor
      on instructor.cohort_id = session.cohort_id
    where session.id = attendance_records.session_id
      and session.starts_at <= now()
      and session.status <> 'cancelled'
      and instructor.user_id = (select auth.uid())
  )
);

create policy "Assigned instructors delete started attendance"
on public.attendance_records
for delete
to authenticated
using (
  exists (
    select 1
    from public.live_sessions session
    join public.cohort_instructors instructor
      on instructor.cohort_id = session.cohort_id
    where session.id = attendance_records.session_id
      and session.starts_at <= now()
      and session.status <> 'cancelled'
      and instructor.user_id = (select auth.uid())
  )
);
