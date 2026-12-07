-- Instant emails to Sonder & Metric (applied 7 Dec 2026).
-- Triggers on comments, brief_confirmations and decisions call the `notify` edge function
-- (source: build/your-search/functions/notify/index.ts) with ids only.
-- notify_log records what has been emailed, so nothing is sent twice.
create extension if not exists pg_net with schema extensions;
create table if not exists public.notify_log (event_key text primary key, sent_at timestamptz not null default now(), value text);
alter table public.notify_log enable row level security;

create or replace function private.notify_event()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_body jsonb;
begin
  if tg_table_name = 'decisions' then
    v_body := jsonb_build_object('kind', 'decision', 'candidate_id', new.candidate_id, 'user_id', new.user_id);
  elsif tg_table_name = 'comments' then
    v_body := jsonb_build_object('kind', 'comment', 'id', new.id);
  elsif tg_table_name = 'brief_confirmations' then
    v_body := jsonb_build_object('kind', 'brief_confirmed', 'id', new.id);
  else
    return new;
  end if;
  perform net.http_post(url := 'https://dlhotaxoeaxitfwvtquq.supabase.co/functions/v1/notify', body := v_body, headers := '{"Content-Type":"application/json"}'::jsonb);
  return new;
end $$;

drop trigger if exists notify_comment on public.comments;
create trigger notify_comment after insert on public.comments for each row execute function private.notify_event();
drop trigger if exists notify_brief_confirmed on public.brief_confirmations;
create trigger notify_brief_confirmed after insert on public.brief_confirmations for each row execute function private.notify_event();
drop trigger if exists notify_decision on public.decisions;
create trigger notify_decision after insert or update of decision on public.decisions for each row
  when (new.decision is not null) execute function private.notify_event();
