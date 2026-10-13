alter table public.course_announcements
  add column if not exists module_id uuid references public.modules(id) on delete set null;

create index if not exists course_announcements_module_published_idx
  on public.course_announcements(module_id, published_at desc);

drop policy if exists "Assigned instructors create announcements" on public.course_announcements;
drop policy if exists "Assigned instructors update announcements" on public.course_announcements;

create policy "Assigned instructors create announcements"
on public.course_announcements
for insert
to authenticated
with check (
  (
    (select private.is_admin())
    or exists (
      select 1
      from public.cohort_instructors ci
      join public.cohorts ch on ch.id = ci.cohort_id
      where ci.cohort_id = course_announcements.cohort_id
        and ci.user_id = (select auth.uid())
        and ch.course_id = course_announcements.course_id
    )
  )
  and (
    course_announcements.module_id is null
    or exists (
      select 1
      from public.modules m
      where m.id = course_announcements.module_id
        and m.course_id = course_announcements.course_id
    )
  )
);

create policy "Assigned instructors update announcements"
on public.course_announcements
for update
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.cohort_instructors ci
    where ci.cohort_id = course_announcements.cohort_id
      and ci.user_id = (select auth.uid())
  )
)
with check (
  (
    (select private.is_admin())
    or exists (
      select 1
      from public.cohort_instructors ci
      join public.cohorts ch on ch.id = ci.cohort_id
      where ci.cohort_id = course_announcements.cohort_id
        and ci.user_id = (select auth.uid())
        and ch.course_id = course_announcements.course_id
    )
  )
  and (
    course_announcements.module_id is null
    or exists (
      select 1
      from public.modules m
      where m.id = course_announcements.module_id
        and m.course_id = course_announcements.course_id
    )
  )
);

comment on column public.course_announcements.module_id is
  'Academic unit associated with the announcement. Legacy announcements may remain unassigned.';
