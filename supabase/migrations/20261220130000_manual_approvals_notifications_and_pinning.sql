-- Manual review for shops, jobs, products and recruitment tests.
-- Admin pinning with expiry and in-app broadcast notifications.
-- Additive-only: existing published records remain approved; new submissions explicitly request review.

alter table public.companies
  add column if not exists approval_status text not null default 'approved',
  add column if not exists approval_requested_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id),
  add column if not exists featured_until timestamptz;
alter table public.companies drop constraint if exists companies_approval_status_check;
alter table public.companies add constraint companies_approval_status_check check (approval_status in ('pending_review','approved','rejected'));

alter table public.jobs
  add column if not exists approval_status text not null default 'approved',
  add column if not exists approval_requested_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id),
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_until timestamptz;
alter table public.jobs drop constraint if exists jobs_approval_status_check;
alter table public.jobs add constraint jobs_approval_status_check check (approval_status in ('pending_review','approved','rejected'));

alter table public.marketplace
  add column if not exists approval_status text not null default 'approved',
  add column if not exists approval_requested_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id),
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_until timestamptz;
alter table public.marketplace drop constraint if exists marketplace_approval_status_check;
alter table public.marketplace add constraint marketplace_approval_status_check check (approval_status in ('pending_review','approved','rejected'));

alter table public.community_posts add column if not exists pinned_until timestamptz;
alter table public.recruitment_exams
  add column if not exists approval_status text not null default 'approved',
  add column if not exists approval_requested_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id);
alter table public.recruitment_exams drop constraint if exists recruitment_exams_approval_status_check;
alter table public.recruitment_exams add constraint recruitment_exams_approval_status_check check (approval_status in ('pending_review','approved','rejected'));

create index if not exists companies_approval_status_idx on public.companies(approval_status,created_at desc);
create index if not exists jobs_approval_status_idx on public.jobs(approval_status,created_at desc);
create index if not exists marketplace_approval_status_idx on public.marketplace(approval_status,created_at desc);
create index if not exists recruitment_exams_approval_status_idx on public.recruitment_exams(approval_status,created_at desc);

drop policy if exists notifications_admin_insert on public.notifications;
create policy notifications_admin_insert on public.notifications
for insert to authenticated with check (public.is_cunene_admin());

create or replace function public.admin_review_platform_content(
  p_entity_type text,p_entity_id uuid,p_approve boolean,p_admin_note text default null
) returns jsonb language plpgsql security invoker set search_path=public
as $$
declare
  v_admin uuid:=auth.uid(); v_owner uuid; v_title text;
  v_status text:=case when p_approve then 'approved' else 'rejected' end;
begin
  if v_admin is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem aprovar conteúdos.'; end if;
  if p_entity_type='company' then
    update public.companies set approval_status=v_status,approved_at=case when p_approve then now() else null end,
      approved_by=case when p_approve then v_admin else null end
      where id=p_entity_id returning user_id,name into v_owner,v_title;
    if not found then raise exception 'Loja ou empresa não encontrada.'; end if;
    insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
      values(v_owner,v_admin,'company_review',case when p_approve then 'Loja aprovada' else 'Pedido de loja recusado' end,
      case when p_approve then 'A tua loja/empresa foi aprovada. Já podes gerir a página, publicar produtos e novidades.' else coalesce(nullif(p_admin_note,''),'O pedido de criação da loja/empresa não foi aprovado.') end,'company',p_entity_id::text);
  elsif p_entity_type='job' then
    select company_id,titulo into v_owner,v_title from public.jobs where id=p_entity_id;
    if not found then raise exception 'Vaga não encontrada.'; end if;
    update public.jobs set approval_status=v_status,status=case when p_approve then 'active' else 'paused' end,
      approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end where id=p_entity_id;
    if v_owner is not null then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
      values(v_owner,v_admin,'job_review',case when p_approve then 'Vaga aprovada' else 'Vaga não aprovada' end,
      case when p_approve then 'A tua vaga "'||coalesce(v_title,'')||'" foi aprovada e já está visível.' else coalesce(nullif(p_admin_note,''),'A vaga não foi aprovada.') end,'job',p_entity_id::text); end if;
    if p_approve then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
      select id,v_admin,'new_job','Nova oportunidade de emprego','Foi publicada uma nova vaga: '||coalesce(v_title,'Nova oportunidade')||'.','job',p_entity_id::text from public.profiles where id<>v_admin; end if;
  elsif p_entity_type='product' then
    select company_id,titulo into v_owner,v_title from public.marketplace where id=p_entity_id;
    if not found then raise exception 'Produto não encontrado.'; end if;
    update public.marketplace set approval_status=v_status,status=case when p_approve then 'active' else 'paused' end,
      approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end where id=p_entity_id;
    if v_owner is not null then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
      values(v_owner,v_admin,'product_review',case when p_approve then 'Produto aprovado' else 'Produto não aprovado' end,
      case when p_approve then 'O teu produto "'||coalesce(v_title,'')||'" já está visível na loja.' else coalesce(nullif(p_admin_note,''),'O produto não foi aprovado.') end,'product',p_entity_id::text); end if;
    if p_approve then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
      select id,v_admin,'new_product','Novo produto disponível','Foi publicado um novo produto: '||coalesce(v_title,'Novo produto')||'.','product',p_entity_id::text from public.profiles where id<>v_admin; end if;
  elsif p_entity_type='exam' then
    select company_id,title into v_owner,v_title from public.recruitment_exams where id=p_entity_id;
    if not found then raise exception 'Teste não encontrado.'; end if;
    update public.recruitment_exams set approval_status=v_status,status=case when p_approve then 'published' else 'closed' end,
      approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end where id=p_entity_id;
    if v_owner is not null then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
      values(v_owner,v_admin,'exam_review',case when p_approve then 'Teste aprovado' else 'Teste não aprovado' end,
      case when p_approve then 'O teste "'||coalesce(v_title,'')||'" foi aprovado e publicado.' else coalesce(nullif(p_admin_note,''),'O teste não foi aprovado.') end,'exam',p_entity_id::text); end if;
  else raise exception 'Tipo de conteúdo não suportado.'; end if;
  return jsonb_build_object('entity_type',p_entity_type,'entity_id',p_entity_id,'approval_status',v_status);
end; $$;
revoke all on function public.admin_review_platform_content(text,uuid,boolean,text) from public;
grant execute on function public.admin_review_platform_content(text,uuid,boolean,text) to authenticated;

create or replace function public.admin_set_content_pin(p_entity_type text,p_entity_id text,p_pinned boolean,p_duration_days integer default 30)
returns boolean language plpgsql security invoker set search_path=public
as $$
declare v_admin uuid:=auth.uid(); v_until timestamptz;
begin
  if v_admin is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem fixar conteúdos.'; end if;
  if p_pinned and (p_duration_days is null or p_duration_days<1 or p_duration_days>3650) then raise exception 'Define um prazo entre 1 e 3650 dias.'; end if;
  v_until:=case when p_pinned then now()+make_interval(days=>p_duration_days) else null end;
  if p_entity_type='company' then update public.companies set is_featured=p_pinned,featured_at=case when p_pinned then now() else null end,featured_until=v_until where id=p_entity_id::uuid;
  elsif p_entity_type='job' then update public.jobs set is_pinned=p_pinned,pinned_at=case when p_pinned then now() else null end,pinned_until=v_until where id=p_entity_id::uuid;
  elsif p_entity_type='product' then update public.marketplace set is_pinned=p_pinned,pinned_at=case when p_pinned then now() else null end,pinned_until=v_until where id=p_entity_id::uuid;
  elsif p_entity_type='post' then update public.community_posts set is_pinned=p_pinned,pinned_at=case when p_pinned then now() else null end,pinned_until=v_until where id=p_entity_id;
  else raise exception 'Tipo de conteúdo não suportado.'; end if;
  return found;
end; $$;
revoke all on function public.admin_set_content_pin(text,text,boolean,integer) from public;
grant execute on function public.admin_set_content_pin(text,text,boolean,integer) to authenticated;

create or replace function public.admin_send_broadcast_notification(p_title text,p_message text)
returns integer language plpgsql security invoker set search_path=public
as $$
declare v_admin uuid:=auth.uid(); v_count integer;
begin
  if v_admin is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem enviar mensagens gerais.'; end if;
  if length(trim(coalesce(p_title,'')))<3 or length(trim(coalesce(p_title,'')))>120 then raise exception 'O título deve ter entre 3 e 120 caracteres.'; end if;
  if length(trim(coalesce(p_message,'')))<3 or length(trim(coalesce(p_message,'')))>2000 then raise exception 'A mensagem deve ter entre 3 e 2000 caracteres.'; end if;
  insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    select id,v_admin,'admin_broadcast',trim(p_title),trim(p_message),'announcement',null from public.profiles;
  get diagnostics v_count=row_count; return v_count;
end; $$;
revoke all on function public.admin_send_broadcast_notification(text,text) from public;
grant execute on function public.admin_send_broadcast_notification(text,text) to authenticated;


-- Enforce manual review at database level, not only in the mobile UI.
-- Existing rows are untouched. New non-admin submissions are always pending.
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
