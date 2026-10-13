alter table public.cohorts
  add column if not exists period text not null default '',
  add column if not exists section text not null default '',
  add column if not exists modality text not null default 'live',
  add column if not exists schedule_text text not null default '';

alter table public.cohorts
  drop constraint if exists cohorts_modality_check;

alter table public.cohorts
  add constraint cohorts_modality_check
  check (modality in ('live'));

alter table public.cohort_instructors
  drop constraint if exists cohort_instructors_assignment_role_check;

alter table public.cohort_instructors
  add constraint cohort_instructors_assignment_role_check
  check (assignment_role in ('primary', 'assistant', 'coordinator', 'support'));
