# Yapılacaklar

## Önce

- [ ] Supabase → SQL Editor'de `supabase/migrations/20261225000000_delete_account.sql` dosyasını çalıştır. Bu yapılmadan "Hesabımı sil" çalışmaz; iki mağaza da hesap silmeyi ister.

- [ ] Supabase → Authentication → Emails: SMTP ve "Reset password" metni (README, Kurulum 7. adım). Bu yapılmadan kullanıcılar şifresini yenileyemez.

## Android

- [ ] GitHub → Actions → **Android uygulaması** → Run workflow. Çıkan `etkinlik-fikrim-android-apk` dosyasını telefona kurup dene.
- [ ] Google Play Console hesabı aç (tek seferlik ücret). Yeni kişisel hesaplarda yayından önce 12 kişiyle 14 günlük kapalı test gerekiyor.
- [ ] Yükleme anahtarı oluştur ve güvenli bir yerde sakla (depoya koyma):
      `keytool -genkeypair -v -keystore yukleme.jks -alias etkinlikfikrim -keyalg RSA -keysize 2048 -validity 10000`
- [ ] GitHub → Settings → Secrets → Actions: `ANDROID_KEYSTORE_BASE64` (`base64 -i yukleme.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`. Sonraki çalıştırma Play'e yüklenecek AAB dosyasını da üretir.
- [ ] Play Console: metinler, ekran görüntüleri (`magaza/`), veri güvenliği formu, gizlilik adresi.

## iPhone

- [x] Apple Developer Program ödemesi (25 Aralık 2026).
- [ ] developer.apple.com → Identifiers: `com.efeberkkaradol.etkinlikfikrim` kimliğini kaydet.
- [ ] App Store Connect → Apps → + → New App: ad "Etkinlik Fikrim", Türkçe, bu kimlik, SKU `etkinlikfikrim`.
- [ ] App Store Connect → Users and Access → Integrations → Team Keys: Admin rolüyle bir anahtar oluştur, `.p8` dosyasını sakla.
- [ ] GitHub → Settings → Secrets and variables → Actions:
      - **Secrets:** `ASC_KEY_P8` (`.p8` dosyasının tüm içeriği)
      - **Variables:** `ASC_KEY_ID`, `ASC_ISSUER_ID` (ikisi de anahtar sayfasında), `APPLE_TEAM_ID` (developer.apple.com → Membership)
- [ ] GitHub → Actions → **iPhone uygulaması** → Run workflow (main). Uygulama TestFlight'a gider; telefonda TestFlight ile dene.
- [ ] App Store Connect: metinler ve ekran görüntüleri (`magaza/`), gizlilik bilgileri, incelemeci için deneme hesabı, sonra incelemeye gönder.

## Diğer

- [ ] Mağazalarda görünecek destek e-postasına karar ver (herkese açık olur).
- [ ] Davet e-postası (Gmail ile): `invite-email` fonksiyonunu yükle ve Gmail sırlarını ekle. İsteğe bağlı.
