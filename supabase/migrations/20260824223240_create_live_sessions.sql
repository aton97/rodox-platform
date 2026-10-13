create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  module_id uuid references public.modules(id) on delete set null,
  title text not null check (char_length(title) between 3 and 160),
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  meet_url text not null check (meet_url ~ '^https://meet\.google\.com/[a-z-]+([?].*)?$'),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index live_sessions_course_id_starts_at_idx on public.live_sessions(course_id, starts_at);
create index live_sessions_cohort_id_starts_at_idx on public.live_sessions(cohort_id, starts_at);
alter table public.live_sessions enable row level security;
revoke all on public.live_sessions from anon, authenticated;
grant select, insert, update, delete on public.live_sessions to authenticated;

create policy "Users read permitted live sessions" on public.live_sessions for select to authenticated
using (
  (select private.is_admin())
  or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  or exists (
    select 1 from public.cohort_memberships cm
    where cm.cohort_id = live_sessions.cohort_id and cm.user_id = (select auth.uid()) and cm.status = 'active'
  )
);
create policy "Instructors create live sessions" on public.live_sessions for insert to authenticated
with check (
  exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  and exists (select 1 from public.cohorts ch where ch.id = cohort_id and ch.course_id = live_sessions.course_id)
  and (module_id is null or exists (select 1 from public.modules m where m.id = module_id and m.course_id = live_sessions.course_id))
);
create policy "Instructors update live sessions" on public.live_sessions for update to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())))
with check ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
create policy "Instructors delete live sessions" on public.live_sessions for delete to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));

comment on table public.live_sessions is 'Scheduled live classes. Meet links are visible only to enrolled students, course owners and administrators.';
