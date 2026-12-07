-- Tickable agreed actions and "Update <client>" (applied 7 Dec 2026).
-- search_actions: whose action it is, a due date, and who ticked it off and when.
-- tick_action: the only way a client contact can change an action. It sends no emails.
-- search_updates: a record of each update emailed to the client by the send-update function.

alter table public.search_actions
  add column if not exists side text not null default 'us' check (side in ('client', 'us')),
  add column if not exists due_on date,
  add column if not exists done_at timestamptz,
  add column if not exists done_by uuid references auth.users (id) on delete set null,
  add column if not exists done_name text,
  add column if not exists created_at timestamptz not null default now();

-- Tick or untick an action.
-- Staff can tick anything. Client contacts can tick only the client's own actions on searches they can view.
-- Only the person who ticked it, or staff, can untick it.
create or replace function public.tick_action(p_id uuid, p_done boolean)
returns public.search_actions
language plpgsql security definer set search_path to '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_staff boolean := private.is_staff();
  v_row public.search_actions;
  v_name text;
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  select * into v_row from public.search_actions where id = p_id for update;
  if not found or not private.can_view_search(v_row.search_id) then
    raise exception 'Action not found.';
  end if;
  if not v_staff then
    if v_row.side <> 'client' then raise exception 'Only Sonder & Metric can tick this action.'; end if;
    if not p_done and v_row.status = 'Done' and v_row.done_by is distinct from v_uid then
      raise exception 'Only the person who ticked this can untick it.';
    end if;
  end if;

  if p_done then
    if v_row.status = 'Done' then return v_row; end if;
    select full_name into v_name from public.staff where user_id = v_uid;
    if v_name is null then
      select c.full_name into v_name from public.client_contacts c join public.searches s on s.client_id = c.client_id
       where s.id = v_row.search_id and c.user_id = v_uid limit 1;
    end if;
    update public.search_actions
       set status = 'Done', done_at = now(), done_by = v_uid, done_name = coalesce(v_name, 'Someone')
     where id = p_id returning * into v_row;
  else
    update public.search_actions
       set status = 'Open', done_at = null, done_by = null, done_name = null
     where id = p_id returning * into v_row;
  end if;
  return v_row;
end $$;

revoke all on function public.tick_action(uuid, boolean) from public, anon;
grant execute on function public.tick_action(uuid, boolean) to authenticated;

-- Updates emailed to the client. Written by the send-update function after Resend accepts the email.
create table if not exists public.search_updates (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches (id) on delete cascade,
  sent_at timestamptz not null default now(),
  sent_by uuid references auth.users (id) on delete set null,
  sent_by_name text,
  recipients text[] not null default '{}',
  note text,
  lines jsonb not null default '[]'::jsonb,
  snapshot jsonb not null default '{}'::jsonb
);
create index if not exists search_updates_search_sent on public.search_updates (search_id, sent_at desc);
alter table public.search_updates enable row level security;

drop policy if exists "staff read updates" on public.search_updates;
create policy "staff read updates" on public.search_updates for select to authenticated using ((select private.is_staff()));
drop policy if exists "staff add updates" on public.search_updates;
create policy "staff add updates" on public.search_updates for insert to authenticated with check ((select private.is_staff()));
