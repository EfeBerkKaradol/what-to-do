-- Ne Yapsak: "Şaşırt beni".
-- Her liste (çiftin ortak listesi ya da kişinin kendi listesi) günde bir kez yapay zekâdan
-- sıra dışı tek bir öneri alabilir. Sürprizler de ideas tablosunda durur; mode alanı ayırır.
-- Sınırı suggest fonksiyonu uygular (İstanbul saatiyle gün başı).

alter table public.ideas
  add column mode text not null default 'ideas' check (mode in ('ideas', 'surprise'));

create index ideas_list_mode on public.ideas (list_id, mode, created_at desc);
