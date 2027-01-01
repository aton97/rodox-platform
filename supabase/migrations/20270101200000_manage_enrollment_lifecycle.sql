-- Enrolls a student while holding a lock on the cohort row, so two simultaneous
-- requests cannot take the same last seat. join_open_cohort and
-- reserve_paid_cohort take the same lock.
create or replace function public.enroll_student(target_user uuid, target_cohort uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_cohort public.cohorts%rowtype;
  current_membership public.cohort_memberships%rowtype;
  occupied integer;
begin
  if auth.uid() is null or not private.is_admin() then raise exception 'Administrator access required'; end if;
  select * into selected_cohort from public.cohorts where id = target_cohort for update;
  if not found or not exists (select 1 from public.profiles where id = target_user and platform_role = 'member') then return 'invalid'; end if;
  if selected_cohort.status in ('completed', 'cancelled') then return 'closed'; end if;

  select * into current_membership from public.cohort_memberships
  where user_id = target_user and course_id = selected_cohort.course_id for update;
  if found and current_membership.status <> 'cancelled' then return 'already_enrolled'; end if;

  select
    (select count(*) from public.cohort_memberships where cohort_id = target_cohort and status = 'active')
    + (select count(*) from public.checkout_reservations where cohort_id = target_cohort and expires_at > now() and user_id <> target_user)
  into occupied;
  if occupied >= selected_cohort.capacity then return 'full'; end if;

  -- There is one membership per student and course. Coming back reuses it, even in
  -- another cohort. Grades and attendance hang from activities and sessions, so
  -- the record of the previous cohort is kept.
  insert into public.cohort_memberships (cohort_id, course_id, user_id)
  values (target_cohort, selected_cohort.course_id, target_user)
  on conflict (user_id, course_id) do update set cohort_id = excluded.cohort_id, status = 'active', joined_at = now()
  where public.cohort_memberships.status = 'cancelled';
  if not found then return 'already_enrolled'; end if;

  insert into public.enrollments (user_id, course_id)
  values (target_user, selected_cohort.course_id)
  on conflict (user_id, course_id) do nothing;
  return 'enrolled';
end;
$$;
revoke execute on function public.enroll_student(uuid, uuid) from public, anon;
grant execute on function public.enroll_student(uuid, uuid) to authenticated;

-- Cancels the membership and removes course access. Grades, attendance, lesson
-- progress and certificates are not touched.
create or replace function public.withdraw_student(target_membership uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  withdrawn public.cohort_memberships%rowtype;
begin
  if auth.uid() is null or not private.is_admin() then raise exception 'Administrator access required'; end if;
  update public.cohort_memberships set status = 'cancelled'
  where id = target_membership and status = 'active'
  returning * into withdrawn;
  if not found then return false; end if;
  delete from public.enrollments where user_id = withdrawn.user_id and course_id = withdrawn.course_id;
  return true;
end;
$$;
revoke execute on function public.withdraw_student(uuid) from public, anon;
grant execute on function public.withdraw_student(uuid) to authenticated;

-- With direct inserts a withdrawn student could restore their own access to a
-- free course. The app never uses them: access is granted by the functions above,
-- join_open_cohort and the payment webhook.
drop policy if exists "Users self enroll in eligible free courses" on public.enrollments;
revoke insert on public.enrollments from authenticated;
