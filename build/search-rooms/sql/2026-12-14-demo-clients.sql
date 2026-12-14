-- Demo clients for showing prospects (applied 14 Dec 2026)
alter table public.clients add column if not exists is_demo boolean not null default false;
-- private.notify_event(): returns early when the search belongs to a demo client, so demo rooms never send emails.
-- Demo account: prospect profiles, switched from Admin > Demos > Demo account (applied 14 Dec 2026)
alter table public.clients add column if not exists demo_short text, add column if not exists demo_people jsonb not null default '[]'::jsonb;
create table if not exists public.demo_profiles (id uuid primary key default gen_random_uuid(), name text not null, short_name text, owner_name text, offices text, logo_path text,
  brand_primary text check (brand_primary ~ '^#[0-9A-Fa-f]{6}$'), brand_accent text check (brand_accent ~ '^#[0-9A-Fa-f]{6}$'), people jsonb not null default '[]'::jsonb, created_at timestamptz not null default now());
alter table public.demo_profiles enable row level security;
create policy "staff manage demo profiles" on public.demo_profiles for all using ((select private.is_staff())) with check ((select private.is_staff()));
