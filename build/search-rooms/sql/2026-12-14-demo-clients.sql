-- Demo clients for showing prospects (applied 14 Dec 2026)
alter table public.clients add column if not exists is_demo boolean not null default false;
-- private.notify_event(): returns early when the search belongs to a demo client, so demo rooms never send emails.
