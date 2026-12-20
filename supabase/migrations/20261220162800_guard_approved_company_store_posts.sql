-- Store-specific feed posts are only allowed for approved company owners.
create or replace function public.guard_approved_company_store_post()
returns trigger language plpgsql security invoker set search_path=public
as $$
begin
  if new.author_type = 'empresa' then
    if auth.uid() is null or not exists (
      select 1 from public.companies c
      where c.approval_status='approved'
        and (c.id=auth.uid() or c.user_id=auth.uid()::text)
    ) then
      raise exception 'A loja/empresa precisa de aprovação do administrador antes de publicar novidades.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists community_posts_company_approval_guard on public.community_posts;
create trigger community_posts_company_approval_guard
before insert on public.community_posts
for each row execute function public.guard_approved_company_store_post();