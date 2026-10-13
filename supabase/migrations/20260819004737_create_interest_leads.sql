create extension if not exists pgcrypto;

create table public.interest_leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 30),
  profile_type text not null check (profile_type in ('learner', 'instructor')),
  interests text check (interests is null or char_length(interests) <= 300),
  message text check (message is null or char_length(message) <= 1000),
  source text not null default 'landing' check (char_length(source) <= 50),
  created_at timestamptz not null default now()
);

create index interest_leads_created_at_idx on public.interest_leads (created_at desc);
create index interest_leads_profile_type_idx on public.interest_leads (profile_type);

alter table public.interest_leads enable row level security;

revoke all on table public.interest_leads from anon, authenticated;
grant insert on table public.interest_leads to anon;

create policy "Anonymous visitors can submit interest leads"
on public.interest_leads
for insert
to anon
with check (
  profile_type in ('learner', 'instructor')
  and source = 'landing'
  and char_length(full_name) between 2 and 100
  and char_length(email) between 3 and 254
);
