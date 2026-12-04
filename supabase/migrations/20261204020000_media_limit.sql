-- Ne Yapsak: her yapılana en çok 5 fotoğraf ya da video.
-- Arayüz de 5'ten fazlasına izin vermez; bu kural iki telefon aynı anda eklediğinde de sınırı korur.

create function public.media_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Aynı kayda aynı anda iki ekleme gelirse sırayla sayılsın.
  perform pg_advisory_xact_lock(hashtext(new.couple_id::text || '/' || new.item_id));
  if (select count(*) from public.media where couple_id = new.couple_id and item_id = new.item_id) >= 5 then
    raise exception 'Bir anıya en çok 5 fotoğraf ya da video eklenebilir.';
  end if;
  return new;
end $$;

create trigger media_limit before insert on public.media
for each row execute function public.media_limit();
