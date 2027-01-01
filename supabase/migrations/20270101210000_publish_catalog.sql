-- Optional regular price, shown crossed out next to the current price.
-- price_cents = 0 means the price has not been set yet, not that the course is free.
alter table public.courses add column if not exists list_price_cents integer;
alter table public.courses drop constraint if exists courses_list_price_check;
alter table public.courses add constraint courses_list_price_check
  check (list_price_cents is null or (price_cents > 0 and list_price_cents > price_cents));

-- join_open_cohort treats price 0 as free, so any account could enroll itself in
-- a course whose price was still missing. No screen uses it.
revoke execute on function public.join_open_cohort(uuid) from public, anon, authenticated;

-- Visitors cannot read the tables. This returns only what the public site shows:
-- no identifiers, emails, meeting links, student data or unpublished courses.
create or replace function public.public_catalog()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', course.slug,
    'title', course.title,
    'summary', course.summary,
    'level', course.level,
    'price_cents', course.price_cents,
    'list_price_cents', course.list_price_cents,
    'currency', course.currency,
    'academic_hours', coalesce((select template.academic_hours from public.certificate_templates template where template.course_id = course.id limit 1), 16),
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', module.title,
        'description', module.description,
        'lessons', coalesce((select jsonb_agg(lesson.title order by lesson.position) from public.lessons lesson where lesson.module_id = module.id), '[]'::jsonb)
      ) order by module.position)
      from public.modules module where module.course_id = course.id
    ), '[]'::jsonb),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', cohort.name,
        'schedule', cohort.schedule_text,
        'starts_at', cohort.starts_at,
        'ends_at', cohort.ends_at,
        'seats_left', greatest(cohort.capacity
          - (select count(*) from public.cohort_memberships membership where membership.cohort_id = cohort.id and membership.status = 'active')
          - (select count(*) from public.checkout_reservations reservation where reservation.cohort_id = cohort.id and reservation.expires_at > now()), 0),
        'teacher', (
          select nullif(trim(profile.full_name), '')
          from public.cohort_instructors assignment
          join public.profiles profile on profile.id = assignment.user_id
          where assignment.cohort_id = cohort.id and assignment.assignment_role = 'primary'
          order by assignment.created_at limit 1
        )
      ) order by cohort.starts_at)
      from public.cohorts cohort
      where cohort.course_id = course.id and cohort.status = 'open' and cohort.ends_at > now()
    ), '[]'::jsonb)
  ) order by course.title), '[]'::jsonb)
  from public.courses course
  where course.status = 'published';
$$;
revoke execute on function public.public_catalog() from public;
grant execute on function public.public_catalog() to anon, authenticated;

-- The form was rejected for anyone who was signed in, and nobody could read it.
drop policy if exists "Anonymous visitors can submit interest leads" on public.interest_leads;
drop policy if exists "Visitors submit interest leads" on public.interest_leads;
create policy "Visitors submit interest leads" on public.interest_leads for insert to anon, authenticated
with check (
  profile_type in ('learner', 'instructor')
  and source = 'landing'
  and char_length(full_name) between 2 and 100
  and char_length(email) between 3 and 254
);
drop policy if exists "Admins read interest leads" on public.interest_leads;
create policy "Admins read interest leads" on public.interest_leads for select to authenticated
using ((select private.is_admin()));
grant insert, select on public.interest_leads to authenticated;
