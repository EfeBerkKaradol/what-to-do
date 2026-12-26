# Etkinlik Fikrim

İki kişi için "bugün ne yapalım?" uygulaması. Herkes kendi hesabıyla girer, eşini koduyla davet eder; kabul edilince ikisi tek bir ortak listeyi paylaşır. Yapmak istediğiniz aktiviteleri, gitmek istediğiniz mekanları, izleyeceğiniz film ve dizileri kaydedersiniz; karar günü geldiğinde uygulama desteyi önünüze koyar:

Açılışta nokta nokta bir alan, üzerinde sol üstten sağ alta durmadan akan büyük piksel ikonlar ve ortada, macOS Dock'u gibi buzlu camdan bir gezinme çubuğu karşılar; bir sayfaya girildiğinde aynı çubuk üste çıkar.

- **Keşfet.** Öne çıkanlar, aktiviteler, mekanlar, etkinlikler, filmler, diziler ve Size özel; hepsi tek sayfada, sekme sekme. Her kart tıklanır, kalp listeye ekler.
- **Listem.** Kendi yazdıklarınız ve kalple eklediklerinizin tamamı. `+ Ekle` ile önce kategori, sonra ne olduğu.
- **Detay sayfası.** Görsel, açıklama, tarih, yer, harita ve kaynak bağlantıları; aktivitelerde nasıl yapılacağı, süresi, bütçesi ve varsa neden sevildiği (kaynağıyla).
- **Bugün ne yapalım?** Ana sayfadaki büyük düğme:
  1. **Kaydır.** Kaç seçenek arasından karar vereceğinizi siz seçersiniz (hızlı 10, normal 20, uzun 40). Destenin en çok %60'ı eklediklerinizle beğendiklerinizden, kalanı o haftanın revaçta olanlarından ve kategorilerin en popülerlerinden gelir. Sağa "olur", sola "geç".
  2. **O mu, bu mu?** "Olur" dedikleriniz ikişer ikişer karşınıza çıkar; eleme usulü, sona kalan kazanır.
  3. **Kazanan ve nereye gidileceği.** Etkinlikse mekanı, kayıtlı bir yerse konumu, film ya da aktiviteyse yakındaki uygun mekanlar; hepsi Google Haritalar bağlantısıyla.

Telefonda çubuk altta, geniş ekranda üstte durur.

## Çalıştırma

```bash
npm install
npm run dev
```

`npm test` eleme ve birleştirme mantığını sınar, `npm run build` yayına hazır sürümü `dist/` içine üretir.

## Yayın (GitHub Pages)

Depo ayarlarında **Settings → Pages → Source: GitHub Actions** seçin. Ardından `main` dalına her gönderimde ve her sabah 07:15'te `.github/workflows/deploy.yml` siteyi yeniden yayınlar. Adres: `https://<kullanıcı>.github.io/what-to-do/`

## Revaçta olanlar nereden geliyor

`scripts/fetch-trending.mjs` her sabah `public/trending.json` dosyasını yeniler:

| Tür | Kaynak | Not |
| --- | --- | --- |
| Etkinlik | Biletix arama dizini | Önümüzdeki 7 gün, şehir şehir. Dizinde popülerlik alanı yok; haftada en çok seansı olanlar öne alınır. |
| Film | iTunes Türkiye listesi | `TMDB_API_KEY` tanımlıysa TMDB haftalık trendleri kullanılır. |
| Dizi | TVMaze (son 7 günün yayınları) | `TMDB_API_KEY` tanımlıysa TMDB haftalık trendleri kullanılır. |

Her grupta 12 kayıt tutulur; uygulama her gün bu havuzdan 4 etkinlik, 3 film, 3 dizi seçer. Bir kaynak yanıt vermezse o grubun önceki kayıtları korunur.

### Kategoriler

Aynı iş `public/catalog.json` dosyasını da yeniler:

- **Film ve dizi:** TMDB'nin tür listesi ve her tür için o an en popüler 10 yapım. `TMDB_API_KEY` yoksa bu iki raf boş kalır ve uygulamada gösterilmez.
- **Mekan:** elle seçilmiş listeler, `data/places.json` içinde; bölüm (`walk`, `food`, `dessert`) → şehir → grup. Şimdilik Ankara: 18 yürüyüş parkı, 24 yemek mekanı, 12 tatlı mekanı. Hepsinin adı ve adresi OpenStreetMap'te doğrulandı; puan ya da popülerlik sıralaması değil. Yeni şehir ya da kategori eklemek için bu dosyaya yazmak yeterli.
- **Aktivite:** elle seçilmiş 37 fikir, `data/activities.json` içinde (atölye, oyun, açık hava, şehir, lezzet). `why` ve `whyUrl` yalnızca kaynağı olan bilgiler içindir; `months` mevsimlik olanları doğru aylarda öne alır. Fotoğraflar `public/act/` içinde, kaynakları `public/act/KAYNAK.md` dosyasında.
- **Etkinlik:** Biletix'in alt kategorileri (tiyatro, stand-up, pop, caz, atölye, müze…), önümüzdeki 30 gün, şehir şehir; en çok seansı olan önde.

Anahtar yalnızca GitHub'da durduğu için kategoriler tarayıcıda canlı çekilmez; günde bir kez önceden hazırlanır.

### Görseller

Film ve dizilerde afiş (TMDB), etkinliklerde Biletix görseli, 10 parkta Wikipedia fotoğrafı kullanılır. Kendi görseli olmayan her şey için `public/art/` içindeki temsili görseller devreye girer: yapay zekâyla (Pollinations) üretilmiş, türü anlatan resimler (kebap, balık, baklava, göl kenarı…). Bunlar mekanın kendi fotoğrafı değildir; uygulama bunu kartların altında söyler. Elle eklenen ve görseli olmayan kayıtlar da türüne göre (`activity`, `place`, `movie`, `series`, `event`) aynı klasörden görsel alır.

TMDB kullanmak için (isteğe bağlı, ücretsiz): themoviedb.org'dan bir API anahtarı alın ve depoda **Settings → Secrets and variables → Actions** altına `TMDB_API_KEY` adıyla ekleyin.

## Hesaplar ve eşleşme

Site artık giriş ister. İlk açılışta giriş ekranı gelir; hesabı olmayan aynı ekrandan **Kaydol** ile ad, e-posta ve şifre yazıp doğrudan içeri girer.

- **Kullanıcı kodu.** Her hesabın altı haneli bir kodu var (ör. `K7M2QX`; O/0, I/1 gibi karışan harfler yok). Ayarlar → Hesabın'da görünür, tek dokunuşla kopyalanır.
- **Davet.** Ayarlar → Eşleş'te karşı tarafın kodunu yazıp **Davet et**. Karşı tarafa e-posta gider ve siteye girdiğinde her sayfanın altında "… seni eşleşmeye davet etti · Kabul et / Reddet" bildirimi çıkar. Bildirim, sayfa açıkken de anında gelir.
- **Çift.** Kabul edilince çift kurulur: ikisinin listesi tek bir ortak listede birleşir, ana ekranda iki isim görünür, biri bir şey eklediğinde diğerinin ekranına hemen düşer. Bir kişinin aynı anda tek eşleşmesi olur; kabul edilen davetle birlikte ikisinin diğer bekleyen davetleri düşer.
- **Anılar.** Eşleşince menüde açılır. Listem'de, detay sayfasında ya da kararın kazanan ekranında **Yaptık** denen her şey burada, yapıldığı tarihe göre listelenir. Her birinin altına fotoğraf ve video eklenir; fotoğraflar yüklenmeden önce 2048 piksele küçültülür, videolar en çok 50 MB olabilir. Dosyalar Supabase Storage'da özel `memories` klasöründe durur ve yalnızca çiftin iki kişisi görebilir; açılışta bir saatlik imzalı bağlantı kullanılır. Ücretsiz katmanda toplam alan 1 GB.
- **Zevk testi.** Kendiliğinden açılmaz; Keşfet'te önerilir, Ayarlar'dan ya da Keşfet → Size özel'den çözülür ve değiştirilir. 10 kısa soru: akşam, tempo, bütçe, aktiviteler, film ve dizi türleri, etkinlikler, müzik, yemek ve uzak durulacaklar. Cevaplar profilde durur; yalnızca kişinin kendisi ve eşi görür. İkisi de çözünce ortak zevkler çıkarılır: Etkinlik Fikrim destesi ortak sevilen türlerden daha fazla seçenekle kurulur, birinin uzak durmak istediği şey desteye girmez, Size özel sekmesinde ortak noktalar ve ikisine en uygun kartlar listelenir.
- **Bize özel öner (yapay zekâ).** Size özel sekmesinde. `supabase/functions/suggest` fonksiyonu Claude Haiku 5.5'e iki kişinin test cevaplarını, listedekileri, yapılanları, şehri, tarihi ve şehirdeki yaklaşan etkinlikleri verir; 8 yaratıcı fikir döner. İsteğe bağlı bir "bugünkü istek" yazılabilir. Fikirler tek dokunuşla listeye eklenir; etkinlik fikirleri gerçek etkinliklerden seçilir ve detay sayfasına bağlanır. Yapay zekâya isim, e-posta ya da kod gitmez. Her liste 24 saatte en çok 5 tur alır; bir tur yaklaşık 0,2 sent (bir sentin altında) tutar.
- **Profil ve ilişki.** Ayarlar → Hesabın'da profil fotoğrafı ve doğum günü girilir; eş ikisini de Eşleşme bölümünde görür (doğum gününe kaç gün kaldığıyla). Eşleşince ikisi de ilişkinin adını (ana ekranda "Efe & Ayşe" yerine yazar) ve ikisine özel bir fotoğraf koyabilir. Profil fotoğrafları özel `avatars` klasöründe, çift fotoğrafı çiftin `memories` klasöründe durur; yalnızca ikisi görür.
- **Görünüm.** Ayarlar → Görünüm'de arka plan rengi ve kayan piksel ikonların rengi seçilir (hazır renkler ya da serbest seçim). Açık bir arka plan seçilirse yazılar okunsun diye aynı rengin koyu tonuna çekilir. Seçim hesapta saklanır, her cihazda aynı olur. Eşleşmiş çiftte ekranın sol yarısı bir kişinin, sağ yarısı diğerinin renkleriyle boyanır ve ortada birbirine geçer; kayan piksel ikonlar da soldan sağa giderken bir kişinin renginden diğerininkine döner. Biri rengini değiştirince ikisinin ekranında da anında değişir.
- **Şaşırt beni.** Ana ekrandaki ve Size özel'deki düğme. Yapay zekâ ikisinin zevkine göre sıra dışı tek bir etkinlik seçer. Her liste İstanbul saatiyle günde bir sürpriz alır; açılan sürprizi ikisi de görür, gün içinde tekrar basınca aynısı gelir. Öneri turlarının günlük 5 hakkından ayrıdır.
- **Eşleşmeyi bitirmek.** Ayarlar → Eşleşme → Eşleşmeyi bitir. Ortak listenin son hali ikisinin kendi listesine kopyalanır. Anılar'a eklenen fotoğraf ve videolar silinir.
- **Hesabı silmek.** Ayarlar → Gizlilik ve hesap → Hesabımı sil. Eşleşme varsa liste eşte kalır; hesap, profil ve fotoğraflar silinir.
- **Kurallar.** Kendini davet edemezsin, aynı kişiye ikinci davet gönderemezsin, eşleşmiş birini davet edemezsin, günde en çok 10 davet. Kimse kendi listesi (ya da çiftinin listesi) dışında bir listeyi, eşi dışında birinin profilini göremez. E-posta adresleri hiçbir zaman başka bir kullanıcıya gösterilmez.

Eski herkese açık listeyi kullanan bir cihazda ilk giriş yapıldığında, o cihazdaki kayıtlar giriş yapan hesabın listesine aktarılır.

### Kurulum (bir kerelik)

Veritabanı ve giriş için [Supabase](https://supabase.com), davet e-postası için Gmail kullanılır; ikisi de ücretsiz.

1. **Proje.** supabase.com'da yeni bir proje açın.
2. **Tablolar.** SQL Editor'de `supabase/migrations/` içindeki dosyaları ad sırasıyla (`…000000_accounts_and_couples.sql`, `…010000_done_media.sql`, `…020000_media_limit.sql`, `…030000_tastes_and_ideas.sql`, `…040000_profiles_photos_theme.sql`, `…050000_partner_theme.sql`, `20261205000000_surprise.sql`, `20261225000000_delete_account.sql`) çalıştırın (ya da Supabase CLI ile `supabase link` + `supabase db push`).
3. **Giriş ayarları.** Authentication → Sign In / Providers → Email:
   - Kaydolan doğrudan içeri girsin diye **Confirm email** kapalı olsun. Açık bırakırsanız uygulama "e-postanızdaki bağlantıya tıklayın" der; bu da çalışır.
   - Authentication → URL Configuration → **Site URL**: `https://<kullanıcı>.github.io/what-to-do/`; **Redirect URLs**'e aynı adresi ve geliştirme için `http://localhost:5183/` ekleyin (e-postalardaki bağlantılar buraya döner; boş kalırsa `localhost`'a gider ve telefonda açılmaz).
4. **Site.** Project Settings → API'den proje adresini ve `anon`/publishable anahtarı alın.
   - Yerelde: `.env.example` dosyasını `.env.local` olarak kopyalayıp doldurun.
   - GitHub'da: Settings → Secrets and variables → Actions → **Variables** altına `SUPABASE_URL` ve `SUPABASE_ANON_KEY`. (Bu anahtar tarayıcı için yapılmıştır; erişimi veritabanındaki kurallar sınırlar. `service_role` anahtarını asla buraya koymayın.)
5. **Davet e-postası (ücretsiz, Gmail ile).** `supabase/functions/invite-email` fonksiyonu daveti sizin Gmail adresinizden gönderir (günde yaklaşık 500 e-posta sınırı).
   - Google hesabında iki adımlı doğrulamayı açın, sonra myaccount.google.com/apppasswords adresinden bir **uygulama şifresi** oluşturun (16 harf).
   - Supabase → Edge Functions → **Deploy a new function** → Via Editor; adı `invite-email`, içerik `supabase/functions/invite-email/index.ts`. (CLI ile: `supabase functions deploy invite-email`.)
   - Supabase → Edge Functions → **Secrets**: `GMAIL_USER` (Gmail adresiniz), `GMAIL_APP_PASSWORD` (uygulama şifresi), `SITE_URL` (`https://<kullanıcı>.github.io/what-to-do/`).
   Bu adım yapılmasa da davetler çalışır, yalnızca e-posta gitmez; karşı taraf daveti siteye girince görür.

6. **Yapay zekâ önerileri (Claude, kullandıkça ödenir).** Claude Console'da (platform.claude.com) bir API anahtarı oluşturun.
   - Supabase → Edge Functions → **Deploy a new function** → Via Editor; adı `suggest`, içerik `supabase/functions/suggest/index.ts`. (CLI ile: `supabase functions deploy suggest`.)
   - Supabase → Edge Functions → **Secrets**: `ANTHROPIC_API_KEY`. Anahtar yalnızca burada durur; siteye ya da GitHub'a konmaz.
   Bu adım yapılmasa da zevk testi ve ortak zevk eşleştirmesi çalışır; "Öner" düğmesi "henüz kurulmadı" der.

7. **Şifre yenileme e-postası.** Supabase'in yerleşik sunucusu yalnızca proje ekibine, saatte 2 e-posta gönderir ve gönderen adı değişmez; başkaları şifresini yenileyemez. Bu yüzden gerekli:
   - Authentication → Emails → **SMTP Settings**: Enable custom SMTP; Sender name `Etkinlik Fikrim`, Sender email ve Username Gmail adresi, Host `smtp.gmail.com`, Port `465`, Password uygulama şifresi. Gönderen adresini her kullanıcı görür; bu iş için ayrı bir Gmail açmak daha iyidir.
   - Authentication → Emails → Templates → **Reset password**: konu `Etkinlik Fikrim şifre kodun`, içerik `supabase/templates/reset-password.html`. Uygulama bağlantı değil, bu koddaki sayıyı ister.

## Yakındaki mekanlar

Kazanan ekranındaki "Yakınımdaki mekanları adıyla göster" düğmesi konum izni ister ve konumu (yaklaşık 100 m'ye yuvarlanmış) yalnızca o arama için OpenStreetMap'in Nominatim servisine gönderir. İzin verilmezse Google Haritalar bağlantıları yine çalışır; onlar aramayı Haritalar'ın kendi konum bilgisiyle yapar.

## Telefon uygulaması

Site, Capacitor ile hem iPhone (`ios/`) hem Android (`android/`) uygulaması olarak paketlenir. Ayrıca tarayıcıdan "Ana ekrana ekle" ile kurulabilir ve bağlantı yokken açılır.

```bash
npm run ios      && npm run ios:open       # Xcode
npm run android  && npm run android:open   # Android Studio
```

GitHub → Actions altında **Android uygulaması** telefona doğrudan kurulabilen bir APK üretir, **iPhone uygulaması** uygulamayı TestFlight'a gönderir (Run workflow). Mağaza metinleri `magaza/` klasöründe, kalan adımlar `TODO.md` dosyasında.

## Yapı

```
scripts/fetch-trending.mjs   haftalık revaçta listesi
src/lib/tournament.ts        eleme (o mu, bu mu) mantığı
src/lib/merge.ts             cihazdaki listeyle ortak listeyi birleştirme
src/lib/account.ts           giriş, kullanıcı kodu, davet ve eşleşme
src/lib/sync.ts              listeyi veritabanıyla eşitleme (sürüm kontrollü, anlık)
supabase/migrations/         tablolar, erişim kuralları, davet ve eşleşme fonksiyonları
supabase/templates/          Supabase'e yapıştırılan e-posta metinleri
supabase/functions/          davet e-postası ve yapay zekâ önerileri
src/lib/taste.ts             zevk testi soruları ve ortak zevk eşleştirmesi
src/lib/ideas.ts             "Bize özel öner" istekleri
src/lib/venues.ts            mekan önerileri ve harita bağlantıları
src/components/PixelField.tsx açılıştaki nokta alanı ve piksel ikonlar
src/components/Dock.tsx      buzlu cam gezinme çubuğu
src/screens/                 Giriş, Keşfet, Listem, Anılar, Ayarlar ve seçim akışı
```
