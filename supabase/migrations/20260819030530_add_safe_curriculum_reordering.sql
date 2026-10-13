alter table public.modules drop constraint modules_course_id_position_key;
alter table public.modules add constraint modules_course_id_position_key
  unique (course_id, position) deferrable initially deferred;
alter table public.lessons drop constraint lessons_module_id_position_key;
alter table public.lessons add constraint lessons_module_id_position_key
  unique (module_id, position) deferrable initially deferred;

create or replace function public.move_curriculum_item(item_kind text, item_uuid uuid, direction text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_position integer;
  target_position integer;
  parent_uuid uuid;
begin
  if direction not in ('up', 'down') then raise exception 'Invalid direction'; end if;
  set constraints modules_course_id_position_key, lessons_module_id_position_key deferred;

  if item_kind = 'module' then
    select m.position, m.course_id into current_position, parent_uuid
    from public.modules m join public.courses c on c.id = m.course_id
    where m.id = item_uuid and c.instructor_id = auth.uid();
    if current_position is null then return false; end if;
    target_position := current_position + case when direction = 'up' then -1 else 1 end;
    if not exists (select 1 from public.modules where course_id = parent_uuid and position = target_position) then return false; end if;
    update public.modules set position = case when id = item_uuid then target_position else current_position end
    where course_id = parent_uuid and position in (current_position, target_position);
  elsif item_kind = 'lesson' then
    select l.position, l.module_id into current_position, parent_uuid
    from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = item_uuid and c.instructor_id = auth.uid();
    if current_position is null then return false; end if;
    target_position := current_position + case when direction = 'up' then -1 else 1 end;
    if not exists (select 1 from public.lessons where module_id = parent_uuid and position = target_position) then return false; end if;
    update public.lessons set position = case when id = item_uuid then target_position else current_position end
    where module_id = parent_uuid and position in (current_position, target_position);
  else
    raise exception 'Invalid item kind';
  end if;
  return true;
end;
$$;
revoke execute on function public.move_curriculum_item(text, uuid, text) from public, anon;
grant execute on function public.move_curriculum_item(text, uuid, text) to authenticated;
