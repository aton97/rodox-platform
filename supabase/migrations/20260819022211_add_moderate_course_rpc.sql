create or replace function public.moderate_course(course_uuid uuid, requested_decision text, review_note text default '')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewer_id uuid := auth.uid();
begin
  if reviewer_id is null or not private.is_admin() then raise exception 'Administrator access required'; end if;
  if requested_decision not in ('approved', 'rejected') then raise exception 'Invalid moderation decision'; end if;
  if char_length(review_note) > 1000 then raise exception 'Review note is too long'; end if;

  update public.courses
  set status = case when requested_decision = 'approved' then 'published' else 'draft' end,
      moderation_status = requested_decision,
      moderation_note = coalesce(review_note, ''),
      reviewed_at = now(),
      reviewed_by = reviewer_id
  where id = course_uuid and moderation_status = 'pending';
  if not found then return false; end if;

  insert into public.moderation_events (course_id, admin_id, decision, note)
  values (course_uuid, reviewer_id, requested_decision, coalesce(review_note, ''));
  return true;
end;
$$;
revoke execute on function public.moderate_course(uuid, text, text) from public, anon;
grant execute on function public.moderate_course(uuid, text, text) to authenticated;
