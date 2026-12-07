-- Staff can see when clients last opened each search (agency dashboard: "Client last in"). Applied 7 Dec 2026.
drop policy if exists "staff read last seen" on public.last_seen;
create policy "staff read last seen" on public.last_seen for select to authenticated using ((select private.is_staff()));
