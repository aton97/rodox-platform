alter table public.activities
  add column if not exists activity_type text not null default 'simple',
  add column if not exists opens_at timestamptz,
  add column if not exists session_id uuid references public.live_sessions(id) on delete set null;

alter table public.activities drop constraint if exists activities_status_check;
alter table public.activities add constraint activities_status_check
  check (status in ('draft','published','in_review','finalized','hidden'));
alter table public.activities drop constraint if exists activities_activity_type_check;
alter table public.activities add constraint activities_activity_type_check
  check (activity_type in ('task','quiz','project','simple'));
create index if not exists activities_session_id_idx on public.activities(session_id);
create index if not exists activities_type_status_idx on public.activities(activity_type,status);

alter table public.attendance_records
  add column if not exists entered_at timestamptz,
  add column if not exists exited_at timestamptz;
alter table public.attendance_records drop constraint if exists attendance_records_status_check;
alter table public.attendance_records add constraint attendance_records_status_check
  check (status in ('present','late','early_departure','absent','excused'));
create index if not exists attendance_records_session_status_idx on public.attendance_records(session_id,status);

drop policy if exists "Instructors read assigned activities" on public.activities;
drop policy if exists "Students read enrolled activities" on public.activities;
drop policy if exists "Instructors read assigned submissions" on public.activity_submissions;
drop policy if exists "Instructors manage assigned attendance" on public.attendance_records;

create policy "Instructors manage group activities" on public.activities
  for all to authenticated
  using (exists (select 1 from public.cohort_instructors ci where ci.cohort_id=activities.cohort_id and ci.user_id=(select auth.uid())))
  with check (exists (select 1 from public.cohort_instructors ci where ci.cohort_id=activities.cohort_id and ci.user_id=(select auth.uid())));
create policy "Students read assigned published activities" on public.activities
  for select to authenticated
  using (status in ('published','in_review','finalized') and exists (
    select 1 from public.cohort_memberships cm
    where cm.cohort_id=activities.cohort_id and cm.user_id=(select auth.uid()) and cm.status='active'
  ));
create policy "Instructors manage assigned submissions" on public.activity_submissions
  for all to authenticated
  using (exists (select 1 from public.activities a join public.cohort_instructors ci on ci.cohort_id=a.cohort_id where a.id=activity_id and ci.user_id=(select auth.uid())))
  with check (exists (select 1 from public.activities a join public.cohort_instructors ci on ci.cohort_id=a.cohort_id where a.id=activity_id and ci.user_id=(select auth.uid())));
create policy "Instructors manage group attendance" on public.attendance_records
  for all to authenticated
  using (exists (select 1 from public.live_sessions s join public.cohort_instructors ci on ci.cohort_id=s.cohort_id where s.id=session_id and ci.user_id=(select auth.uid())))
  with check (exists (select 1 from public.live_sessions s join public.cohort_instructors ci on ci.cohort_id=s.cohort_id where s.id=session_id and ci.user_id=(select auth.uid())));

grant select,insert,update,delete on public.activities,public.activity_submissions,public.attendance_records to authenticated,service_role;
