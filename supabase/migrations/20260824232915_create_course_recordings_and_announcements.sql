create table public.course_recordings (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  live_session_id uuid references public.live_sessions(id) on delete set null,
  title text not null check (char_length(title) between 3 and 160),
  description text not null default '',
  youtube_url text not null check (youtube_url ~ '^https://(www\.)?(youtube\.com/watch\?v=|youtu\.be/)[A-Za-z0-9_-]+'),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.course_announcements (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 3 and 2000),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index course_recordings_cohort_published_idx on public.course_recordings(cohort_id, published_at desc);
create index course_announcements_course_published_idx on public.course_announcements(course_id, published_at desc);

alter table public.course_recordings enable row level security;
alter table public.course_announcements enable row level security;
revoke all on public.course_recordings, public.course_announcements from anon, authenticated;
grant select, insert, update, delete on public.course_recordings, public.course_announcements to authenticated;

create policy "Users read permitted recordings" on public.course_recordings for select to authenticated
using (
  (select private.is_admin())
  or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  or exists (select 1 from public.cohort_memberships cm where cm.cohort_id = course_recordings.cohort_id and cm.user_id = (select auth.uid()) and cm.status = 'active')
);
create policy "Instructors create recordings" on public.course_recordings for insert to authenticated
with check (
  exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  and exists (select 1 from public.cohorts ch where ch.id = cohort_id and ch.course_id = course_recordings.course_id)
  and (live_session_id is null or exists (select 1 from public.live_sessions ls where ls.id = live_session_id and ls.course_id = course_recordings.course_id and ls.cohort_id = course_recordings.cohort_id))
);
create policy "Instructors update recordings" on public.course_recordings for update to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())))
with check ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
create policy "Instructors delete recordings" on public.course_recordings for delete to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));

create policy "Users read permitted announcements" on public.course_announcements for select to authenticated
using (
  (select private.is_admin())
  or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  or exists (
    select 1 from public.cohort_memberships cm join public.cohorts ch on ch.id = cm.cohort_id
    where ch.course_id = course_announcements.course_id and cm.user_id = (select auth.uid()) and cm.status = 'active'
      and (course_announcements.cohort_id is null or course_announcements.cohort_id = ch.id)
  )
);
create policy "Instructors create announcements" on public.course_announcements for insert to authenticated
with check (
  exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  and (cohort_id is null or exists (select 1 from public.cohorts ch where ch.id = cohort_id and ch.course_id = course_announcements.course_id))
);
create policy "Instructors update announcements" on public.course_announcements for update to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())))
with check ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
create policy "Instructors delete announcements" on public.course_announcements for delete to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));

comment on table public.course_recordings is 'YouTube links for completed live classes. Videos remain hosted on YouTube.';
comment on table public.course_announcements is 'General or group-specific messages published by course instructors.';
