create table public.checkout_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '35 minutes'),
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);
create index checkout_reservations_cohort_expiry_idx on public.checkout_reservations(cohort_id, expires_at);
alter table public.checkout_reservations enable row level security;
revoke all on public.checkout_reservations from anon, authenticated;
grant select on public.checkout_reservations to authenticated;
grant all on public.checkout_reservations to service_role;
create policy "Users read own checkout reservations" on public.checkout_reservations
for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.reserve_paid_cohort(cohort_uuid uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  selected_cohort public.cohorts%rowtype;
  selected_course public.courses%rowtype;
  occupied integer;
  reservation_id uuid;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  select * into selected_cohort from public.cohorts where id = cohort_uuid for update;
  if not found or selected_cohort.status <> 'open' then raise exception 'Cohort unavailable'; end if;
  select * into selected_course from public.courses where id = selected_cohort.course_id;
  if selected_course.status <> 'published' or selected_course.price_cents <= 0 then raise exception 'Paid course unavailable'; end if;
  if exists (select 1 from public.cohort_memberships where user_id = current_user_id and course_id = selected_course.id) then raise exception 'Already enrolled'; end if;
  delete from public.checkout_reservations where expires_at <= now();
  select
    (select count(*) from public.cohort_memberships where cohort_id = cohort_uuid and status = 'active')
    + (select count(*) from public.checkout_reservations where cohort_id = cohort_uuid and expires_at > now())
  into occupied;
  if occupied >= selected_cohort.capacity then raise exception 'Cohort full'; end if;
  insert into public.checkout_reservations (user_id, course_id, cohort_id)
  values (current_user_id, selected_course.id, cohort_uuid)
  on conflict (user_id, course_id) do update set cohort_id = excluded.cohort_id, expires_at = now() + interval '35 minutes'
  returning id into reservation_id;
  return reservation_id;
end;
$$;
revoke execute on function public.reserve_paid_cohort(uuid) from public, anon;
grant execute on function public.reserve_paid_cohort(uuid) to authenticated;

create or replace function public.cancel_checkout_reservation(reservation_uuid uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.checkout_reservations where id = reservation_uuid and user_id = auth.uid();
$$;
revoke execute on function public.cancel_checkout_reservation(uuid) from public, anon;
grant execute on function public.cancel_checkout_reservation(uuid) to authenticated;

create or replace function public.fulfill_paid_cohort(
  reservation_uuid uuid,
  stripe_session_id text,
  paid_amount integer,
  paid_currency text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  reservation public.checkout_reservations%rowtype;
  selected_course public.courses%rowtype;
begin
  if exists (select 1 from public.payment_records where provider_reference = stripe_session_id and status = 'paid') then return 'already_processed'; end if;
  select * into reservation from public.checkout_reservations where id = reservation_uuid for update;
  if not found then return 'reservation_not_found'; end if;
  select * into selected_course from public.courses where id = reservation.course_id;
  if selected_course.price_cents <> paid_amount or lower(selected_course.currency) <> lower(paid_currency) then return 'amount_mismatch'; end if;
  insert into public.payment_records (user_id, course_id, cohort_id, provider, provider_reference, amount_cents, currency, status)
  values (reservation.user_id, reservation.course_id, reservation.cohort_id, 'stripe', stripe_session_id, paid_amount, upper(paid_currency), 'paid');
  insert into public.cohort_memberships (cohort_id, course_id, user_id)
  values (reservation.cohort_id, reservation.course_id, reservation.user_id)
  on conflict (user_id, course_id) do nothing;
  insert into public.enrollments (user_id, course_id)
  values (reservation.user_id, reservation.course_id)
  on conflict (user_id, course_id) do nothing;
  delete from public.checkout_reservations where id = reservation.id;
  return 'fulfilled';
end;
$$;
revoke execute on function public.fulfill_paid_cohort(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.fulfill_paid_cohort(uuid, text, integer, text) to service_role;
