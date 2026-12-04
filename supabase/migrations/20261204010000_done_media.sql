-- Ne Yapsak: Yapılanlar'a fotoğraf ve video.
--
-- Dosyalar özel "memories" kovasında, çiftin klasöründe durur: <couple_id>/<kayıt>/<dosya>.
-- Yalnızca o çiftin iki kişisi görebilir, ekleyebilir ve silebilir. Kayıtların kendisi
-- (ne yapıldı, ne zaman) ortak listede; bu tablo yalnızca hangi dosyanın hangi kayda ait olduğunu tutar.

create table public.media (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  -- Ortak listedeki kaydın kimliği.
  item_id text not null check (char_length(item_id) between 1 and 80),
  path text not null unique,
  thumb_path text,
  kind text not null check (kind in ('photo', 'video')),
  width integer,
  height integer,
  added_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index media_item on public.media (couple_id, item_id, created_at);

alter table public.media enable row level security;
revoke all on public.media from anon, authenticated;
grant select, insert, delete on public.media to authenticated;

create policy "media: çiftin dosyaları" on public.media
  for select to authenticated using (couple_id = public.my_couple_id());
create policy "media: çifte ekle" on public.media
  for insert to authenticated
  with check (
    couple_id = public.my_couple_id()
    and added_by = auth.uid()
    and path like couple_id::text || '/%'
    and (thumb_path is null or thumb_path like couple_id::text || '/%')
  );
create policy "media: çiftten sil" on public.media
  for delete to authenticated using (couple_id = public.my_couple_id());

-- Özel kova: herkese açık bağlantı yok, dosyalar kısa süreli imzalı bağlantıyla açılır.
-- 50 MB, Supabase ücretsiz katmanında tek dosya için üst sınır.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memories', 'memories', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
        'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp']
)
on conflict (id) do nothing;

create policy "memories: çift okur" on storage.objects
  for select to authenticated
  using (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple_id()::text);
create policy "memories: çift yükler" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple_id()::text);
create policy "memories: çift siler" on storage.objects
  for delete to authenticated
  using (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple_id()::text);

-- Biri fotoğraf eklediğinde diğerinin ekranına hemen düşsün.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.media;
  end if;
end $$;
