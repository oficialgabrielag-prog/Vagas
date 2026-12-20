-- Do not allow approval of jobs, products or exams owned by an unapproved company.
create or replace function public.admin_review_platform_content(
  p_entity_type text,p_entity_id uuid,p_approve boolean,p_admin_note text default null
) returns jsonb language plpgsql security invoker set search_path=public
as $$
declare v_admin uuid:=auth.uid(); v_owner uuid; v_title text; v_status text:=case when p_approve then 'approved' else 'rejected' end;
begin
  if v_admin is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem aprovar conteúdos.'; end if;
  if p_entity_type='company' then
    update public.companies set approval_status=v_status,approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end
    where id=p_entity_id returning id,name into v_owner,v_title;
    if not found then raise exception 'Loja ou empresa não encontrada.'; end if;
    insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    values(v_owner,v_admin,'company_review',case when p_approve then 'Loja aprovada' else 'Pedido de loja recusado' end,
    case when p_approve then 'A tua loja/empresa foi aprovada. Já podes gerir a página, publicar produtos e novidades.' else coalesce(nullif(p_admin_note,''),'O pedido de criação da loja/empresa não foi aprovado.') end,'company',p_entity_id::text);
  elsif p_entity_type='job' then
    select company_id,titulo into v_owner,v_title from public.jobs where id=p_entity_id;
    if not found then raise exception 'Vaga não encontrada.'; end if;
    if p_approve and not exists(select 1 from public.companies where id=v_owner and approval_status='approved') then raise exception 'A empresa responsável precisa de estar aprovada antes da publicação da vaga.'; end if;
    update public.jobs set approval_status=v_status,status=case when p_approve then 'active' else 'paused' end,approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end where id=p_entity_id;
    if v_owner is not null then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    values(v_owner,v_admin,'job_review',case when p_approve then 'Vaga aprovada' else 'Vaga não aprovada' end,
    case when p_approve then 'A tua vaga "'||coalesce(v_title,'')||'" foi aprovada e já está visível.' else coalesce(nullif(p_admin_note,''),'A vaga não foi aprovada.') end,'job',p_entity_id::text); end if;
    if p_approve then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    select id,v_admin,'new_job','Nova oportunidade de emprego','Foi publicada uma nova vaga: '||coalesce(v_title,'Nova oportunidade')||'.','job',p_entity_id::text from public.profiles where id<>v_admin; end if;
  elsif p_entity_type='product' then
    select company_id,titulo into v_owner,v_title from public.marketplace where id=p_entity_id;
    if not found then raise exception 'Produto não encontrado.'; end if;
    if p_approve and not exists(select 1 from public.companies where id=v_owner and approval_status='approved') then raise exception 'A loja/empresa responsável precisa de estar aprovada antes da publicação do produto.'; end if;
    update public.marketplace set approval_status=v_status,status=case when p_approve then 'active' else 'paused' end,approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end where id=p_entity_id;
    if v_owner is not null then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    values(v_owner,v_admin,'product_review',case when p_approve then 'Produto aprovado' else 'Produto não aprovado' end,
    case when p_approve then 'O teu produto "'||coalesce(v_title,'')||'" já está visível na loja.' else coalesce(nullif(p_admin_note,''),'O produto não foi aprovado.') end,'product',p_entity_id::text); end if;
    if p_approve then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    select id,v_admin,'new_product','Novo produto disponível','Foi publicado um novo produto: '||coalesce(v_title,'Novo produto')||'.','product',p_entity_id::text from public.profiles where id<>v_admin; end if;
  elsif p_entity_type='exam' then
    select company_id,title into v_owner,v_title from public.recruitment_exams where id=p_entity_id;
    if not found then raise exception 'Teste não encontrado.'; end if;
    if p_approve and not exists(select 1 from public.companies where id=v_owner and approval_status='approved') then raise exception 'A empresa responsável precisa de estar aprovada antes da publicação do teste.'; end if;
    update public.recruitment_exams set approval_status=v_status,status=case when p_approve then 'published' else 'closed' end,approved_at=case when p_approve then now() else null end,approved_by=case when p_approve then v_admin else null end where id=p_entity_id;
    if v_owner is not null then insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
    values(v_owner,v_admin,'exam_review',case when p_approve then 'Teste aprovado' else 'Teste não aprovado' end,
    case when p_approve then 'O teste "'||coalesce(v_title,'')||'" foi aprovado e publicado.' else coalesce(nullif(p_admin_note,''),'O teste não foi aprovado.') end,'exam',p_entity_id::text); end if;
  else raise exception 'Tipo de conteúdo não suportado.'; end if;
  return jsonb_build_object('entity_type',p_entity_type,'entity_id',p_entity_id,'approval_status',v_status);
end; $$;
revoke all on function public.admin_review_platform_content(text,uuid,boolean,text) from public;
grant execute on function public.admin_review_platform_content(text,uuid,boolean,text) to authenticated;