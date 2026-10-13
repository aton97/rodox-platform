grant select, insert, update, delete on table public.live_sessions to authenticated;

drop policy if exists "Assigned instructors create live sessions" on public.live_sessions;
drop policy if exists "Assigned instructors update live sessions" on public.live_sessions;
drop policy if exists "Assigned instructors delete live sessions" on public.live_sessions;

create policy "Assigned instructors create live sessions"
on public.live_sessions
for insert
to authenticated
with check (
  exists (
    select 1
    from public.cohort_instructors ci
    join public.cohorts c on c.id = ci.cohort_id
    where ci.cohort_id = live_sessions.cohort_id
      and ci.user_id = (select auth.uid())
      and c.course_id = live_sessions.course_id
  )
);

create policy "Assigned instructors update live sessions"
on public.live_sessions
for update
to authenticated
using (
  exists (
    select 1
    from public.cohort_instructors ci
    join public.cohorts c on c.id = ci.cohort_id
    where ci.cohort_id = live_sessions.cohort_id
      and ci.user_id = (select auth.uid())
      and c.course_id = live_sessions.course_id
  )
)
with check (
  exists (
    select 1
    from public.cohort_instructors ci
    join public.cohorts c on c.id = ci.cohort_id
    where ci.cohort_id = live_sessions.cohort_id
      and ci.user_id = (select auth.uid())
      and c.course_id = live_sessions.course_id
  )
);

create policy "Assigned instructors delete live sessions"
on public.live_sessions
for delete
to authenticated
using (
  exists (
    select 1
    from public.cohort_instructors ci
    join public.cohorts c on c.id = ci.cohort_id
    where ci.cohort_id = live_sessions.cohort_id
      and ci.user_id = (select auth.uid())
      and c.course_id = live_sessions.course_id
  )
);
