alter table public.companies add column if not exists is_featured boolean not null default false, add column if not exists featured_at timestamptz;
create index if not exists companies_featured_idx on public.companies(is_featured desc,featured_at desc nulls last,created_at desc);
create or replace function public.admin_set_company_featured(p_company_id uuid,p_featured boolean)
returns boolean language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem destacar empresas.';end if;
 update public.companies set is_featured=coalesce(p_featured,false),featured_at=case when coalesce(p_featured,false) then now() else null end where id=p_company_id;
 return found;
end;$$;
revoke all on function public.admin_set_company_featured(uuid,boolean) from public;
grant execute on function public.admin_set_company_featured(uuid,boolean) to authenticated;