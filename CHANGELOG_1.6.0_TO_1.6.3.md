# Paper Reel Studio — v1.6.0 → v1.6.3 Devir ve Değişiklik Dökümü

> Bu dosya Claude'a proje geçmişi ve mevcut durumu aktarmak için hazırlanmıştır. İçerik commit geçmişi, sürüm belgeleri, güncel kaynak kod ve doğrulama kapılarıyla sınırlandırılmıştır. v1.6.0 için ayrı bir Git tag'i bulunmadığından, ilgili değişiklikler commit'ler ve `docs/GOREV-v1.6.0.md` üzerinden izlenmiştir.

## 1. Projenin genel durumu

Paper Reel Studio; Electron + React/TypeScript arayüzü ve Remotion tabanlı dikey video kompozisyonları kullanan, içerik oluşturma/düzenleme, TTS/SFX ve FFmpeg MP4 dışa aktarma özellikli masaüstü uygulamasıdır. Güncel kayıtta 15 etkin şablon bulunur. Uygulama varsayılan olarak Gemini TTS motorunu seçer; Edge TTS kullanıcı tarafından ayrıca seçilebilir. Canlı TTS motorları arasında sessiz otomatik geçiş yapılmaz.

v1.6.3 uygulama/package sürüm numarası 1.6.3'tür. `npm run typecheck`, `npm run verify`, `git diff --check` ve `npm run build:all` başarılıdır. Windows x64 NSIS installer Windows GitHub Actions üzerinde üretildi; boyut/MZ imzası kontrolü ve sessiz kurulum smoke test'i geçti; GitHub Release asset'i yüklendi. Sandbox'tan release asset host'una yönlendirilen `gh release download` isteği EOF ile koptuğu için binary indirme bağlantısı bu ortamda bağımsız indirerek uçtan uca doğrulanamadı. Canlı TTS ve sesli MP4 doğrulaması tamamlanmadı (bkz. §§8–9).

**Kayıtlı sürüm referansları:** v1.6.1 tag `d6c4ead`; v1.6.2 tag `6914de6`; v1.6.3 tag `e3774ca`. v1.6.0 için ayrı bir tag yok; en ilgili değişiklik commit'leri `df3138a` ve `e65b70a`.

## 2. v1.6.0 — Yerel şablonlar ve ürün sadeleştirmesi

Kaynak dayanağı: `df3138a` (yerel şablonlar), `e65b70a` (altı şablonun kaldırılması), görev kaydı `docs/GOREV-v1.6.0.md`; doğrulama kapıları v125/v126.

### Eklenen özellikler

- **Sıradaki Sayı**, **Harita Tanı** ve **Yanlış Hangisi?** yerel şablonları: kodda deterministik/yerel üretim, cevap doğruluğunu belirleyen kurallar, zaman çizelgesi, konuşma anahtarları, spreadsheet içe aktarma ve ilgili UI bağları.
- Harita Tanı için sadeleştirilmiş ülke siluetleri/statik veri paketi ve lisans/atıf dosyaları.
- v1.6.0 testleri şablon kaydı, generator doğruluğu, timeline, içe aktarma ve eski şablon kayıtlarının reddedilmesini kapsar.

### Mevcut özelliklerde iyileştirmeler

- **İkili Düello:** Template Yükle sütun eşlemesi A/B adlarını, sayısal değerleri, gösterim değerlerini ve yön bilgisini okuyacak şekilde iyileştirildi; sabit kart ölçüsü ve metne göre küçülen fontla AI/şablon görünümü hizalandı.
- **Ülkeyi Bil:** giriş + konsept + ilk ipucu zamanlaması sıkılaştırıldı, yinelenen bilgi veren ipuçları filtrelendi; soru süreleri için kapılar eklendi.
- Mit mi Gerçek mi? karar mührü cevabın açılmasıyla hizalanır; kodla üretilen `reveal-miss.wav` yanlış cevap efektidir, konuşulan karar kelimesi efekt başlangıcından kısa süre sonra başlar.
- Takip/beğen CTA’sı bu dönemde genel şablon davranışı olarak yumuşatılıp kısaltıldı ve ilk cevap açıldıktan sonraya taşındı; kullanıcı ayarlarında hazır seçenekleri vardı. v1.6.3'te bu genel tasarım değiştirilmemiş, yalnızca Quiz için özel kart davranışı eklenmiştir.

### Kaldırılanlar

Aşağıdaki altı şablon kayıt/UI/uygulama yüzeyinden kaldırıldı; ilişkili generator, video, import/timeline ve eski demo parçaları temizlendi. Eski içerik kayıtlarının güvenli reddi/migrasyonu için test kapıları eklendi:

1. Bardakta Top
2. Çengel Bulmaca
3. Hızlı İşlem
4. Büyükten Küçüğe
5. Kelime Tahmini
6. Mini Sudoku

`docs/GOREV-v1.6.0.md` içinde bazı iş maddelerinin kullanıcı mesajı kesildiği için eksik kaldığı da açıkça belirtilmiştir. Özellikle tek istekte toplu cevap TTS üretip sessizlikten bölme işi tamamlandı olarak gösterilmemelidir.

## 3. v1.6.1 — Sağlayıcı, ses kilidi ve ses üretim kararlılığı

Kaynak dayanağı: tag/commit `v1.6.1` / `d6c4ead`, `9f4953d`, `docs/GOREV-v1.6.1.md`, verify v122.

### Yeni ve iyileştirilenler

- **Sağlayıcı durumu:** durum paneli, süreç içi başarı/başarısızlık sayıları, son istek/hata ve cooldown bilgisi; sağlayıcı test/reset işlemleri.
- **Sağlayıcı ağ katmanı:** HTTP hata sınıflandırması, `Retry-After`, cooldown, exponential backoff/jitter ve sağlayıcı kuyruğu. Failover yalnızca yapılandırılmış sağlayıcı zinciri kapsamında ve açık kurallarla yürütülür.
- **Ses kilidi / içerik yuvası izolasyonu:** içerik slotlarına proje kimliği eklenmesi; şablon değişince farklı kilit, içerik yenilenince mevcut kilidin korunması. Eski template-key tabanlı kilitler uyumluluk için taşınır.
- **TTS cache:** motor, model, voice, dil, hız/hacim, metin, telaffuz sürümü ve stil gibi girdiler cache kimliğine girer. Klip metadatası tam TTS metnini ve motor bilgilerini gösterecek şekilde geliştirildi; cache bypass ile yenileme ve belirli klibi tekrar üretme yüzeyleri eklendi.
- **TTS/voice paneli:** gerçek ses önizleme akışı, dil/voice uyarlaması; Gemini preview'da seçilen modelin korunması. Sağlayıcı/TTS hata raporları daha açıklayıcıdır.
- **CTA / Myth reveal:** v1.6.0 sonrası CTA metni/zamanlaması ve Myth reveal iyileştirmeleri `9f4953d`'de tamamlanıp release akışına dahil edildi.

### Bilinen sınırlar

- Ses kilidi şablon/slot bağlamındadır; uygulamanın ayrı kaydedilen çoklu proje nesnesi bulunmadığından, aynı template'teki iki bağımsız proje için izolasyon ayrı proje sistemi varmış gibi varsayılmamalıdır.
- Gerçek API anahtarıyla canlı provider testi ve üretilen sesin dinlenmesi o release belgesinde de yapılmış sayılmamıştır.

## 4. v1.6.2 — Ülkeyi Bil, Türkçe konuşma ve bayrak düzeltmeleri

Kaynak dayanağı: `docs/RELEASE-v1.6.2.md`, tag/commit `v1.6.2` / `6914de6`, verify v123 ve v125.

- **Ülkeyi Bil konuşması:** görsel ülke etiketi ile Türkçe TTS metni ayrıldı; ülke kayıtları kanonik ülke adı/koduyla Türkçe seslendirilir, bilinmeyen İngilizce etiket Türkçe TTS'e aktarılmaz.
- **Ülkeyi Bil CTA:** sabit CTA metni “CluePaperTR hesabını takip edip videoyu beğenmeyi unutma!” olarak testlerle kilitlendi; bu, v1.6.2 için özellikle korunan davranıştır.
- **Bayrak görseli:** `contain`/aspect-preserving yerleşim; germe veya cover crop engellenir.
- **İpuçları ve geçiş:** ipucu gelişleri ve bayrak wipe/reveal animasyonlarında küçük yumuşatma ayarları; zaman çizelgesi kare sınırları korunur.
- Mevcut üretim, şablonlar, import, ses kilidi, SFX ve FFmpeg davranışları korunmuştur. Ülke isimlerinin gerçek sesle dinlenip doğrulandığı iddia edilmemelidir; sürüm notu otomatik testlerle ses dosyasını dinleme arasındaki farkı açıklar.

## 5. v1.6.3 — Quiz'e özel CTA kartı (bu çalışma)

Kaynak dayanağı: bu dalda yapılan değişiklikler ve `scripts/verify/vo-cta.test.mjs`, v105/v106 kontrolleri.

- Sadece **Quiz** ilk soru/ilk parçasında, cevap açıklanmadan hemen önce eski tarz özel CTA kartı: hafif karartılmış Quiz sahnesi, büyük ortalı beyaz kart, siyah çerçeve ve gölge, sabit siyah `BEĞEN & TAKİP ET` üst bandı, kırmızı kalp, sarı takip simgesi ve sabit sarı `@CluePaperTR` etiketi.
- Kesin varsayılan metin: `Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!`
- Transkriptte yalnızca `q1-cta` ana mesajı değişir. Script edit, saved quiz content, video kartı ve `voiceItemsFor` aynı normalize edilmiş mesajı kullanır; boş metin varsayılan metne geri çözülür. Ek preset/alternatif listesi yoktur. `ctaMessage`, normalize/save yolu içinde korunur; kullanıcı metni düzenlediğinde eski CTA ses klibi metni uyuşmuyorsa silinir.
- TTS klip metadata'sı varsa gerçek klip süresi + kısa çıkış payı zamanlamayı belirler. TTS yoksa metin uzunluğu/tempo tahmini kullanılır; bu uzun CTA için eski 2–2.5 saniye tavanını kullanmaz.
- CTA artık geri sayım bittiğinde soru sahnesinin üstünde açılır. Quiz cevabının görsel reveal'i, cevap VO'su ve reveal SFX'i CTA kartı kapandıktan sonra başlar; cevap penceresi ayrıca korunur. Başka şablonların CTA davranışları ve kart tasarımları hedeflenmemiştir.
- Quiz CTA sırasında arka planın genel badge/status kopyası gizlenerek kart içi kalp/CTA tasarımıyla çakışma azaltılır.
- Verify v105/v106 kapıları, eski “CTA cevap sonrası ve 2.3–2.6 sn” varsayımından, Quiz'in yeni pre-answer ve tam metin süre kuralına geçirilmiştir. Diğer şablonların CTA sonrası zamanlama kontrolleri korunmuştur.
- Sürüm/package değerleri 1.6.3'e güncellenmiş; bu sürüme ait dosya `docs/RELEASE-v1.6.3.md`'dir.

### Gerçek MP4 denemesi

- Remotion ve FFmpeg ile `render-output/quiz-cta-default.mp4` ve `render-output/quiz-cta-edited.mp4` üretildi. Render aralığı CTA açılışı, card hold/exit ve ilk cevap reveal'ini içerir; statik kareler incelendi. MP4'ler sessizdir, gerçek TTS audio doğrulaması değildir.
- Canlı Edge TTS isteği gerçek bağlantı hatası `ECONNRESET` ile başarısız oldu. Gemini TTS için bu ortamda kullanılabilir API anahtarı/erişilebilir ağ olmadığından gerçek çağrı yapılamadı. Dolayısıyla canlı sesli MP4, telaffuz kalitesi ve metin-ses waveform senkronizasyonu doğrulanmamıştır.
- Referans “Mimari Tarih Sıralaması” MP4'ü çalışma alanında yoktu; Drive aramasında tam ad eşleşmesi bulunmadı. Referansla birebir görsel kıyas yapılmadı.

## 6. Sürümler arası önemli hata düzeltmeleri

- **v1.6.0:** Düello spreadsheet sütun/etiket/değer eşlemesi ve sabit kart boyutu; Ülkeyi Bil giriş/ilk ipucu boşluğu, aynı bilgiyi veren ipuçları, toplam soru süresi; Myth karar damgası/SFX hizası.
- **v1.6.1:** React #185/#300 gibi önceki kararlılık sorunları, sabit Zustand selector'ları, içerik slotu ve ses kilidi/cache izolasyonu, provider HTTP hata/cooldown/Retry-After/backoff davranışı. Hata sınırı ve renderer crash log önceki sürümlerden gelen ve bu dönemde korunan kararlılık altyapısıdır.
- **v1.6.2:** Ülke TTS adının Türkçeleştirilmesi, bayrağın bozulmadan gösterilmesi ve ipucu/flag geçiş pürüzleri.
- **v1.6.3:** Quiz CTA fazının hiç görünmemesine yol açan faz koşulu düzeltildi; CTA artık `ctaStart === revealStart` anında `cta` fazına girer. Önceki answer/CTA süre hesabı ayrıldı. Eski verify hesapları yeni CTA sıralaması için güncellendi; ilgili kapsamlı verify suite başarılıdır.

## 7. Kaldırılan özellikler/şablonlar

- **v1.6.0:** Bardakta Top, Çengel Bulmaca, Hızlı İşlem, Büyükten Küçüğe, Kelime Tahmini ve Mini Sudoku kaldırıldı. Kaldırılanları geri getirmeyin; legacy veriyi güvenli işleyen kapılar mevcut.
- v1.6.1–v1.6.3 için yeni bir şablon kaldırma bu kaynak geçmişinde doğrulanmadı.
- Bu seri için doğrudan YouTube/Instagram/TikTok yükleme özelliği eklenmedi.

## 8. Bilinen sorunlar ve doğrulanmamış işler

- Canlı Edge TTS, sandbox ağında TLS kurulmadan `ECONNRESET` verdi. Gemini TTS alternatifi, gereken API key ve ağ erişimi mevcut olmadığı için canlı denenemedi. Uygulamanın otomatik Edge fallback'i yoktur.
- v1.6.3 örnek MP4'leri sessizdir; MP4'te CTA konuşması yoktur. Testler metin kaynağının tutarlılığını ve klip süresine dayalı timeline davranışını doğrular, ancak gerçek TTS sesini doğrulamaz.
- “Mimari Tarih Sıralaması” referans videosu bulunamadı; birebir stil/yerleşim kıyası yoktur.
- Diğer şablonlar için verify regresyon kapıları başarılıdır; her şablonda yeni bir gerçek video render'ı ve gözle kontrol yapılmış değildir.
- Release yayınlandı ve GitHub metadata'sında NSIS `.exe` asset'i `uploaded` durumda. Windows workflow installer boyutunu, MZ imzasını ve sessiz kurulumun app executable + `app.asar` içeriklerini doğruladı. Sandbox'ın release asset host bağlantısı EOF ile kesildiğinden, dışarıdan tam binary indirme kontrolü tamamlanamadı.

## 9. Güncel mimari ve önemli teknik notlar

- **Desktop:** Electron main/preload/renderer ayrımı; TypeScript, React, Zustand.
- **Şablon/veri:** `src/shared/types.ts`, `normalize.ts`, `templateMeta.ts`, içerik/generator modülleri; template bazlı content slotları ve template prefix'li voice key'leri. `src/shared/timeline.ts` video fazlarını, intro/CTA/reveal/outro pencerelerini hesaplar.
- **TTS:** `src/main/services/tts.ts`, `ttsCore.ts` ve Gemini/Edge eklentileri. Seçili motora bağlıdır; başarısız TTS'in yerine sessiz/dummy klip üretmemeli ve motorlar arasında sessizce geçmemelidir. Clip metadata'daki text/duration render timeline'ına girer.
- **TTS script/UI:** `src/renderer/store.ts` içinde `voiceItemsFor`, script override map'i ve `setScriptLine`; RightPanel transkript üzerinden satır bazında düzenleme ve klip yenileme sağlar. v1.6.3 Quiz CTA metni `q1-cta` özel anahtarıdır; kart bileşeninin UI text override'ı ve VO üretimi aynı metin resolver'ını kullanır.
- **Video:** Remotion `src/video/Root.tsx` composition kayıtları; `QuizVideo.tsx` sahne, `components/CtaCard.tsx` kart çizimi; `build:video` kaynakları `resources/remotion-bundle` içine paketler.
- **Export:** FFmpeg dosya tabanlı fazlar; kareler önce Remotion `renderFrames` ile yazılır, sonra H.264'e kodlanır. Ses, ayrı WAV miks dosyası/FFmpeg fazında eklenir. Silent preview/render ile gerçek TTS audio testini karıştırmayın.
- **Verify:** `npm run verify` önce esbuild doğrulama bundle'ları üretir, ardından timeline, normalization, TTS, import, render phase ve sürüm kapılarını çalıştırır. `npm run typecheck` iki TS config'ini kontrol eder; `npm run build:all` video bundle + Electron build üretir.
- **Versioning/release:** `package.json`, `package-lock.json` ve `src/shared/version.ts` aynı sürümde olmalı. `scripts/verify` içindeki güncel sürüm kapıları da release değeriyle senkron tutulur. Windows release workflow NSIS paketini windows-latest üzerinde derleyip tag'e yükler.

## 10. Claude için devralma notları

1. Önce `git status`, `git diff --check`, package/version üçlüsü, tag/release varlığı ve `docs/RELEASE-v1.6.3.md` içindeki sınırlamaları doğrula.
2. v1.6.2 tag/Release'i değiştirme; çalışma yalnızca aktif `arena/da83e5e8-paper-reel-studio` branch'inde yapılır. v1.6.3 için yeni tag/release ayrı nesne olmalıdır.
3. v1.6.0'daki altı kaldırılmış şablonu geri getirme. 1.6.2 ülke konuşması, tam CTA'sı, bayrak oranı ve geçiş düzeltmelerini koru.
4. Quiz CTA değişikliklerini Quiz ile sınırla. Sabit mesaj varsayılanını değiştirme; alternatif menü ekleme. Kart ana mesajı ve VO tek normalized string olmalı; boş değer varsayılanı seçer.
5. Timeline CTA klibi varsa gerçek clip duration, yoksa fallback tahmini kullanmalı. Cevap VO/SFX/görseli CTA bitmeden başlamamalı. İlk CTA'nın `ctaStart === revealStart` olduğundan Quiz faz koşulunu koru.
6. Canlı Edge ve Gemini TTS'i erişilebilir ağ/anahtar olan bir ortamda ayrıca test et; gerçek TTS üret, render edilmiş sesli MP4'ü dinle, ekran metnini VO metniyle karşılaştır ve CTA çıkışı/cevap başlangıcını ölç. Sessiz MP4 bu testi karşılamaz.
7. Referans video tekrar sağlanırsa kartın boyut, konum, gölge, giriş/çıkış ve karartma görünümünü gerçek referansla karşılaştır.
8. Kullanıcı şu an v1.6.3 yayınlamayı istedi; Windows installer ve GitHub release mutlaka doğrulanmalı. Release raporunda TTS doğrulama sınırlamasını saklama.
