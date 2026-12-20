create or replace function public.is_profile_visible(p_profile_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select case
   when p_profile_id=auth.uid() then true
   when coalesce((select profile_visibility from public.user_settings where user_id=p_profile_id),'public')='private' then false
   when coalesce((select profile_visibility from public.user_settings where user_id=p_profile_id),'public')='members' then auth.uid() is not null
   else true
 end;
$$;
create or replace function public.get_public_profile_ids()
returns setof uuid language sql stable security definer set search_path=public as $$
 select p.id from public.profiles p left join public.user_settings s on s.user_id=p.id
 where p.id=auth.uid() or coalesce(s.profile_visibility,'public')='public'
    or (coalesce(s.profile_visibility,'public')='members' and auth.uid() is not null);
$$;
revoke all on function public.is_profile_visible(uuid) from public;
revoke all on function public.get_public_profile_ids() from public;
grant execute on function public.is_profile_visible(uuid) to anon, authenticated;
grant execute on function public.get_public_profile_ids() to authenticated;
drop policy if exists profiles_public_read on public.profiles;
create policy profiles_public_read on public.profiles for select to anon,authenticated using (id=auth.uid() or public.is_profile_visible(id));
drop policy if exists "Posts are viewable by everyone" on public.community_posts;
create policy community_posts_public_visible on public.community_posts for select to anon,authenticated using (author_id=auth.uid() or public.is_profile_visible(author_id));