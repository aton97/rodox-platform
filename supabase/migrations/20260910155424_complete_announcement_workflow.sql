alter table public.course_announcements
  add column if not exists status text not null default 'published'
    check (status in ('draft', 'published', 'hidden')),
  add column if not exists is_pinned boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists course_announcements_cohort_status_published_idx
  on public.course_announcements(cohort_id, status, is_pinned desc, published_at desc);

drop policy if exists "Users read permitted announcements" on public.course_announcements;

create policy "Users read permitted announcements"
on public.course_announcements
for select
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.cohort_instructors ci
    where ci.cohort_id = course_announcements.cohort_id
      and ci.user_id = (select auth.uid())
  )
  or (
    course_announcements.status = 'published'
    and course_announcements.published_at <= now()
    and exists (
      select 1
      from public.cohort_memberships cm
      where cm.cohort_id = course_announcements.cohort_id
        and cm.user_id = (select auth.uid())
        and cm.status = 'active'
    )
  )
);

comment on column public.course_announcements.status is
  'Editorial state: draft, published (immediately or scheduled), or hidden.';
comment on column public.course_announcements.is_pinned is
  'Pinned announcements are displayed before the remaining published announcements.';
