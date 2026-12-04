-- Ne Yapsak: profil fotoğrafı, doğum günü, görünüm tercihleri; çifte ilişki adı ve fotoğrafı.
--
-- Profil fotoğrafları özel "avatars" kovasında, kişinin kendi klasöründe durur: <user_id>/<dosya>.
-- Yalnızca kişinin kendisi ve eşi görebilir. Çiftin fotoğrafı mevcut "memories" kovasında,
-- çiftin klasöründe durur (<couple_id>/cover/<dosya>); o kovanın kuralları zaten yalnızca çifte izin verir.

alter table public.profiles
  add column avatar_path text check (avatar_path is null or avatar_path like id::text || '/%'),
  add column birthday date check (birthday is null or birthday >= date '1900-01-01'),
  -- Arka plan ve piksel ikon rengi; kişiye özel, her cihazda aynı.
  add column theme jsonb check (theme is null or (jsonb_typeof(theme) = 'object' and pg_column_size(theme) < 1000));

grant update (avatar_path, birthday, theme) on public.profiles to authenticated;

alter table public.couples
  add column name text check (name is null or char_length(name) <= 40),
  add column photo_path text check (photo_path is null or photo_path like id::text || '/%');

-- İki kişi de ilişkinin adını ve fotoğrafını değiştirebilir.
grant update (name, photo_path) on public.couples to authenticated;
create policy "couples: adı ve fotoğrafı değiştir" on public.couples
  for update to authenticated using (id = public.my_couple_id()) with check (id = public.my_couple_id());

create or replace function public.my_state() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  p public.profiles;
begin
  select * into p from public.profiles where id = me;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'code', p.code,
    'tastes', p.tastes,
    'avatar', p.avatar_path,
    'birthday', p.birthday,
    'theme', p.theme,
    'listId', public.my_list_id(),
    'couple', (
      select jsonb_build_object(
        'id', c.id,
        'since', c.created_at,
        'name', c.name,
        'photo', c.photo_path,
        'partner', jsonb_build_object(
          'id', q.id, 'name', q.name, 'code', q.code, 'tastes', q.tastes,
          'avatar', q.avatar_path, 'birthday', q.birthday
        )
      )
      from public.couples c
      join public.profiles q on q.couple_id = c.id and q.id <> me
      where c.id = p.couple_id
    ),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'at', i.created_at, 'name', f.name, 'code', f.code) order by i.created_at desc)
      from public.invitations i
      join public.profiles f on f.id = i.from_user
      where i.to_user = me and i.status = 'pending'
    ), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'at', i.created_at, 'name', t.name, 'code', t.code) order by i.created_at desc)
      from public.invitations i
      join public.profiles t on t.id = i.to_user
      where i.from_user = me and i.status = 'pending'
    ), '[]'::jsonb)
  );
end $$;

-- Profil fotoğrafları: 5 MB, yalnızca resim.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- Görebildiğin profiller (sen ve eşin) profiles tablosunun kendi kuralıyla belirlenir.
create policy "avatars: sen ve eşin görür" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] in (select id::text from public.profiles));
create policy "avatars: kendi klasörüne yükle" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: kendi klasöründen sil" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Eş ilişkinin adını ya da fotoğrafını değiştirdiğinde diğerinin ekranı da yenilensin.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'couples') then
    alter publication supabase_realtime add table public.couples;
  end if;
end $$;
