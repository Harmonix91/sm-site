-- Client Interviews (14 Dec 2026).
-- search_interviews: one row per candidate per stage (booked by staff).
-- interview_feedback: one row per panel member per interview. A panel member sees the others'
--   scores only once they have sent their own; a company admin who was not on that panel sees all
--   sent feedback; a hiring-team member sees only interviews they sat on. Drafts are private.
-- search_offers: the offer for a candidate, with the steps to a start date.
-- Clients write only through the functions below (submit_feedback, request_call, set_outcome,
-- approve_offer), which check who they are. Staff write the tables directly.

-- An earlier, empty sketch of search_interviews (candidate as text) is replaced.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'search_interviews' and column_name = 'candidate')
     and not exists (select 1 from public.search_interviews) then
    drop table public.search_interviews cascade;
  end if;
end $$;

create table if not exists public.search_interviews (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches(id) on delete cascade,
  candidate_id uuid not null references public.search_candidates(id) on delete cascade,
  stage text not null,
  starts_at timestamptz,
  place text,
  panel text[] not null default '{}',
  status text not null default 'booked' check (status in ('booked', 'done', 'cancelled')),
  pack jsonb not null default '{}'::jsonb,
  cand_after text,
  outcome text check (outcome in ('through', 'hold', 'no')),
  outcome_by uuid,
  outcome_name text,
  outcome_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists search_interviews_search on public.search_interviews (search_id);
create index if not exists search_interviews_cand on public.search_interviews (candidate_id);

create table if not exists public.interview_feedback (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.search_interviews(id) on delete cascade,
  search_id uuid not null references public.searches(id) on delete cascade,
  panellist text not null,
  user_id uuid,
  source text not null default 'self' check (source in ('self', 'call')),
  entered_by uuid,
  scores jsonb not null default '[]'::jsonb,
  call text check (call in ('through', 'talk', 'no')),
  note text,
  status text not null default 'draft' check (status in ('draft', 'sent', 'call')),
  call_slot text,
  sent_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (interview_id, panellist)
);
create index if not exists interview_feedback_search on public.interview_feedback (search_id);

create table if not exists public.search_offers (
  candidate_id uuid primary key references public.search_candidates(id) on delete cascade,
  search_id uuid not null references public.searches(id) on delete cascade,
  now_pkg text, wants_pkg text, suggest_pkg text, notice text, start_note text, note text,
  steps jsonb not null default '{}'::jsonb,
  approved_by uuid, approved_name text, approved_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists search_offers_search on public.search_offers (search_id);

alter table public.search_interviews enable row level security;
alter table public.interview_feedback enable row level security;
alter table public.search_offers enable row level security;

-- The signed-in client's name on this search (matched against panel names)
create or replace function private.my_name(p_search uuid) returns text
language sql stable security definer set search_path to '' as $$
  select c.full_name from public.client_contacts c join public.searches s on s.client_id = c.client_id
   where s.id = p_search and c.user_id = (select auth.uid()) and c.has_access limit 1;
$$;
create or replace function private.on_panel(p_interview uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.search_interviews i
    where i.id = p_interview and lower(private.my_name(i.search_id)) = any (select lower(x) from unnest(i.panel) x));
$$;
create or replace function private.can_see_feedback(p_interview uuid, p_search uuid, p_user uuid, p_panellist text, p_status text) returns boolean
language sql stable security definer set search_path to '' as $$
  select private.is_staff() or (
    private.can_view_search(p_search) and private.page_open(p_search, 'interviews') and (
      p_user = (select auth.uid())
      or lower(p_panellist) = lower(private.my_name(p_search))
      or (p_status = 'sent' and (
            (private.on_panel(p_interview) and exists (select 1 from public.interview_feedback f
               where f.interview_id = p_interview and f.status = 'sent' and lower(f.panellist) = lower(private.my_name(p_search))))
            or (not private.on_panel(p_interview) and private.is_search_admin(p_search))))));
$$;

drop policy if exists "read interviews" on public.search_interviews;
create policy "read interviews" on public.search_interviews for select
  using (private.can_view_search(search_id) and private.page_open(search_id, 'interviews'));
drop policy if exists "staff write interviews" on public.search_interviews;
create policy "staff write interviews" on public.search_interviews for all
  using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "read feedback" on public.interview_feedback;
create policy "read feedback" on public.interview_feedback for select
  using (private.can_see_feedback(interview_id, search_id, user_id, panellist, status));
drop policy if exists "staff write feedback" on public.interview_feedback;
create policy "staff write feedback" on public.interview_feedback for all
  using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "read offers" on public.search_offers;
create policy "read offers" on public.search_offers for select
  using (private.can_view_search(search_id) and private.page_open(search_id, 'interviews'));
drop policy if exists "staff write offers" on public.search_offers;
create policy "staff write offers" on public.search_offers for all
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- A panel member sends (or saves) their own feedback
create or replace function public.submit_feedback(p_interview uuid, p_scores jsonb, p_call text, p_note text, p_send boolean)
returns void language plpgsql security definer set search_path to '' as $$
declare v_i public.search_interviews; v_name text;
begin
  select * into v_i from public.search_interviews where id = p_interview;
  if v_i.id is null or not private.can_view_search(v_i.search_id) or not private.page_open(v_i.search_id, 'interviews') then raise exception 'Interview not found.'; end if;
  if not private.on_panel(p_interview) then raise exception 'Only the interview panel can give feedback on this interview.'; end if;
  v_name := private.my_name(v_i.search_id);
  insert into public.interview_feedback (interview_id, search_id, panellist, user_id, source, scores, call, note, status, sent_at, updated_at)
  values (p_interview, v_i.search_id, v_name, (select auth.uid()), 'self', coalesce(p_scores, '[]'::jsonb), nullif(p_call, ''), p_note,
          case when p_send then 'sent' else 'draft' end, case when p_send then now() end, now())
  on conflict (interview_id, panellist) do update set user_id = excluded.user_id, source = 'self', entered_by = null,
    scores = excluded.scores, call = excluded.call, note = excluded.note,
    status = case when p_send then 'sent' when interview_feedback.status = 'sent' then 'sent' else 'draft' end,
    sent_at = coalesce(interview_feedback.sent_at, excluded.sent_at), updated_at = now();
end $$;

-- A panel member asks Josh to call and take their feedback instead
create or replace function public.request_call(p_interview uuid, p_slot text)
returns void language plpgsql security definer set search_path to '' as $$
declare v_i public.search_interviews; v_name text;
begin
  select * into v_i from public.search_interviews where id = p_interview;
  if v_i.id is null or not private.can_view_search(v_i.search_id) or not private.on_panel(p_interview) then raise exception 'Only the interview panel can ask for a call on this interview.'; end if;
  v_name := private.my_name(v_i.search_id);
  insert into public.interview_feedback (interview_id, search_id, panellist, user_id, status, call_slot, updated_at)
  values (p_interview, v_i.search_id, v_name, (select auth.uid()), 'call', p_slot, now())
  on conflict (interview_id, panellist) do update set status = case when interview_feedback.status = 'sent' then 'sent' else 'call' end,
    call_slot = excluded.call_slot, updated_at = now();
end $$;

-- Who goes through: a company admin, or anyone on that interview's panel
create or replace function public.set_outcome(p_interview uuid, p_outcome text)
returns void language plpgsql security definer set search_path to '' as $$
declare v_i public.search_interviews; v_name text;
begin
  select * into v_i from public.search_interviews where id = p_interview;
  if v_i.id is null or not private.can_view_search(v_i.search_id) or not private.page_open(v_i.search_id, 'interviews') then raise exception 'Interview not found.'; end if;
  if not (private.is_search_admin(v_i.search_id) or private.on_panel(p_interview)) then raise exception 'Only the panel or a company admin can decide this.'; end if;
  if p_outcome is not null and p_outcome not in ('through', 'hold', 'no') then raise exception 'Unknown decision.'; end if;
  select full_name into v_name from public.staff where user_id = (select auth.uid());
  v_name := coalesce(v_name, private.my_name(v_i.search_id), 'Someone');
  update public.search_interviews set outcome = p_outcome, outcome_by = (select auth.uid()), outcome_name = v_name,
    outcome_at = now(), status = case when status = 'booked' then 'done' else status end, updated_at = now() where id = p_interview;
end $$;

-- The client approves the offer we suggest
create or replace function public.approve_offer(p_candidate uuid)
returns void language plpgsql security definer set search_path to '' as $$
declare v_o public.search_offers; v_name text;
begin
  select * into v_o from public.search_offers where candidate_id = p_candidate;
  if v_o.candidate_id is null or not private.can_view_search(v_o.search_id) or not private.page_open(v_o.search_id, 'interviews') then raise exception 'Offer not found.'; end if;
  select full_name into v_name from public.staff where user_id = (select auth.uid());
  v_name := coalesce(v_name, private.my_name(v_o.search_id), 'Someone');
  update public.search_offers set approved_by = (select auth.uid()), approved_name = v_name, approved_at = now(),
    steps = steps || jsonb_build_object('approved', jsonb_build_object('at', now(), 'by', v_name)), updated_at = now()
   where candidate_id = p_candidate;
end $$;

revoke all on function public.submit_feedback(uuid, jsonb, text, text, boolean) from public, anon;
revoke all on function public.request_call(uuid, text) from public, anon;
revoke all on function public.set_outcome(uuid, text) from public, anon;
revoke all on function public.approve_offer(uuid) from public, anon;
grant execute on function public.submit_feedback(uuid, jsonb, text, text, boolean) to authenticated;
grant execute on function public.request_call(uuid, text) to authenticated;
grant execute on function public.set_outcome(uuid, text) to authenticated;
grant execute on function public.approve_offer(uuid) to authenticated;

-- When the candidate accepts, the fee stage for acceptance moves to "Due next" on Our Agreement
create or replace function private.offer_accepted() returns trigger
language plpgsql security definer set search_path to '' as $$
declare v_c jsonb; v_st jsonb; v_i int; v_pick int := null;
begin
  if (new.steps ? 'accepted') and not (coalesce(case when tg_op = 'UPDATE' then old.steps end, '{}'::jsonb) ? 'accepted') then
    select content into v_c from public.search_agreements where search_id = new.search_id;
    v_st := coalesce(v_c -> 'stages', '[]'::jsonb);
    for v_i in 0 .. jsonb_array_length(v_st) - 1 loop
      if (v_st -> v_i ->> 'k') ~* 'accept' then v_pick := v_i; end if;
    end loop;
    if v_pick is null and jsonb_array_length(v_st) > 0 then v_pick := jsonb_array_length(v_st) - 1; end if;
    if v_pick is not null and coalesce(v_st -> v_pick ->> 'status', '') = 'later' then
      update public.search_agreements set content = jsonb_set(content, array['stages', v_pick::text, 'status'], '"due"'), updated_at = now()
       where search_id = new.search_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists offer_accepted on public.search_offers;
create trigger offer_accepted after insert or update of steps on public.search_offers for each row execute function private.offer_accepted();

-- Keep the search's "last updated" fresh
drop trigger if exists touch_search on public.search_interviews;
create trigger touch_search after insert or update or delete on public.search_interviews for each row execute function private.touch_search();
drop trigger if exists touch_search on public.interview_feedback;
create trigger touch_search after insert or update or delete on public.interview_feedback for each row execute function private.touch_search();
drop trigger if exists touch_search on public.search_offers;
create trigger touch_search after insert or update or delete on public.search_offers for each row execute function private.touch_search();

-- Instant emails to Sonder & Metric: feedback sent, a call asked for, who goes through, offer approved
create or replace function private.notify_event()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_body jsonb;
begin
  -- Demo rooms shown to prospects never send emails
  if exists (select 1 from public.searches s join public.clients c on c.id = s.client_id where s.id = new.search_id and c.is_demo) then
    return new;
  end if;
  if tg_table_name = 'decisions' then
    v_body := jsonb_build_object('kind', 'decision', 'candidate_id', new.candidate_id, 'user_id', new.user_id);
  elsif tg_table_name = 'comments' then
    v_body := jsonb_build_object('kind', 'comment', 'id', new.id);
  elsif tg_table_name = 'brief_confirmations' then
    v_body := jsonb_build_object('kind', 'brief_confirmed', 'id', new.id);
  elsif tg_table_name = 'interview_feedback' then
    v_body := jsonb_build_object('kind', 'feedback', 'id', new.id);
  elsif tg_table_name = 'search_interviews' then
    v_body := jsonb_build_object('kind', 'outcome', 'id', new.id);
  elsif tg_table_name = 'search_offers' then
    v_body := jsonb_build_object('kind', 'offer_approved', 'candidate_id', new.candidate_id);
  else
    return new;
  end if;
  perform net.http_post(url := 'https://dlhotaxoeaxitfwvtquq.supabase.co/functions/v1/notify', body := v_body, headers := '{"Content-Type":"application/json"}'::jsonb);
  return new;
end $$;
drop trigger if exists notify_feedback on public.interview_feedback;
create trigger notify_feedback after insert or update of status on public.interview_feedback for each row
  when (new.status in ('sent', 'call') and new.source = 'self') execute function private.notify_event();
drop trigger if exists notify_outcome on public.search_interviews;
create trigger notify_outcome after update of outcome on public.search_interviews for each row
  when (new.outcome is not null and new.outcome is distinct from old.outcome) execute function private.notify_event();
drop trigger if exists notify_offer on public.search_offers;
create trigger notify_offer after update of approved_at on public.search_offers for each row
  when (new.approved_at is not null and old.approved_at is null) execute function private.notify_event();

-- 9am the day after an interview: a reminder to each panel member who has not sent feedback.
-- pg_cron runs in UTC, so it fires at 08:00 and 09:00 UTC and the function only sends at 9am London time.
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'interview-feedback-reminders';
select cron.schedule('interview-feedback-reminders', '0 8,9 * * *',
  $c$select net.http_post(url := 'https://dlhotaxoeaxitfwvtquq.supabase.co/functions/v1/notify', body := '{"kind":"reminders"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)$c$);

-- Who has sent feedback (names and status only, never scores), so the page can say
-- "Feedback 1 of 2" and "Alison has sent her scores" without showing them
create or replace function public.feedback_status(p_search uuid)
returns table (interview_id uuid, panellist text, status text, sent_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select f.interview_id, f.panellist, f.status, f.sent_at from public.interview_feedback f
   where f.search_id = p_search and f.status in ('sent', 'call')
     and private.can_view_search(p_search) and private.page_open(p_search, 'interviews');
$$;
revoke all on function public.feedback_status(uuid) from public, anon;
grant execute on function public.feedback_status(uuid) to authenticated;
