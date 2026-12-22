-- «حذف الحساب»: the signed-in user deletes their own account. NOT APPLIED to any project yet:
-- apply to the staging project first, test there, and to production «rahl» only with the owner's explicit approval.
--
-- Deletes the auth user; rahl_state rows go with it (user_id references auth.users on delete cascade).
-- The rahl_state delete is also explicit, so the synced copy is gone even if that foreign key is ever changed.
-- Prayer-notification rows are not linked to accounts (they belong to a device's push endpoint); the app removes
-- this device's row with rahl_notify_remove before or after, and the user turns notifications off on other devices.
--
-- SECURITY DEFINER because clients may not touch auth.users. It acts only on auth.uid(): a caller can never name
-- another user. Not callable by anon.
create or replace function public.rahl_delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'rahl: not signed in' using errcode = '28000'; end if;
  delete from public.rahl_state where user_id = u;
  delete from auth.users where id = u;
end $$;

revoke all on function public.rahl_delete_me() from public, anon;
grant execute on function public.rahl_delete_me() to authenticated;
