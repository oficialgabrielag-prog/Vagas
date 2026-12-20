-- Enforce manual review at database level, not only in the mobile UI.
-- Existing rows and their approval state are preserved.
create or replace function public.enforce_manual_content_review()
returns trigger language plpgsql security invoker set search_path=public
as $$
begin
  if auth.uid() is not null and public.is_cunene_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.approval_status := 'pending_review';
    new.approval_requested_at := coalesce(new.approval_requested_at, now());
    new.approved_at := null;
    new.approved_by := null;
  else
    if new.approval_status is distinct from old.approval_status then
      new.approval_status := 'pending_review';
      new.approval_requested_at := now();
    end if;
    new.approved_at := old.approved_at;
    new.approved_by := old.approved_by;
  end if;
  return new;
end;
$$;
drop trigger if exists companies_manual_review_guard on public.companies;
create trigger companies_manual_review_guard before insert or update on public.companies
for each row execute function public.enforce_manual_content_review();
drop trigger if exists jobs_manual_review_guard on public.jobs;
create trigger jobs_manual_review_guard before insert or update on public.jobs
for each row execute function public.enforce_manual_content_review();
drop trigger if exists marketplace_manual_review_guard on public.marketplace;
create trigger marketplace_manual_review_guard before insert or update on public.marketplace
for each row execute function public.enforce_manual_content_review();
drop trigger if exists recruitment_exams_manual_review_guard on public.recruitment_exams;
create trigger recruitment_exams_manual_review_guard before insert or update on public.recruitment_exams
for each row execute function public.enforce_manual_content_review();
