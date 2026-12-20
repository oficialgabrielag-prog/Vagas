-- Preserve existing approved records while requiring admin review for all new submissions.
alter table public.companies alter column approval_status set default 'pending_review';
alter table public.jobs alter column approval_status set default 'pending_review';
alter table public.marketplace alter column approval_status set default 'pending_review';
alter table public.recruitment_exams alter column approval_status set default 'pending_review';

drop policy if exists companies_public_read on public.companies;
create policy companies_public_read on public.companies for select to anon,authenticated
using (approval_status='approved' or id=(select auth.uid()) or user_id=((select auth.uid())::text) or public.is_cunene_admin());

drop policy if exists jobs_public_read on public.jobs;
create policy jobs_public_read on public.jobs for select to anon,authenticated
using ((approval_status='approved' and status='active') or company_id=(select auth.uid()) or public.is_cunene_admin());

drop policy if exists "Qualquer um pode ver marketplace" on public.marketplace;
create policy marketplace_public_read on public.marketplace for select to anon,authenticated
using ((approval_status='approved' and status='active') or company_id=(select auth.uid()) or public.is_cunene_admin());

drop policy if exists exams_read_published_or_owner on public.recruitment_exams;
create policy exams_read_published_or_owner on public.recruitment_exams for select to authenticated
using ((approval_status='approved' and status='published') or public.is_cunene_admin()
or exists(select 1 from public.companies c where c.id=recruitment_exams.company_id and (c.id=(select auth.uid()) or c.user_id=((select auth.uid())::text))));

drop policy if exists companies_admin_update on public.companies;
create policy companies_admin_update on public.companies for update to authenticated using (public.is_cunene_admin()) with check (public.is_cunene_admin());
drop policy if exists jobs_admin_update on public.jobs;
create policy jobs_admin_update on public.jobs for update to authenticated using (public.is_cunene_admin()) with check (public.is_cunene_admin());
drop policy if exists marketplace_admin_update on public.marketplace;
create policy marketplace_admin_update on public.marketplace for update to authenticated using (public.is_cunene_admin()) with check (public.is_cunene_admin());
drop policy if exists community_posts_admin_update on public.community_posts;
create policy community_posts_admin_update on public.community_posts for update to authenticated using (public.is_cunene_admin()) with check (public.is_cunene_admin());

do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
 and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
  alter publication supabase_realtime add table public.notifications;
 end if;
end $$;
