-- Ne Yapsak: zevk testi ve yapay zekâ önerileri.
--
-- Herkes kısa bir test çözer; cevaplar profilinde durur ve yalnızca kendisi ile eşi görür.
-- Eşleşmiş çiftin iki cevabı birlikte okunur, ortak zevkler buradan çıkar.
-- "Bize özel öner" sonuçları ideas tablosuna yazılır; çiftin ikisi de aynı önerileri görür.
-- Bu tabloya yalnızca suggest fonksiyonu yazar (günlük sınırı da o uygular).

alter table public.profiles
  add column tastes jsonb
  check (tastes is null or (jsonb_typeof(tastes) = 'object' and pg_column_size(tastes) < 8000));

grant update (tastes) on public.profiles to authenticated;

-- my_state artık iki kişinin zevklerini de döndürür.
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
    'listId', public.my_list_id(),
    'couple', (
      select jsonb_build_object(
        'id', c.id,
        'since', c.created_at,
        'partner', jsonb_build_object('id', q.id, 'name', q.name, 'code', q.code, 'tastes', q.tastes)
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

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  -- Önerinin yapıldığı liste: çiftin ortak listesi ya da kişinin kendi listesi.
  list_id uuid not null references public.lists(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  region text,
  wish text check (wish is null or char_length(wish) <= 200),
  ideas jsonb not null check (jsonb_typeof(ideas) = 'array' and pg_column_size(ideas) < 30000)
);

create index ideas_list on public.ideas (list_id, created_at desc);

alter table public.ideas enable row level security;
revoke all on public.ideas from anon, authenticated;
grant select on public.ideas to authenticated;

create policy "ideas: etkin listenin önerileri" on public.ideas
  for select to authenticated using (list_id = public.my_list_id());

-- Biri öneri aldığında diğerinin ekranına da düşsün.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.ideas;
  end if;
end $$;
