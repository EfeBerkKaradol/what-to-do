-- Ne Yapsak: uygulamanın içinden hesap silme.
--
-- App Store ve Google Play, hesap açılabilen uygulamalarda hesabın uygulamadan
-- silinebilmesini ister. Fotoğraf ve videoları istemci önce depodan siler (Supabase
-- depodaki dosyaların SQL ile silinmesine izin vermez), kalan her şey burada silinir.

-- İstemci dosyaları silmeden önce bunu sorar: bu dosya çalıştırılmadıysa hiçbir şey silinmez.
create function public.can_delete_account() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  own_list uuid;
begin
  if me is null then
    raise exception 'Önce giriş yapın.';
  end if;
  select personal_list_id into own_list from public.profiles where id = me;
  -- Eşleşme varsa ortak listenin son hali önce eşin kendi listesine kopyalanır.
  perform public.leave_couple();
  -- Profil ve davetler bu satırla birlikte silinir.
  delete from auth.users where id = me;
  delete from public.lists where id = own_list;
end $$;

revoke execute on function public.can_delete_account(), public.delete_my_account() from public, anon;
grant execute on function public.can_delete_account(), public.delete_my_account() to authenticated;
