alter table public.certificates
  drop constraint if exists certificates_course_id_user_id_key;

create unique index if not exists certificates_one_active_per_course_user_idx
  on public.certificates(course_id, user_id)
  where status in ('pending', 'issued');

comment on index public.certificates_one_active_per_course_user_idx is
  'Allows revoked certificates to remain auditable while preventing more than one active certificate per student and course.';
