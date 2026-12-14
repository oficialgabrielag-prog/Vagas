-- Marketplace monetization: manual payment review and activation.
-- Additive migration: does not modify or delete existing marketplace data.

create table if not exists public.marketplace_plan_catalog (
  code text primary key,
  name text not null,
  description text not null default '',
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'AOA',
  duration_days integer not null check (duration_days > 0),
  benefit_type text not null check (benefit_type in ('product_feature','store_pro','sponsored_campaign')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.marketplace_plan_catalog
  (code,name,description,amount,currency,duration_days,benefit_type,sort_order)
values
  ('product_feature_24h','Produto em destaque · 24 horas','Dá maior visibilidade a um produto durante 24 horas.',500,'AOA',1,'product_feature',1),
  ('product_feature_7d','Produto em destaque · 7 dias','Promove um produto durante sete dias.',2000,'AOA',7,'product_feature',2),
  ('store_pro_30d','Loja Profissional · 30 dias','Dá à loja uma presença profissional durante 30 dias.',5000,'AOA',30,'store_pro',3),
  ('sponsored_campaign_7d','Campanha patrocinada · 7 dias','Divulgação reforçada de um produto ou oferta durante sete dias.',10000,'AOA',7,'sponsored_campaign',4)
on conflict (code) do nothing;

create table if not exists public.marketplace_payment_settings (
  id boolean primary key default true check (id = true),
  payment_details text not null default '',
  payment_instructions text not null default 'Escolha um plano, efectue o pagamento pelos dados indicados e envie o comprovativo. A activação depende da confirmação manual do administrador.',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.marketplace_payment_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.marketplace_plan_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null references public.marketplace_plan_catalog(code),
  plan_name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'AOA',
  duration_days integer not null check (duration_days > 0),
  target_product_id text references public.marketplace_products(id) on delete set null,
  payment_method text not null,
  payer_name text not null,
  transaction_reference text not null,
  proof_url text,
  customer_note text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  activated_at timestamptz,
  expires_at timestamptz
);

create table if not exists public.marketplace_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null unique references public.marketplace_plan_requests(id),
  plan_code text not null,
  plan_name text not null,
  status text not null default 'active' check (status in ('active','expired','cancelled')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_product_promotions (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.marketplace_products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null unique references public.marketplace_plan_requests(id),
  promotion_type text not null check (promotion_type in ('featured','sponsored')),
  status text not null default 'active' check (status in ('active','expired','suspended')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.marketplace_plan_catalog enable row level security;
alter table public.marketplace_payment_settings enable row level security;
alter table public.marketplace_plan_requests enable row level security;
alter table public.marketplace_subscriptions enable row level security;
alter table public.marketplace_product_promotions enable row level security;

drop policy if exists "Marketplace plans are public" on public.marketplace_plan_catalog;
create policy "Marketplace plans are public" on public.marketplace_plan_catalog
for select using (is_active = true or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));
drop policy if exists "Admins manage marketplace plans" on public.marketplace_plan_catalog;
create policy "Admins manage marketplace plans" on public.marketplace_plan_catalog
for all using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Payment instructions are readable" on public.marketplace_payment_settings;
create policy "Payment instructions are readable" on public.marketplace_payment_settings
for select using (true);
drop policy if exists "Admins manage payment instructions" on public.marketplace_payment_settings;
create policy "Admins manage payment instructions" on public.marketplace_payment_settings
for all using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Users read own marketplace requests" on public.marketplace_plan_requests;
create policy "Users read own marketplace requests" on public.marketplace_plan_requests
for select using (auth.uid() = user_id or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));
drop policy if exists "Users submit own marketplace requests" on public.marketplace_plan_requests;
create policy "Users submit own marketplace requests" on public.marketplace_plan_requests
for insert with check (auth.uid() = user_id and status = 'pending');
drop policy if exists "Admins review marketplace requests" on public.marketplace_plan_requests;
create policy "Admins review marketplace requests" on public.marketplace_plan_requests
for update using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Users read own marketplace subscriptions" on public.marketplace_subscriptions;
create policy "Users read own marketplace subscriptions" on public.marketplace_subscriptions
for select using (auth.uid() = user_id or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));
drop policy if exists "Active product promotions are public" on public.marketplace_product_promotions;
create policy "Active product promotions are public" on public.marketplace_product_promotions
for select using ((status = 'active' and expires_at > now()) or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));

create or replace function public.admin_review_marketplace_request(
  p_request_id uuid,
  p_approve boolean,
  p_admin_note text default null
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_request public.marketplace_plan_requests%rowtype;
  v_expires timestamptz;
  v_plan public.marketplace_plan_catalog%rowtype;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.role = 'admin'
  ) then
    raise exception 'Apenas administradores podem rever pagamentos.';
  end if;

  select * into v_request
  from public.marketplace_plan_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'Pedido de pagamento não encontrado.'; end if;
  if v_request.status <> 'pending' then raise exception 'Este pedido já foi revisto.'; end if;

  if not p_approve then
    update public.marketplace_plan_requests
      set status = 'rejected', admin_note = p_admin_note,
          reviewed_at = now(), reviewed_by = v_admin
      where id = p_request_id;
    return jsonb_build_object('status','rejected','request_id',p_request_id);
  end if;

  select * into v_plan from public.marketplace_plan_catalog where code = v_request.plan_code;
  if not found then raise exception 'Plano não encontrado.'; end if;
  v_expires := now() + make_interval(days => v_request.duration_days);

  if v_plan.benefit_type = 'store_pro' then
    insert into public.marketplace_subscriptions
      (user_id,request_id,plan_code,plan_name,status,starts_at,expires_at)
    values
      (v_request.user_id,v_request.id,v_request.plan_code,v_request.plan_name,'active',now(),v_expires);
  else
    if v_request.target_product_id is null then
      raise exception 'O pedido não tem produto associado.';
    end if;
    insert into public.marketplace_product_promotions
      (product_id,user_id,request_id,promotion_type,status,starts_at,expires_at)
    values
      (v_request.target_product_id,v_request.user_id,v_request.id,
       case when v_plan.benefit_type = 'sponsored_campaign' then 'sponsored' else 'featured' end,
       'active',now(),v_expires);
  end if;

  update public.marketplace_plan_requests
    set status = 'approved', admin_note = p_admin_note,
        reviewed_at = now(), reviewed_by = v_admin,
        activated_at = now(), expires_at = v_expires
    where id = p_request_id;

  return jsonb_build_object('status','approved','request_id',p_request_id,'expires_at',v_expires);
end;
$$;


-- The plan snapshot is derived by the database, never trusted from the browser.
create or replace function public.set_marketplace_request_plan_snapshot()
returns trigger
language plpgsql
security invoker
set search_path = public
as $mp_trigger$
declare
  v_plan public.marketplace_plan_catalog%rowtype;
begin
  select * into v_plan from public.marketplace_plan_catalog
  where code = new.plan_code and is_active = true;
  if not found then raise exception 'Este plano não está disponível.'; end if;
  new.plan_name := v_plan.name;
  new.amount := v_plan.amount;
  new.currency := v_plan.currency;
  new.duration_days := v_plan.duration_days;

  if v_plan.benefit_type <> 'store_pro' then
    if new.target_product_id is null or not exists (
      select 1 from public.marketplace_products mp
      where mp.id = new.target_product_id and mp.seller_id = auth.uid()
    ) then
      raise exception 'Selecciona um produto teu para promover.';
    end if;
  else
    new.target_product_id := null;
  end if;
  return new;
end;
$mp_trigger$;

drop trigger if exists trg_marketplace_request_plan_snapshot on public.marketplace_plan_requests;
create trigger trg_marketplace_request_plan_snapshot
before insert on public.marketplace_plan_requests
for each row execute function public.set_marketplace_request_plan_snapshot();

drop policy if exists "Admins insert marketplace subscriptions" on public.marketplace_subscriptions;
create policy "Admins insert marketplace subscriptions" on public.marketplace_subscriptions
for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));
drop policy if exists "Admins insert product promotions" on public.marketplace_product_promotions;
create policy "Admins insert product promotions" on public.marketplace_product_promotions
for insert to authenticated with check (exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));

-- Private storage for payment receipts: only the owner and administrators can read them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketplace-payment-proofs','marketplace-payment-proofs',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Users upload own marketplace payment proofs" on storage.objects;
create policy "Users upload own marketplace payment proofs" on storage.objects
for insert to authenticated with check (
  bucket_id = 'marketplace-payment-proofs'
  and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists "Owners and admins read marketplace payment proofs" on storage.objects;
create policy "Owners and admins read marketplace payment proofs" on storage.objects
for select to authenticated using (
  bucket_id = 'marketplace-payment-proofs'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  )
);

-- Explicit grants are required for newly created tables when Data API exposure is restricted.
grant select on public.marketplace_plan_catalog to anon, authenticated;
grant insert, update, delete on public.marketplace_plan_catalog to authenticated;
grant select on public.marketplace_payment_settings to anon, authenticated;
grant insert, update on public.marketplace_payment_settings to authenticated;
grant select, insert, update on public.marketplace_plan_requests to authenticated;
grant select, insert on public.marketplace_subscriptions to authenticated;
grant select, insert on public.marketplace_product_promotions to authenticated;

revoke all on function public.admin_review_marketplace_request(uuid,boolean,text) from public;
grant execute on function public.admin_review_marketplace_request(uuid,boolean,text) to authenticated;
