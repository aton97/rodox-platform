-- Academic results of the active students in a group, compared with the minimums of
-- the course certificate template (70 / 80 when the course has no template yet).
--   Attendance: attended classes / non-cancelled classes, leaving out excused ones.
--               A class without a record counts as not attended.
--   Score:      reviewed points / points of every visible activity. Missing or
--               unreviewed submissions count as zero.
create or replace function public.certificate_eligibility(cohort_uuid uuid)
returns table (
  user_id uuid,
  attendance_percent numeric,
  score_percent numeric,
  minimum_attendance numeric,
  minimum_score numeric,
  eligible boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with results as (
    select
      membership.user_id,
      coalesce((
        select round(100.0 * count(*) filter (where record.status in ('present', 'late', 'early_departure'))
          / nullif(count(*) filter (where record.status is distinct from 'excused'), 0), 2)
        from public.live_sessions session
        left join public.attendance_records record
          on record.session_id = session.id and record.user_id = membership.user_id
        where session.cohort_id = membership.cohort_id and session.status <> 'cancelled'
      ), 0) as attendance_percent,
      coalesce((
        select round(100.0 * sum(coalesce(submission.score, 0)) / nullif(sum(activity.points), 0), 2)
        from public.activities activity
        left join public.activity_submissions submission
          on submission.activity_id = activity.id
          and submission.user_id = membership.user_id
          and submission.status = 'reviewed'
        where activity.cohort_id = membership.cohort_id
          and activity.status in ('published', 'in_review', 'finalized')
      ), 0) as score_percent,
      coalesce(template.minimum_attendance, 80) as minimum_attendance,
      coalesce(template.minimum_score, 70) as minimum_score
    from public.cohort_memberships membership
    left join public.certificate_templates template on template.course_id = membership.course_id
    where membership.cohort_id = cohort_uuid and membership.status = 'active'
  )
  select
    results.user_id, results.attendance_percent, results.score_percent,
    results.minimum_attendance, results.minimum_score,
    results.attendance_percent >= results.minimum_attendance
      and results.score_percent >= results.minimum_score
  from results;
$$;
revoke execute on function public.certificate_eligibility(uuid) from public, anon;
grant execute on function public.certificate_eligibility(uuid) to authenticated;
