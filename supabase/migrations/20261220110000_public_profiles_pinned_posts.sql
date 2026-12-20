-- Additive profile visits and admin pinning. Existing content is preserved.
alter table public.community_posts add column if not exists is_pinned boolean not null default false, add column if not exists pinned_at timestamptz;
create index if not exists community_posts_pinned_created_idx on public.community_posts(is_pinned desc,pinned_at desc nulls last,created_at desc);
create table if not exists public.profile_visits(id uuid primary key default gen_random_uuid(),visitor_id uuid not null references auth.users(id) on delete cascade,profile_id uuid not null references auth.users(id) on delete cascade,visited_at timestamptz not null default now(),constraint profile_visits_no_self check(visitor_id<>profile_id));
create unique index if not exists profile_visits_daily_unique_idx on public.profile_visits(visitor_id,profile_id,((visited_at at time zone 'UTC')::date));
alter table public.profile_visits enable row level security;
create or replace function public.record_profile_visit(p_profile_id uuid) returns bigint language plpgsql security definer set search_path=public as $$
declare v_visitor uuid:=auth.uid();v_count bigint;
begin if v_visitor is null then raise exception 'Autenticação necessária.';end if;if p_profile_id is null then raise exception 'Perfil inválido.';end if;if p_profile_id<>v_visitor then insert into public.profile_visits(visitor_id,profile_id) values(v_visitor,p_profile_id) on conflict do nothing;end if;select count(*) into v_count from public.profile_visits where profile_id=p_profile_id;return coalesce(v_count,0);end;$$;
create or replace function public.admin_set_community_post_pinned(p_post_id text,p_pinned boolean) returns boolean language plpgsql security definer set search_path=public as $$
begin if auth.uid() is null or not public.is_cunene_admin() then raise exception 'Apenas administradores podem fixar publicações.';end if;update public.community_posts set is_pinned=coalesce(p_pinned,false),pinned_at=case when coalesce(p_pinned,false) then now() else null end where id=p_post_id;return found;end;$$;
revoke all on function public.record_profile_visit(uuid) from public;revoke all on function public.admin_set_community_post_pinned(text,boolean) from public;
grant execute on function public.record_profile_visit(uuid) to authenticated;grant execute on function public.admin_set_community_post_pinned(text,boolean) to authenticated;
