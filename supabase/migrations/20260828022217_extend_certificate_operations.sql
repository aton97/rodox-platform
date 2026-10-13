alter table public.certificate_templates
  add column if not exists academic_hours integer not null default 16
    check (academic_hours between 1 and 1000),
  add column if not exists verification_copy text not null default 'Este documento puede verificarse en línea mediante su código único.';

create table if not exists public.certificate_events (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid references public.certificates(id) on delete set null,
  serial_number text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('issued', 'revoked', 'reissued')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists certificate_events_certificate_id_idx
  on public.certificate_events(certificate_id, created_at desc);
create index if not exists certificate_events_serial_number_idx
  on public.certificate_events(serial_number);

alter table public.certificate_events enable row level security;

create policy "Admins read certificate events"
on public.certificate_events for select to authenticated
using ((select private.is_admin()));

create policy "Admins insert certificate events"
on public.certificate_events for insert to authenticated
with check ((select private.is_admin()));

grant select, insert on public.certificate_events to authenticated;
grant select, insert, update, delete on public.certificate_events to service_role;

create or replace function public.record_certificate_event()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  event_name text;
begin
  if tg_op = 'INSERT' and new.status = 'issued' then
    event_name := 'issued';
  elsif tg_op = 'UPDATE' and old.status <> new.status and new.status = 'revoked' then
    event_name := 'revoked';
  elsif tg_op = 'UPDATE' and old.status = 'revoked' and new.status = 'issued' then
    event_name := 'reissued';
  else
    return new;
  end if;

  insert into public.certificate_events (
    certificate_id, serial_number, actor_id, event_type, details
  ) values (
    new.id,
    new.serial_number,
    (select auth.uid()),
    event_name,
    jsonb_build_object('course_id', new.course_id, 'cohort_id', new.cohort_id, 'user_id', new.user_id)
  );
  return new;
end;
$$;

revoke execute on function public.record_certificate_event() from public, anon;
grant execute on function public.record_certificate_event() to authenticated, service_role;

drop trigger if exists certificates_record_event on public.certificates;
create trigger certificates_record_event
after insert or update of status on public.certificates
for each row execute function public.record_certificate_event();

comment on table public.certificate_events is
  'Immutable operational history for certificate issuance, revocation and reissuance.';
