begin;
alter table public.mobile_friend_challenges add column code text unique;
create function public.mobile_friend_short_create() returns text language plpgsql security definer set search_path=public as $$
declare uid uuid; c text; attempt int;
begin
 uid:=public.mobile_friend_create();
 for attempt in 1..30 loop
  c:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  begin
   update mobile_friend_challenges set code=c where id=uid;
   return c;
  exception when unique_violation then null;
  end;
 end loop;
 raise exception 'Unable to create challenge code';
end $$;
create function public.mobile_friend_short_get(p_code text) returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid; data jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select id into uid from mobile_friend_challenges where code=upper(trim(p_code)) and expires_at>now();
 if uid is null then raise exception 'Challenge unavailable or expired'; end if;
 data:=public.mobile_friend_get(uid);
 return jsonb_set(data,'{id}',to_jsonb(upper(trim(p_code))));
end $$;
create function public.mobile_friend_short_finish(p_code text,p_answers bigint[]) returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select id into uid from mobile_friend_challenges where code=upper(trim(p_code)) and expires_at>now();
 if uid is null then raise exception 'Challenge unavailable or expired'; end if;
 return public.mobile_friend_finish(uid,p_answers);
end $$;
revoke all on function public.mobile_friend_short_create(),public.mobile_friend_short_get(text),public.mobile_friend_short_finish(text,bigint[]) from public,anon;
grant execute on function public.mobile_friend_short_create(),public.mobile_friend_short_get(text),public.mobile_friend_short_finish(text,bigint[]) to authenticated;
commit;
