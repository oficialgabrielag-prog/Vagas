-- B2B business classification and wholesale offer metadata.
-- Additive-only migration: existing companies and products are preserved.

alter table public.companies
  add column if not exists business_type text not null default 'empresa',
  add column if not exists business_category text;

alter table public.companies
  drop constraint if exists companies_business_type_check;
alter table public.companies
  add constraint companies_business_type_check
  check (business_type in ('loja','empresa'));

alter table public.marketplace
  add column if not exists minimum_order_quantity integer not null default 1,
  add column if not exists wholesale_price numeric,
  add column if not exists supply_capacity text,
  add column if not exists delivery_terms text,
  add column if not exists is_wholesale boolean not null default true;

alter table public.marketplace
  drop constraint if exists marketplace_minimum_order_quantity_check;
alter table public.marketplace
  add constraint marketplace_minimum_order_quantity_check
  check (minimum_order_quantity >= 1);
