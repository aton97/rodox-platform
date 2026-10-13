alter table public.courses
  add column price_cents integer not null default 0 check (price_cents >= 0),
  add column currency text not null default 'PEN' check (currency ~ '^[A-Z]{3}$');

create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 10000),
  status text not null default 'draft' check (status in ('draft', 'open', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index cohorts_course_id_idx on public.cohorts(course_id);
create index cohorts_status_starts_at_idx on public.cohorts(status, starts_at);

create table public.cohort_memberships (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  joined_at timestamptz not null default now(),
  unique (cohort_id, user_id)
);
create index cohort_memberships_user_id_idx on public.cohort_memberships(user_id);
create index cohort_memberships_cohort_id_idx on public.cohort_memberships(cohort_id);

create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  course_id uuid not null references public.courses(id) on delete restrict,
  cohort_id uuid references public.cohorts(id) on delete set null,
  provider text not null check (provider in ('stripe')),
  provider_reference text not null unique,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null check (status in ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payment_records_user_id_idx on public.payment_records(user_id);
create index payment_records_course_id_idx on public.payment_records(course_id);

alter table public.cohorts enable row level security;
alter table public.cohort_memberships enable row level security;
alter table public.payment_records enable row level security;

revoke all on public.cohorts, public.cohort_memberships, public.payment_records from anon, authenticated;
grant select, insert, update, delete on public.cohorts to authenticated;
grant select on public.cohort_memberships, public.payment_records to authenticated;

create policy "Users read permitted cohorts" on public.cohorts for select to authenticated
using (
  (select private.is_admin())
  or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  or (
    status in ('open', 'in_progress', 'completed')
    and exists (select 1 from public.courses c where c.id = course_id and c.status = 'published')
  )
);
create policy "Instructors create cohorts" on public.cohorts for insert to authenticated
with check (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
create policy "Instructors update cohorts" on public.cohorts for update to authenticated
using ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())))
with check ((select private.is_admin()) or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
create policy "Instructors delete draft cohorts" on public.cohorts for delete to authenticated
using (
  (select private.is_admin())
  or (
    status = 'draft'
    and exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  )
);

create policy "Users read permitted cohort memberships" on public.cohort_memberships for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
  or exists (
    select 1 from public.cohorts ch join public.courses c on c.id = ch.course_id
    where ch.id = cohort_id and c.instructor_id = (select auth.uid())
  )
);
create policy "Users read own payments" on public.payment_records for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin()));

comment on table public.payment_records is 'Server-managed payment ledger. Browser roles have read-only access through RLS.';
