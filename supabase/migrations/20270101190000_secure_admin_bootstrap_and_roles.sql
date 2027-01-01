-- Any signed-in account could claim the first administrator role. The first
-- administrator is now assigned manually from the SQL editor (see README).
drop function if exists public.claim_initial_admin();

-- authenticated only holds column-level UPDATE on (full_name, updated_at), so role
-- changes were always rejected. Granting platform_role directly would let users
-- promote themselves through the "Users update own profile" policy, hence this RPC.
create or replace function public.set_platform_role(target_user uuid, new_role text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_admin() then raise exception 'Administrator access required'; end if;
  if new_role is null or new_role not in ('member', 'instructor', 'admin') then raise exception 'Invalid role'; end if;
  if target_user = auth.uid() and new_role <> 'admin' then raise exception 'Administrators cannot remove their own role'; end if;
  update public.profiles set platform_role = new_role, updated_at = now() where id = target_user;
  return found;
end;
$$;
revoke execute on function public.set_platform_role(uuid, text) from public, anon;
grant execute on function public.set_platform_role(uuid, text) to authenticated;
