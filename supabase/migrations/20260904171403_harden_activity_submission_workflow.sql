-- Students may submit their own work, but grading fields remain exclusively
-- under the assigned instructor/admin policies.
drop policy if exists "Students manage own submissions" on public.activity_submissions;
drop policy if exists "Students read own submissions" on public.activity_submissions;
drop policy if exists "Students create own submissions" on public.activity_submissions;
drop policy if exists "Students update own submissions" on public.activity_submissions;

create policy "Students read own submissions"
on public.activity_submissions
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Students create own submissions"
on public.activity_submissions
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'submitted'
  and submission_url ~* '^https://'
  and score is null
  and feedback = ''
  and reviewed_at is null
  and reviewed_by is null
  and exists (
    select 1
    from public.activities a
    join public.cohort_memberships cm on cm.cohort_id = a.cohort_id
    where a.id = activity_submissions.activity_id
      and a.status in ('published', 'in_review')
      and (a.opens_at is null or a.opens_at <= now())
      and (a.due_at is null or a.due_at >= now())
      and cm.user_id = (select auth.uid())
      and cm.status = 'active'
  )
);

create policy "Students update own submissions"
on public.activity_submissions
for update
to authenticated
using (
  user_id = (select auth.uid())
  and status in ('submitted', 'late')
)
with check (
  user_id = (select auth.uid())
  and status = 'submitted'
  and submission_url ~* '^https://'
  and score is null
  and feedback = ''
  and reviewed_at is null
  and reviewed_by is null
  and exists (
    select 1
    from public.activities a
    join public.cohort_memberships cm on cm.cohort_id = a.cohort_id
    where a.id = activity_submissions.activity_id
      and a.status in ('published', 'in_review')
      and (a.opens_at is null or a.opens_at <= now())
      and (a.due_at is null or a.due_at >= now())
      and cm.user_id = (select auth.uid())
      and cm.status = 'active'
  )
);
