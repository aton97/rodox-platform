alter table public.cohort_memberships
  add column course_id uuid references public.courses(id) on delete cascade;
update public.cohort_memberships cm set course_id = c.course_id
from public.cohorts c where c.id = cm.cohort_id;
alter table public.cohort_memberships alter column course_id set not null;
alter table public.cohort_memberships add constraint cohort_memberships_user_course_key unique (user_id, course_id);
create index cohort_memberships_course_id_idx on public.cohort_memberships(course_id);

create or replace function public.join_open_cohort(cohort_uuid uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  selected_cohort public.cohorts%rowtype;
  selected_course public.courses%rowtype;
  occupied integer;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  select * into selected_cohort from public.cohorts where id = cohort_uuid for update;
  if not found or selected_cohort.status <> 'open' then return 'unavailable'; end if;
  select * into selected_course from public.courses where id = selected_cohort.course_id;
  if selected_course.status <> 'published' then return 'unavailable'; end if;
  if selected_course.price_cents > 0 then return 'payment_required'; end if;
  if exists (select 1 from public.cohort_memberships where user_id = current_user_id and course_id = selected_course.id) then return 'already_joined'; end if;
  select count(*) into occupied from public.cohort_memberships where cohort_id = cohort_uuid and status = 'active';
  if occupied >= selected_cohort.capacity then return 'full'; end if;

  insert into public.cohort_memberships (cohort_id, course_id, user_id)
  values (cohort_uuid, selected_course.id, current_user_id);
  insert into public.enrollments (user_id, course_id)
  values (current_user_id, selected_course.id)
  on conflict (user_id, course_id) do nothing;
  return 'joined';
end;
$$;
revoke execute on function public.join_open_cohort(uuid) from public, anon;
grant execute on function public.join_open_cohort(uuid) to authenticated;

drop policy "Users self enroll in published courses" on public.enrollments;
create policy "Users self enroll in eligible free courses" on public.enrollments for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.courses c
    where c.id = course_id and c.status = 'published' and c.price_cents = 0
  )
  and not exists (
    select 1 from public.cohorts ch
    where ch.course_id = enrollments.course_id and ch.status in ('open', 'in_progress')
  )
);
