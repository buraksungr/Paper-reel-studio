# Paper Reel Studio v1.6.1

## Yeni özellikler ve iyileştirmeler
- Sağlayıcı durum paneli: sağlayıcıya göre günlük başarı/başarısızlık sayaçları ve durum bilgisi.
- Sağlayıcı isteklerinde hata sınıflandırması, `Retry-After`, cooldown ve tekrar deneme davranışı.
- Ses kilidi yönetimi ve içerik-slot güvenliği: içe aktarılan yeni içerik eski slot kilidini devralmaz; normal içerik yenilemesi mevcut slot kilidini korur.
- TTS cache anahtarlarında telaffuz sürümü; kliplerde tam TTS metni/metadata gösterimi ve önbelleği atlayarak yeniden üretim.

## Otomatik doğrulama
`npm run typecheck`, `npm run verify`, `npm run build:all` ve `git diff --check` yayın öncesinde çalıştırılmıştır. Verify kapsamı, bu sürümün otomatik regresyon testlerini ve video render fazlarını içerir.

## Gerçek sağlayıcı ve TTS testleri
Gerçek API anahtarıyla canlı sağlayıcı bağlantı testi, TTS ses dosyası üretimi ve üretilen sesin dinlenerek telaffuz/kalite kontrolü bu ortamda yapılmamıştır. Kullanıcının kendi bilgisayarında sağlayıcı API anahtarlarını tanımlayıp bu kontrolleri gerçekleştirmesi gerekir. Otomatik testlerde kullanılan sahte yanıtlar gerçek sağlayıcı entegrasyon testi değildir.

## Ses kilidi kapsamı
Ses kilitleri geçerli içerik yuvalarına bağlıdır; uygulama gerçek bağımsız proje açma/kaydetme modeline sahip değildir. Bu nedenle iki bağımsız kaydedilmiş proje arasında ses kilidi izolasyonu mevcut mimaride bulunmaz ve bu sürümde eklenmemiştir. Uygulama yeniden başlatılınca eski içerik yuvasına ait kilitler yeni yuvalara taşınmaz.
