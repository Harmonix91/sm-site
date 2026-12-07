-- Brief confirmations: a client confirms The Brief, and we keep who, when and exactly what they confirmed.
-- The database fills in the person, the time and a copy of the brief, so none of it can be faked from the page.
-- Rows can be added by anyone who can see the search, read by the same people, and removed only by staff.
create table if not exists public.brief_confirmations (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  name text not null default 'Someone',
  confirmed_at timestamptz not null default now(),
  snapshot jsonb not null default '{}'::jsonb
);
create index if not exists brief_confirmations_search_idx on public.brief_confirmations (search_id, confirmed_at);
alter table public.brief_confirmations enable row level security;

create or replace function private.fill_brief_confirmation()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_name text;
begin
  new.user_id := (select auth.uid());
  new.confirmed_at := now();
  select full_name into v_name from public.staff where user_id = new.user_id;
  if v_name is null then
    select c.full_name into v_name from public.client_contacts c join public.searches s on s.client_id = c.client_id
     where s.id = new.search_id and c.user_id = new.user_id limit 1;
  end if;
  new.name := coalesce(v_name, 'Someone');
  select coalesce(s.pages -> 'brief', '{}'::jsonb) into new.snapshot from public.searches s where s.id = new.search_id;
  return new;
end $$;
drop trigger if exists fill_brief_confirmation on public.brief_confirmations;
create trigger fill_brief_confirmation before insert on public.brief_confirmations
  for each row execute function private.fill_brief_confirmation();

drop policy if exists "read brief confirmations" on public.brief_confirmations;
create policy "read brief confirmations" on public.brief_confirmations for select to authenticated
  using (private.can_view_search(search_id));
drop policy if exists "confirm the brief" on public.brief_confirmations;
create policy "confirm the brief" on public.brief_confirmations for insert to authenticated
  with check (private.can_view_search(search_id) and private.page_open(search_id, 'brief'));
drop policy if exists "staff remove confirmations" on public.brief_confirmations;
create policy "staff remove confirmations" on public.brief_confirmations for delete to authenticated
  using ((select private.is_staff()));
