-- Ne Yapsak: hesaplar, kullanıcı kodları, davetler ve çiftler.
--
-- Herkesin bir hesabı ve altı haneli bir kodu var. Bir kullanıcı diğerini koduyla davet eder;
-- karşı taraf kabul edince çift kurulur ve ikisinin listeleri tek bir ortak listede birleşir.
-- İstemci tablolara yalnızca okuma (ve liste belgesi için yazma) izniyle erişir; davet,
-- kabul, ret ve ayrılma işlemleri aşağıdaki fonksiyonlardan geçer.

-- Listeler ------------------------------------------------------------------------------

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  doc jsonb not null default '{"version":1,"items":[],"history":[]}'::jsonb,
  -- Her yazmada bir artar; iki cihaz aynı anda yazarsa ikincisi çakışmayı fark edip yeniden birleştirir.
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint lists_doc_size check (octet_length(doc::text) < 1000000)
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  personal_list_id uuid not null references public.lists(id),
  couple_id uuid references public.couples(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_user <> to_user)
);

create unique index invitations_one_pending on public.invitations (from_user, to_user) where status = 'pending';
create index invitations_to_user on public.invitations (to_user) where status = 'pending';
create index profiles_couple on public.profiles (couple_id);

create function public.touch_list() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger lists_touch before update on public.lists
for each row execute function public.touch_list();

-- Kullanıcı kodu ---------------------------------------------------------------------------

-- Karışan harfler (O/0, I/1) yok; 32 harften 6 hane, yaklaşık bir milyar kod.
create function public.new_user_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where code = candidate);
  end loop;
  return candidate;
end $$;

-- Kayıt olan herkese bir profil, bir kod ve boş bir kişisel liste.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  list uuid;
begin
  insert into public.lists default values returning id into list;
  insert into public.profiles (id, name, code, personal_list_id)
  values (new.id, left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 40), public.new_user_code(), list);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Yardımcılar (RLS içinde aynı tabloya dönmeden okumak için) -------------------------------

create function public.my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from public.profiles where id = auth.uid()
$$;

create function public.my_list_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(c.list_id, p.personal_list_id)
  from public.profiles p
  left join public.couples c on c.id = p.couple_id
  where p.id = auth.uid()
$$;

-- Erişim kuralları --------------------------------------------------------------------------

alter table public.lists enable row level security;
alter table public.couples enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;

revoke all on public.lists, public.couples, public.profiles, public.invitations from anon, authenticated;
grant select on public.lists, public.couples, public.profiles, public.invitations to authenticated;
-- Liste belgesi ve kendi adın dışında hiçbir şey doğrudan yazılamaz.
grant update (doc, version) on public.lists to authenticated;
grant update (name) on public.profiles to authenticated;

create policy "lists: yalnızca etkin liste" on public.lists
  for select to authenticated using (id = public.my_list_id());
create policy "lists: etkin listeye yaz" on public.lists
  for update to authenticated using (id = public.my_list_id()) with check (id = public.my_list_id());

create policy "couples: kendi çiftin" on public.couples
  for select to authenticated using (id = public.my_couple_id());

create policy "profiles: sen ve eşin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or (couple_id is not null and couple_id = public.my_couple_id()));
create policy "profiles: adını değiştir" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "invitations: gönderdiğin ve aldığın" on public.invitations
  for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());

-- İşlemler ----------------------------------------------------------------------------------

-- Ekranın ihtiyaç duyduğu her şey tek seferde: profil, etkin liste, eş ve bekleyen davetler.
create function public.my_state() returns jsonb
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
    'listId', public.my_list_id(),
    'couple', (
      select jsonb_build_object(
        'id', c.id,
        'since', c.created_at,
        'partner', jsonb_build_object('id', q.id, 'name', q.name, 'code', q.code)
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

-- Koduyla davet. Hata mesajları olduğu gibi kullanıcıya gösterilir.
create function public.invite(target_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine public.profiles;
  target public.profiles;
  invitation uuid;
begin
  if me is null then
    raise exception 'Önce giriş yapın.';
  end if;
  select * into mine from public.profiles where id = me;
  select * into target from public.profiles where code = upper(regexp_replace(coalesce(target_code, ''), '\s', '', 'g'));
  if target.id is null then
    raise exception 'Bu kodla bir kullanıcı yok.';
  end if;
  if target.id = me then
    raise exception 'Bu senin kendi kodun.';
  end if;
  if mine.couple_id is not null then
    raise exception 'Zaten bir eşleşmen var.';
  end if;
  if target.couple_id is not null then
    raise exception 'Bu kullanıcının zaten bir eşleşmesi var.';
  end if;
  if exists (select 1 from public.invitations where from_user = target.id and to_user = me and status = 'pending') then
    raise exception 'Bu kişi seni zaten davet etmiş; davetini kabul edebilirsin.';
  end if;
  if exists (select 1 from public.invitations where from_user = me and to_user = target.id and status = 'pending') then
    raise exception 'Bu kişiye gönderilmiş bir davetin zaten var.';
  end if;
  if (select count(*) from public.invitations where from_user = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Bugün yeterince davet gönderdin; yarın yeniden dene.';
  end if;
  insert into public.invitations (from_user, to_user) values (me, target.id) returning id into invitation;
  return invitation;
end $$;

-- Kabul edilirse çift kurulur; iki kişisel listenin içeriği yeni ortak listeye taşınır.
create function public.respond_invitation(invitation_id uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  inv public.invitations;
  a public.profiles;
  b public.profiles;
  shared uuid;
  couple uuid;
begin
  select * into inv from public.invitations
  where id = invitation_id and to_user = me and status = 'pending'
  for update;
  if not found then
    raise exception 'Bu davet artık geçerli değil.';
  end if;

  if not accept then
    update public.invitations set status = 'declined', responded_at = now() where id = inv.id;
    return;
  end if;

  -- İki profili sabit sırayla kilitle; aynı anda iki davet kabul edilirse biri bekler.
  perform 1 from public.profiles where id in (inv.from_user, inv.to_user) order by id for update;
  select * into a from public.profiles where id = inv.from_user;
  select * into b from public.profiles where id = inv.to_user;
  if a.couple_id is not null or b.couple_id is not null then
    raise exception 'Bu kişinin artık başka bir eşleşmesi var.';
  end if;

  insert into public.lists (doc)
  select jsonb_build_object(
    'version', 1,
    'items', coalesce(la.doc -> 'items', '[]'::jsonb) || coalesce(lb.doc -> 'items', '[]'::jsonb),
    'history', coalesce(la.doc -> 'history', '[]'::jsonb) || coalesce(lb.doc -> 'history', '[]'::jsonb)
  )
  from public.lists la, public.lists lb
  where la.id = a.personal_list_id and lb.id = b.personal_list_id
  returning id into shared;

  insert into public.couples (list_id) values (shared) returning id into couple;
  update public.profiles set couple_id = couple where id in (a.id, b.id);
  update public.invitations set status = 'accepted', responded_at = now() where id = inv.id;
  -- İkisinin de diğer bekleyen davetleri düşer.
  update public.invitations set status = 'cancelled', responded_at = now()
  where status = 'pending' and (from_user in (a.id, b.id) or to_user in (a.id, b.id));
end $$;

create function public.cancel_invitation(invitation_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.invitations set status = 'cancelled', responded_at = now()
  where id = invitation_id and from_user = auth.uid() and status = 'pending';
end $$;

-- Eşleşmeyi bitirmek: ortak listenin son hali ikisinin de kişisel listesine kopyalanır,
-- ortak liste silinir. Kimse bir şey kaybetmez.
create function public.leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.couples;
begin
  select cp.* into c from public.couples cp
  join public.profiles p on p.couple_id = cp.id
  where p.id = me
  for update of cp;
  if not found then
    return;
  end if;
  update public.lists l set doc = s.doc, version = l.version + 1
  from public.lists s, public.profiles p
  where s.id = c.list_id and p.couple_id = c.id and l.id = p.personal_list_id;
  update public.profiles set couple_id = null where couple_id = c.id;
  delete from public.couples where id = c.id;
  delete from public.lists where id = c.list_id;
end $$;

revoke execute on function
  public.new_user_code(), public.handle_new_user(), public.my_couple_id(), public.my_list_id(),
  public.my_state(), public.invite(text), public.respond_invitation(uuid, boolean),
  public.cancel_invitation(uuid), public.leave_couple()
from public, anon;
grant execute on function
  public.my_couple_id(), public.my_list_id(), public.my_state(), public.invite(text),
  public.respond_invitation(uuid, boolean), public.cancel_invitation(uuid), public.leave_couple()
to authenticated;

-- Anlık bildirimler: davet geldiğinde, kabul edildiğinde ve eş listeye yazdığında.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.lists, public.invitations, public.profiles;
  end if;
end $$;
