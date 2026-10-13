create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete cascade, lesson_id uuid references public.lessons(id) on delete set null,
  title text not null check (char_length(title) between 3 and 140), description text not null default '', due_at timestamptz,
  points integer not null default 20 check (points between 0 and 1000), status text not null default 'draft' check (status in ('draft','published','closed')),
  created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists activities_course_id_idx on public.activities(course_id);
create index if not exists activities_cohort_id_idx on public.activities(cohort_id);
create index if not exists activities_due_at_idx on public.activities(due_at);
create table if not exists public.activity_submissions (
  id uuid primary key default gen_random_uuid(), activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, status text not null default 'pending' check (status in ('pending','submitted','reviewed','late')),
  submission_url text not null default '', score numeric(8,2), feedback text not null default '', submitted_at timestamptz, reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id), unique(activity_id,user_id)
);
create index if not exists activity_submissions_user_id_idx on public.activity_submissions(user_id);
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, status text not null check (status in ('present','absent','late','excused')),
  notes text not null default '', marked_by uuid not null references public.profiles(id), marked_at timestamptz not null default now(), unique(session_id,user_id)
);
create index if not exists attendance_records_user_id_idx on public.attendance_records(user_id);
create table if not exists public.certificate_templates (
  id uuid primary key default gen_random_uuid(), course_id uuid not null unique references public.courses(id) on delete cascade,
  title text not null default 'Certificado de aprobación', signer_name text not null default 'CEO DE RODOX', signer_role text not null default 'CEO DE RODOX',
  minimum_score numeric(5,2) not null default 70, minimum_attendance numeric(5,2) not null default 80, updated_at timestamptz not null default now()
);
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete set null, user_id uuid not null references public.profiles(id) on delete cascade,
  template_id uuid references public.certificate_templates(id) on delete set null,
  serial_number text not null unique default ('RX-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  status text not null default 'pending' check (status in ('pending','issued','revoked')), issued_at timestamptz, revoked_at timestamptz,
  created_at timestamptz not null default now(), unique(course_id,user_id)
);
create index if not exists certificates_user_id_idx on public.certificates(user_id);
alter table public.activities enable row level security; alter table public.activity_submissions enable row level security;
alter table public.attendance_records enable row level security; alter table public.certificate_templates enable row level security; alter table public.certificates enable row level security;
create policy "Admins manage activities" on public.activities for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Instructors read assigned activities" on public.activities for select to authenticated using (exists (select 1 from public.courses c where c.id=course_id and c.instructor_id=(select auth.uid())));
create policy "Students read enrolled activities" on public.activities for select to authenticated using (status='published' and exists (select 1 from public.enrollments e where e.course_id=course_id and e.user_id=(select auth.uid())));
create policy "Admins manage submissions" on public.activity_submissions for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Students manage own submissions" on public.activity_submissions for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy "Instructors read assigned submissions" on public.activity_submissions for select to authenticated using (exists (select 1 from public.activities a join public.courses c on c.id=a.course_id where a.id=activity_id and c.instructor_id=(select auth.uid())));
create policy "Admins manage attendance" on public.attendance_records for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Students read own attendance" on public.attendance_records for select to authenticated using (user_id=(select auth.uid()));
create policy "Instructors manage assigned attendance" on public.attendance_records for all to authenticated using (exists (select 1 from public.live_sessions s join public.courses c on c.id=s.course_id where s.id=session_id and c.instructor_id=(select auth.uid()))) with check (exists (select 1 from public.live_sessions s join public.courses c on c.id=s.course_id where s.id=session_id and c.instructor_id=(select auth.uid())));
create policy "Admins manage certificate templates" on public.certificate_templates for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Instructors read certificate templates" on public.certificate_templates for select to authenticated using (exists (select 1 from public.courses c where c.id=course_id and c.instructor_id=(select auth.uid())));
create policy "Admins manage certificates" on public.certificates for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Students read own certificates" on public.certificates for select to authenticated using (user_id=(select auth.uid()));
create policy "Instructors read assigned certificates" on public.certificates for select to authenticated using (exists (select 1 from public.courses c where c.id=course_id and c.instructor_id=(select auth.uid())));
grant select,insert,update,delete on public.activities,public.activity_submissions,public.attendance_records,public.certificate_templates,public.certificates to authenticated;
grant select,insert,update,delete on public.activities,public.activity_submissions,public.attendance_records,public.certificate_templates,public.certificates to service_role;
