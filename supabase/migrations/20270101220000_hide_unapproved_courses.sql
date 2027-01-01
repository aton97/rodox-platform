-- The panel calls a course published only when administration approved it. Early
-- courses kept status 'published' without approval and appeared on the public site
-- while the panel showed them as drafts.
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
  where course.status = 'published' and course.moderation_status = 'approved';
$$;
