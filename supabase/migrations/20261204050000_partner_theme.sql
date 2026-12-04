-- Ne Yapsak: eşleşmiş çiftte ekran iki kişinin renkleriyle boyanır.
-- my_state artık eşin görünüm tercihini de döndürür; eş rengini değiştirdiğinde
-- profiles tablosundaki değişiklik anlık olarak diğer ekrana ulaşır.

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
          'avatar', q.avatar_path, 'birthday', q.birthday, 'theme', q.theme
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
