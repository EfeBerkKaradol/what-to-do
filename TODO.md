# Yapılacaklar

## Önce

- [ ] Supabase → SQL Editor'de `supabase/migrations/20261225000000_delete_account.sql` dosyasını çalıştır. Bu yapılmadan "Hesabımı sil" çalışmaz; iki mağaza da hesap silmeyi ister.

## Android

- [ ] GitHub → Actions → **Android uygulaması** → Run workflow. Çıkan `ne-yapsak-android-apk` dosyasını telefona kurup dene.
- [ ] Google Play Console hesabı aç (tek seferlik ücret). Yeni kişisel hesaplarda yayından önce 12 kişiyle 14 günlük kapalı test gerekiyor.
- [ ] Yükleme anahtarı oluştur ve güvenli bir yerde sakla (depoya koyma):
      `keytool -genkeypair -v -keystore yukleme.jks -alias neyapsak -keyalg RSA -keysize 2048 -validity 10000`
- [ ] GitHub → Settings → Secrets → Actions: `ANDROID_KEYSTORE_BASE64` (`base64 -i yukleme.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`. Sonraki çalıştırma Play'e yüklenecek AAB dosyasını da üretir.
- [ ] Play Console: metinler, ekran görüntüleri (`magaza/`), veri güvenliği formu, gizlilik adresi.

## iPhone

- [ ] **Apple Developer Program ödemesi.** Kayıt formu dolduruldu, kimlik doğrulandı. Ödeme kart hesap kesim tarihinden sonra yapılacak. Son ekranda yıllık 98,99 USD yazıyor; kayıt sayfasında 650 TL görünmüştü. Ödemeden önce iki tutarın neden farklı olduğunu kontrol et (uygulama içi ödeme mi, web mi).
- [ ] **iOS 26.5 platform paketi.** Xcode → Settings → Components → iOS 26.5 → Get (ya da `xcodebuild -downloadPlatform iOS`). Bu olmadan uygulama Mac'te derlenmiyor.
- [ ] Paket kurulunca uygulamayı simülatörde derle ve dene (`npm run ios`, sonra `npm run ios:open`).
- [ ] Hesap onaylanınca: Apple Developer'da `com.efeberkkaradol.neyapsak` kimliğini kaydet, Xcode'da Signing & Capabilities → Team seç, telefonda dene.
- [ ] App Store Connect: uygulama kaydı, metinler ve ekran görüntüleri (`magaza/`), gizlilik bilgileri, TestFlight.

## Diğer

- [ ] Mağazalarda görünecek destek e-postasına karar ver (herkese açık olur).
- [ ] Davet e-postası (Gmail ile): `invite-email` fonksiyonunu yükle ve Gmail sırlarını ekle. İsteğe bağlı.
