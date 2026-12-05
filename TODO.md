# Yapılacaklar

## iPhone uygulaması

- [ ] **Apple Developer Program ödemesi.** Kayıt formu dolduruldu, kimlik doğrulandı. Ödeme kart hesap kesim tarihinden sonra yapılacak. Son ekranda yıllık 98,99 USD yazıyor; kayıt sayfasında 650 TL görünmüştü. Ödemeden önce iki tutarın neden farklı olduğunu kontrol et (uygulama içi ödeme mi, web mi).
- [ ] **iOS 26.5 platform paketi.** Xcode → Settings → Components → iOS 26.5 → Get (ya da `xcodebuild -downloadPlatform iOS`). Bu olmadan uygulama derlenmiyor.
- [ ] Paket kurulunca uygulamayı simülatörde derle ve dene (`npm run ios`, sonra `npm run ios:open`).
- [ ] Hesap onaylanınca: Apple Developer'da `com.efeberkkaradol.neyapsak` kimliğini kaydet, Xcode'da Signing & Capabilities → Team seç, telefonda dene.
- [ ] App Store Connect: uygulama kaydı, ekran görüntüleri, gizlilik bilgileri, TestFlight.

## Diğer

- [ ] Davet e-postası (Gmail ile): `invite-email` fonksiyonunu yükle ve Gmail sırlarını ekle. İsteğe bağlı.
