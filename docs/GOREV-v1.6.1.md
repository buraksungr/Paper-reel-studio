# PAPER REEL STUDIO — v1.6.1 EKSİKLERİN TAMAMLANMASI

Mevcut yayımlanmış sürüm: **v1.6.0**

Hedef sürüm: **v1.6.1**

Paper Reel Studio projesinde v1.6.0 geliştirmesi sırasında bazı görevler tamamlandı, bazıları kısmen yapıldı, bazıları ise hiç uygulanmadı. Bu görevde amacın mevcut uygulamayı baştan yazmak değil, eksik kalan işleri tamamlamak ve mevcut hataları kalıcı olarak düzeltmektir.

## 1. ÇALIŞMAYA BAŞLAMADAN ÖNCE

Önce mevcut GitHub deposunu, kodları, son commitleri, v1.6.0 EXE'sini ve test sonuçlarını ince.

Aşağıdaki konuları ayrı ayrı değerlendir:
- Tamamlanmış ve gerçek testlerle doğrulanmış işler.
- Kısmen tamamlanmış işler.
- Hiç yapılmamış işler.
- Yapılmış görünen ancak gerçek kullanımda çalışmayan işler.

**Önemli:** Önceki oturumda bir görevin tamamlandığının söylenmesi, o özelliğin gerçekten çalıştığı anlamına gelmez. Kodunu ve davranışını doğrula.

Özellikle Bölüm 2.1, 2.2 ve 2.3 için daha önce yapılan düzeltmeleri gereksiz yere yeniden yazma. Ancak mevcut uygulamada hâlâ hata varsa düzelt.

İlk olarak bu görev metninin tamamını `docs/GOREV-v1.6.1.md` dosyasına kaydet. Her bölüm gerçekten tamamlandığında ilgili maddeyi `[x]` olarak işaretle. Bağlam kaybolursa bu dosyadan devam et.

Her bölümün sonunda ilgili testleri çalıştır. Bir test başarısızsa sonraki bölüme geçmeden önce nedenini bul.

## 2. EK A — SES KİLİDİ, TÜRKÇE TTS VE AI SAĞLAYICI HATALARI

Bu bölüm en yüksek önceliğe sahiptir. Diğer geliştirmelere geçmeden önce tamamlanmalıdır.

### 2.1. Ses kilidi ve seslendirme önbelleği

Mevcut sorun: Bir video seslendirildikten sonra yeniden içerik üretilip tekrar seslendirildiğinde, kullanıcı farklı motor, model veya ses seçse bile eski ses kullanılabiliyor.

Kök nedeni kod ve loglarla tespit et.

İstenen davranış:
- Her proje için motor, model, ses ve dil bilgilerinden oluşan ayrı bir ses kilidi kaydedilsin.
- Seslendirme panelinde kullanılan kilit açıkça gösterilsin.
- `Kilidi değiştir` ve `Kilidi aç` seçenekleri olsun.
- Kullanıcı motor, model, ses veya dil ayarını değiştirdiğinde şu onay gösterilsin: "Bu proje için yeni sesi uygulayıp tüm klipleri yeniden üretmek istiyor musun?"
- Onay verilirse kilit güncellensin ve ilgili klipler yeni sesle üretilsin.
- Onay verilmezse eski kilit korunsun.
- İçeriği yeniden üretmek mevcut ses kilidini değiştirmesin. Kullanıcı isterse ayrıca yeni ses seçebilsin.
- Yeni proje oluşturulduğunda önceki projenin ses kilidi miras alınmasın.

Ses önbelleğinin anahtarı şu alanların tamamını içersin: metin, TTS motoru, model, ses, dil, telaffuz sözlüğü sürümü, hız ve stil ayarları. Bu değerlerden biri değişirse eski ses klibi yanlışlıkla kullanılmasın.

Şu seçenekler de bulunsun: Önbelleği yok sayarak yeniden üret; yalnızca bu klibi yenile; tüm klipleri kilitli sesle yeniden üret.

Her ses klibinin hangi motor, model, ses, dil ve tam metinle üretildiği saklansın ve kullanıcıya gösterilsin. Projede farklı seslerle üretilmiş klipler bulunursa kullanıcıya uyarı verilsin.

Kota bittiğinde üretilen klipler korunmalı, eksikler listelenmeli ve kullanıcı kaldığı yerden devam edebilmelidir. Eksik klipler başka bir sesle doldurulmamalıdır.

### 2.2. Ülke isimlerinin İngilizce okunması

Mevcut sorun: Ülkeyi Bil şablonunda Japonya gibi Türkçe ülke adları İngilizce aksanla okunabiliyor.

Kök nedeni bul: TTS'e gönderilen gerçek metin Türkçe mi; Japonya yerine Japan mı gönderiliyor; dil parametresi gerçekten tr-TR olarak iletiliyor mu; seçili ses Türkçe konuşmaya uygun mu; eski İngilizce klip önbellekten mi geliyor; hangi motor/model/ses kullanılıyor?

Düzeltmeler:
- Türkçe modda tüm TTS isteklerinde `tr-TR`, İngilizce modda `en-US` kullan.
- Türkçe ülke isimleri TTS'e Türkçe yazımlarıyla gönderilsin.
- İngilizce ülke isimleri Türkçe modda hiçbir zaman sessizce kullanılmasın.
- Veri eksikse kullanıcıya uyarı ver.
- Gemini TTS için doğal Türkçe okuma talimatı kullan. Talimatın kendisinin seslendirilmediğini test et.
- Edge TTS kullanılıyorsa Türkçe ses seçimini ve SSML dil etiketini doğrula.
- Türkçe olmayan bir ses seçiliyse kullanıcıyı uyar.
- Kısa cevaplarda gerekirse "Cevap: Japonya." gibi taşıyıcı cümle kullan ve yalnızca cevap kısmını ses dosyasından ayır.
- Tüm cevap kelimelerinin aynı sesle üretildiğini doğrula.

Telaffuz testi için veri setindeki tüm ülkeleri kullan. Özellikle Japonya, Litvanya, Kanada, Meksika, Almanya, Fransa, Çin, Hindistan, Brezilya test edilsin.

Seslendirme paneline **Ses Testi** butonu ekle. Seçili sesle Japonya, Litvanya ve Kanada kelimelerini üretsin. Kullanıcı dinleyebilsin ve kullanılan motor, model, ses, dil ve gönderilen metni görebilsin.

### 2.3. Sürekli "sağlayıcı düştü" uyarısı

Mevcut sorun: AI içerik üretimi sırasında sürekli sağlayıcı düştü uyarısı çıkıyor.

Kök nedeni bul. Hataları ayır: 429 kota; 401/403 anahtar/yetki; 5xx; timeout; 404 model; boş/bozuk JSON; şema doğrulama; içerik doğrulayıcısı reddi. Bozuk JSON veya doğrulama hatası sağlayıcının düştüğü anlamına gelmemeli.

İstenen düzeltmeler: uygun durumlarda aynı sağlayıcıyla yeniden dene; geçici 429/503 için cooldown; Retry-After; exponential backoff + jitter; sağlayıcı başına eşzamanlı istek sınırlama; büyük üretimleri sağlayıcı limitlerine göre bölme; cooldown bitince tekrar kullanma; 404 ile 429'u ayırma; kullanılamayan modelleri listeden çıkarma.

Gerçek sağlayıcı ve nedeni göster; aynı hata için tek toplu mesaj kullan; başarılı olunca uyarıyı kapatıp bilgi satırı göster.

## 2.4. Sağlayıcı durumu paneli

Gemini, Groq, OpenRouter, Cloudflare için anahtar mevcutluğu, son istek, son hata türü, cooldown, günlük başarı/başarısızlık sayısı; Bağlantıyı test et ve Cooldown sıfırla eylemleri olsun. Rastgele ve otomatik yedekleme korunmalı. Sağlayıcı kalmadıysa gerçek nedeni göster; çevrimdışı üretilebilen şablonlarda yerel üretim öner. Model 404 ve kota 429 ayrılmalı.

**EK A kabul kriterleri:** ses kilidi doğru güncellenir; cache eski klibi kullanmaz; klip metadata görünür; ülke isimleri Türkçe; gerçek ses testi; sağlayıcı hataları doğru sınıflanır; parse/validasyon sağlayıcıyı düşürmez; durum paneli çalışır.

## 3. BÖLÜM 2 — SES TUTARLILIĞI VE VİDEO ZAMANLAMASI

### 3.1 Tek kelimelik cevaplarda ses tutarlılığı

Cevap kelimelerini mümkünse tek TTS isteğinde, doğal duraklarla üretip sessizlik/zaman damgasıyla böl; beklenti sağlanmazsa taşıyıcı cümle kullan. Sessiz motor/model/ses değiştirme; tüm klipler proje kilidine bağlı kalsın.

### 3.2 Mit mi Gerçek mi ses efektleri ve içerik doğrulaması

GERÇEK için yükselen doğru tınısı, MİT için alçak yanlış tınısı; 0,6–0,8 saniye, kodla/telifsiz; eksik dosyayı üret; kelime efekt başlangıcından yaklaşık 0,15 sn sonra; SFX seviyesiyle ve preview/MP4 ile uyumlu.

İçerik: dinî/siyasi/tartışmalı ve sıralama/rekor iddiaları yok; iddia ≤10 kelime; açıklama nedeni doğrudan anlatsın; yanlış iddia açıklaması doğru bilgiyi versin; çelişki reddedilip yeniden üretilsin; import sütunları İddia/Cevap/Açıklama; serif rakamlarında 14 ve 11 test edilsin.

### 3.3 Tüm şablonlarda giriş ve konsept cümlesi

Giriş+konsept toplam 2–3 saniye; kısa, oynanışı anlatan; düzenlenebilir/kapatılabilir; konuşma bitişinden en fazla 0,4 sn sonra kart bitsin. Her parçada konsept; CTA yalnızca ilk parçada.

## 4. BÖLÜM 3 — İÇERİK VE BAŞLIK DOĞRULAMA

Template yüklemede Konu sütunu varsa Giriş Konusu'na aktar; yoksa boş bırak; dosya adını konu/başlık yapma. AI için ortak doğrulama: Mit mi Gerçek mi, Atasözü Tamamla, Ülkeyi Bil, Kronolojik Sıra; iddia-açıklama tutarlılığı, cevap sızıntısı, tekrar, Kullanıldı, pin koruma, veri şeması. Önceki falseOne kelime sınırı/1400–2099 yıl filtresi/sequence NaN düzeltmelerini koru.

## 5. BÖLÜM 4 — TEMPLATE SÜRÜKLE-BIRAK VE OTOMATİK TANIMA

XLSX/XLS/CSV pencereye sürüklenip bırakılabilsin; sürükleme katmanı; çoklu dosyaları sırayla işle; CSV delimiter/UTF-8/BOM koru; mevcut buton kalsın.

Önce Şablon/Template/Format/Tür sütunu, yoksa başlık + içerik değerlerini kullanarak mevcut şablonları tanı. İmza örnekleri: A-D şık/doğru şık=quiz; A/B değer=duel; kelime+kategori=anagram; ülke=flag; iddia+gerçek/mit=myth; atasözü+cevap=proverb; kelime 1-4+farklı olan=odd; sol/sağ 1-4=match; ad soyad+ipucu=clue; harf+tanım+cevap=passaparola; olay+yıl=order. Myth, quiz olarak algılanmasın. Güven yetersizse sor; sonucu değiştirilebilir göster; tanındıktan sonra editör/önizleme otomatik, ses ayrı; hata mesajı açık; örnek şablonlar kabul edilen kolonlarla eşleşsin. Kaldırılan 6 şablon geri gelmesin.

## 6. BÖLÜM 5 — AÇIKLAMA ÜRETİCİ

Dışa aktarma yanında YouTube/Instagram/TikTok açıklama paneli: proje metadata'sı; platform limitleri ve hashtag; cevap sızıntısı yok; doğal/yumuşak dil; parça bilgisi; EN modu; ayrı düzenleme/kopyalama, tümünü kopyala, yeniden üret; proje ile sakla; TXT dışa aktar. Varsayılan ücretsiz çevrimdışı farklı metin kalıpları; isteğe bağlı AI enrich mevcut provider havuzu, fallback çevrimdışı; cevap/uzunluk/hashtag doğrulaması; mobil.

## 7. BÖLÜM 6 — MAKSİMUM YAYIN KALİTESİ DIŞA AKTARMA

Varsayılan preset: 1080x1920, 30 FPS (isteğe bağlı 60), H.264 High, yuv420p, BT.709, CRF16, maxrate 20 Mbps, bufsize 40 Mbps, preset slow, AAC-LC 256 kbps 48 kHz stereo, +faststart. Mevcut FFmpeg mimarisini koru; önizleme ve MP4 kalitesi/zamanı tutarlı olsun. YouTube Shorts/Instagram Reels/TikTok süre/boyut limitleri kolay güncellenen config'te, aşım uyarısı ve güncel sınırları kontrol notu.

## 8. GENEL KORUMA KURALLARI

Kâğıt/krem/siyah/kırmızı UI; Güvenli Alan; Nesne Taşıma; Voice+SFX/SFX-only; tempo; FFmpeg; Pin; Kullanıldı; leak guard; provider fallback; ses kilidi; devam et; parça 1–10 ve bridge; countdown; React #185/#300; 15 mevcut şablon; ₺0 maliyet korunmalı. Eski 6 şablon geri gelmesin; yeni şablon ekleme.

## 9. TEST VE KABUL KRİTERLERİ

Gerçek kullanım testleri: ses değiştirip re-synthesize; yeniden açma; content regeneration; TR TTS Japonya/Litvanya/Kanada ve tüm ülkeler; Gemini/Groq/OpenRouter hataları; JSON vs kota; provider status; myth reveal preview/MP4; intro timing; CSV/XLS/XLSX drag; myth recognition; multi-file; descriptions + no leaks; TXT; maximum quality MP4 + ffprobe; preview/MP4 timing; split videos; all 15 templates and regression suite. Başarısız testleri başarılı gösterme.

## 10. SÜRÜM VE TESLİMAT

Yeni sürüm **v1.6.1**. Uygulama sürümü, title/About, EXE adı, README ve sürüm bilgilerini güncelle; Windows EXE derle ve mevcut dağıtım yöntemini koru. Türkçe rapor: tamamlanan/eksik ve neden, kök neden, değişen dosyalar, test sonuçları, EXE yolu, v1.6.0 farkları.

**Son kural:** Çalışmayan özelliği tamamlandı işaretleme. Öncelik güvenilirliktir.

## İlerleme
- [ ] Başlangıç incelemesi ve v1.6.0 kanıtları
- [ ] Bölüm 2 / EK A
- [ ] Bölüm 3
- [ ] Bölüm 4
- [ ] Bölüm 5
- [ ] Bölüm 6
- [ ] Regresyon, build, CI, v1.6.1 EXE ve release

## İnceleme günlüğü — 2026-11-28 (başlangıç)

- HEAD: `9f4953d` (dalda, aynı commit origin'de); önceki v1.6.0 release asset `Paper-Reel-Studio-Setup-v1.6.0.exe`, 255,188,614 bayt; release tag v1.6.0. Kaynakta `package.json` ve `src/shared/version.ts` hâlâ 1.6.0. Son CI run 47825939101 başarıyla tamamlandı; önceki yerel `npm run verify` 26 kapının tamamını geçiyordu.
- **A.1 kök neden kanıtı:** `src/renderer/store.ts` içindeki `synthKeys()` kilit varsa aktif ayarları değil `voiceLocks[targetTemplate]` değerini kullanıyor. Kilit `prs-voicelocks-v1` localStorage anahtarında şablon-ID bazlı; ayrı proje kimliği bulunmuyor. `src/main/services/ttsCache.ts` hash motor/model/ses/dil/hız/hacim/metni kapsıyor; sözlük sürümü ve stil eksikti. `SyncedAudio` metadata'sında motor/model/ses/dil vardı, tam metin eksikti. “Yeni ses ile tüm klipleri yeniden üret” için mekanizma zaten `applyVoiceSettingsToProject` idi; UI'da ayar farklılığı uyarısı vardı, ama genel yeniden üret düğmesi cache force sunmuyordu.
- **A.2 kök neden kanıtı:** `voiceItemsFor()` ülke TR modunda `country`, EN modunda `countryEn ?? country` seçiyor; Gemini `ttsCore.ts` payload'ında languageCode tr-TR/en-US mevcut; Edge `edgeVoiceFor()` istenen dilin prefix'ini şart koşuyor ve metadata locale veriyor. Eski dil kilidi `synthKeys` tarafından ayar değişse bile kullanılabiliyor. Ağ isteği sesi üretmeden canlı aksan doğrulaması yapılamadı; bu nedenle bu kriter henüz gerçek dinleme testi değil.
- **A.3 kök neden kanıtı:** `providerAdapters.ts`'te provider call ve `opts.validate(text)` aynı try/catch bloğundaydı; JSON/schema doğrulama hatası genel “Sağlayıcı düştü” mesajına yol açıyordu. Üretim ve typecheck sonrası parse hatası aynı provider'da tekrar deneniyor, 429 Retry-After okunuyor, provider çağrıları süreç içinde sıraya alınıyor ve runtime hata/cooldown sayaçları tutuluyor. Sağlayıcı Durumu UI/IPC, günlük sayaç reseti, mock ağ hata senaryoları, 503 otomatik retry ve test/reset düğmeleri henüz tamamlanmadı.
- Mevcut kaynak değişiklikleri: cache'e pronunciation version/style alanı, klip metadata'sına tam TTS metni ve panelde gösterimi, cache-bypass tam üretim, kilit açma/değiştirme UI, ülke cevaplarında taşıyıcı cümle, provider parse retry / Retry-After / süreç içi kuyruk ve cooldown state. Bu EK A bütünü tamamlandı anlamına gelmez.
- Test: `npm run typecheck` PASS; `npm run verify` PASS (26 kapı, 2026-11-28). `npm run build:all`, Windows build, gerçek TTS dinleme/ayar değişimi, provider status UI ve kullanıcı kabul senaryoları bu turda henüz çalıştırılmadı.

### Aşama güncellemesi — EK A üzerinde çalışma devam ediyor (henüz tamamlandı işaretlenmedi)

- `voiceLocks` artık doğrudan şablon anahtarıyla tüketilmiyor: `prs-project-ids-v1` içinde her içerik yuvasına kalıcı ID atanıyor, `prs-voicelocks-v2` bu ID ile kilidi eşliyor. Önceki v1 template-key kayıtları uyumluluk için mevcut workspace ID'lerine aktarılıyor. Şablon değiştirme ayrı ID/lock seçiyor; içerik yenileme aynı ID'yi koruyor. Uygulamada ayrı kaydedilmiş çoklu proje nesnesi bulunmadığından aynı şablondaki birbirinden bağımsız projeyi aç/kaydet senaryosu hâlâ kullanıcı testi gerektiriyor.
- Sağ paneldeki **Ses Testi** `tts:preview` IPC'sini seçili motor/ses/dil/model ile çağırıyor, gerçek dosya üretir ve işletim sistemi oynatıcısında açar. Gemini preview seçili modeli kilitleyerek başka modele kaymaz; Edge preview dil uyumlu sesi hesaplar, locale verir ve gerçek voice adını raporlar. Çalışma ortamında Gemini API anahtarı yok; bu nedenle gerçek dosya üretimi ve dinleyerek telaffuz kontrolü yapılmadı.
- **Sağlayıcı Durumu** paneli eklendi: key configured durumu, son istek/hata, süreç içi günlük sayaç, cooldown; provider test ve cooldown reset IPC'si. Test eylemi gerçek provider isteği yapar; bu ortamda anahtar olmadığı için uçtan uca bağlantı testleri henüz koşturulamadı.
- Provider router'da HTTP 401/403 auth, 404 config/model, 429 rate, 5xx server, timeout/network ayrılıyor; JSON/schema için aynı sağlayıcıda bir tekrar; Retry-After, 429/503 cooldown+exponential backoff+jitter, süreç başına provider kuyruğu ve cooldown sonrası aynı istekte bir tekrar eklendi. Geri kalan sağlayıcıya failover korunuyor.
- Cache key regresyon testleri şimdi engine/model/voice/language/rate/volume/text/pronunciationVersion/style değişimlerini hash farkıyla kontrol ediyor. Gerçek ses dosyası/cache replay kıyaslaması bu ortamda yapılamadı.
- Güncel doğrulama: `npm run typecheck` PASS; `npm run verify` PASS — 26 gate (`/tmp/verify-a` bu sandbox oturumunda son koşu logu). Bu sonuçlar gerçek TTS dinleme/provider anahtarlı integration testi yerine geçmez.
