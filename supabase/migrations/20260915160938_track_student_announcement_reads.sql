create table public.announcement_reads (
  announcement_id uuid not null references public.course_announcements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

create index announcement_reads_user_announcement_idx
  on public.announcement_reads(user_id, announcement_id);

alter table public.announcement_reads enable row level security;
revoke all on public.announcement_reads from anon, authenticated;
grant select, insert, update on public.announcement_reads to authenticated;

create policy "Students read own announcement receipts"
on public.announcement_reads
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Students create own announcement receipts"
on public.announcement_reads
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.course_announcements announcement
    join public.cohorts cohort on cohort.course_id = announcement.course_id
    join public.cohort_memberships membership on membership.cohort_id = cohort.id
    where announcement.id = announcement_reads.announcement_id
      and announcement.status = 'published'
      and announcement.published_at <= now()
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and (announcement.cohort_id is null or announcement.cohort_id = membership.cohort_id)
  )
);

create policy "Students update own announcement receipts"
on public.announcement_reads
for update
to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.course_announcements announcement
    join public.cohorts cohort on cohort.course_id = announcement.course_id
    join public.cohort_memberships membership on membership.cohort_id = cohort.id
    where announcement.id = announcement_reads.announcement_id
      and announcement.status = 'published'
      and announcement.published_at <= now()
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and (announcement.cohort_id is null or announcement.cohort_id = membership.cohort_id)
  )
);

comment on table public.announcement_reads is
  'Per-student receipts used to count and clear unread course announcements.';
