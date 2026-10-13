create table public.cohort_instructors (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  assignment_role text not null default 'primary' check (assignment_role in ('primary', 'assistant')),
  created_at timestamptz not null default now(),
  unique (cohort_id, user_id)
);

create index cohort_instructors_cohort_id_idx on public.cohort_instructors(cohort_id);
create index cohort_instructors_user_id_idx on public.cohort_instructors(user_id);

alter table public.cohort_instructors enable row level security;

revoke all on public.cohort_instructors from anon, authenticated;
grant select, insert, update, delete on public.cohort_instructors to authenticated;

create policy "Admins manage cohort instructors"
on public.cohort_instructors
for all
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "Instructors read own group assignments"
on public.cohort_instructors
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Students read instructors in their groups"
on public.cohort_instructors
for select
to authenticated
using (
  exists (
    select 1
    from public.cohort_memberships membership
    where membership.cohort_id = cohort_instructors.cohort_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  )
);
