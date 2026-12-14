-- Paid highlights for products and community posts. Additive only.
alter table public.marketplace_plan_requests
  add column if not exists target_post_id text
  references public.community_posts(id) on delete set null;

create table if not exists public.community_post_promotions (
  id uuid primary key default gen_random_uuid(),
  post_id text not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null unique references public.marketplace_plan_requests(id),
  promotion_type text not null check (promotion_type in ('featured','sponsored')),
  status text not null default 'active' check (status in ('active','expired','suspended')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.community_post_promotions enable row level security;
drop policy if exists "Active community post promotions are public" on public.community_post_promotions;
create policy "Active community post promotions are public" on public.community_post_promotions
for select using ((status='active' and expires_at>now()) or public.is_cunene_admin());
drop policy if exists "Admins insert community post promotions" on public.community_post_promotions;
create policy "Admins insert community post promotions" on public.community_post_promotions
for insert to authenticated with check (public.is_cunene_admin());
grant select, insert on public.community_post_promotions to authenticated;
grant select on public.community_post_promotions to anon;

create or replace function public.set_marketplace_request_plan_snapshot()
returns trigger language plpgsql security invoker set search_path=public
as $mp_trigger$
declare v_plan public.marketplace_plan_catalog%rowtype;
begin
  select * into v_plan from public.marketplace_plan_catalog where code=new.plan_code and is_active=true;
  if not found then raise exception 'Este plano não está disponível.'; end if;
  new.plan_name:=v_plan.name; new.amount:=v_plan.amount; new.currency:=v_plan.currency; new.duration_days:=v_plan.duration_days;
  if v_plan.benefit_type='store_pro' then
    new.target_product_id:=null; new.target_post_id:=null;
  else
    if (new.target_product_id is null) = (new.target_post_id is null) then
      raise exception 'Selecciona um produto ou uma publicação para promover.';
    end if;
    if new.target_product_id is not null and not exists (
      select 1 from public.marketplace mp where mp.id=new.target_product_id and mp.company_id=auth.uid()
    ) then raise exception 'O produto seleccionado não pertence à tua conta.'; end if;
    if new.target_post_id is not null and not exists (
      select 1 from public.community_posts cp where cp.id=new.target_post_id and cp.author_id=auth.uid()
    ) then raise exception 'A publicação seleccionada não pertence à tua conta.'; end if;
  end if;
  return new;
end;
$mp_trigger$;

create or replace function public.admin_review_marketplace_request(
  p_request_id uuid,p_approve boolean,p_admin_note text default null
) returns jsonb language plpgsql security invoker set search_path=public
as $$
declare
  v_admin uuid:=auth.uid(); v_request public.marketplace_plan_requests%rowtype;
  v_expires timestamptz; v_plan public.marketplace_plan_catalog%rowtype;
begin
  if v_admin is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem rever pagamentos.'; end if;
  select * into v_request from public.marketplace_plan_requests where id=p_request_id for update;
  if not found then raise exception 'Pedido de pagamento não encontrado.'; end if;
  if v_request.status<>'pending' then raise exception 'Este pedido já foi revisto.'; end if;
  if not p_approve then
    update public.marketplace_plan_requests set status='rejected',admin_note=p_admin_note,reviewed_at=now(),reviewed_by=v_admin where id=p_request_id;
    return jsonb_build_object('status','rejected','request_id',p_request_id);
  end if;
  select * into v_plan from public.marketplace_plan_catalog where code=v_request.plan_code;
  if not found then raise exception 'Plano não encontrado.'; end if;
  v_expires:=now()+make_interval(days=>v_request.duration_days);
  if v_plan.benefit_type='store_pro' then
    insert into public.marketplace_subscriptions(user_id,request_id,plan_code,plan_name,status,starts_at,expires_at)
    values(v_request.user_id,v_request.id,v_request.plan_code,v_request.plan_name,'active',now(),v_expires);
  elsif v_request.target_post_id is not null then
    insert into public.community_post_promotions(post_id,user_id,request_id,promotion_type,status,starts_at,expires_at)
    values(v_request.target_post_id,v_request.user_id,v_request.id,case when v_plan.benefit_type='sponsored_campaign' then 'sponsored' else 'featured' end,'active',now(),v_expires);
  else
    if v_request.target_product_id is null then raise exception 'O pedido não tem conteúdo associado.'; end if;
    insert into public.marketplace_product_promotions(product_id,user_id,request_id,promotion_type,status,starts_at,expires_at)
    values(v_request.target_product_id,v_request.user_id,v_request.id,case when v_plan.benefit_type='sponsored_campaign' then 'sponsored' else 'featured' end,'active',now(),v_expires);
  end if;
  update public.marketplace_plan_requests set status='approved',admin_note=p_admin_note,reviewed_at=now(),reviewed_by=v_admin,activated_at=now(),expires_at=v_expires where id=p_request_id;
  return jsonb_build_object('status','approved','request_id',p_request_id,'expires_at',v_expires);
end;
$$;
revoke all on function public.admin_review_marketplace_request(uuid,boolean,text) from public;
grant execute on function public.admin_review_marketplace_request(uuid,boolean,text) to authenticated;
