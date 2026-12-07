# Paper Reel Studio v1.6.4

## Beğen & Takip Et ve ilk cevap sahnesi
- Varsayılan CTA: “Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!” (EN: “Before you see the answer, don't forget to like the video and follow @CluePaper!”). Kullanıcı metni ayarlardan/transkript satırından düzenleyebilir; varsayılana döndürebilir ve hazır alternatifleri seçebilir.
- Yanlış Hangisi? dâhil tüm şablonlarda CTA ilk sorunun geri sayımından sonra ve ilk cevap sahnesinden önce gösterilir. CTA yalnızca ilk öğede/ilk parçada görünür. Yeni verify kapısı üç öğeli timeline matrisiyle her cevap fazının pozitif kare sayısını, CTA konumunu ve preview/MP4 audio-frame eşleşmesini denetler; Yanlış Hangisi? 348/422 regresyonu da dahildir.
- CTA süre penceresi TTS klip süresine bağlıdır (+ en çok 0,5 sn); SFX-only modunda tahmini 3–4 sn. Ekran metni ile TTS metni ortak metin kaynağını kullanır.

## Ülkeyi Bil
- Ülkeyi Bil için CTA 284–374 kare (30 fps: 3,0 sn), ilk cevap 374–425 kare (1,7 sn); üç öğeli verify örneğinde her cevap penceresi 0'dan büyük. Görsel kanıt: `artifacts/v1.6.4/visual-proof/`.

## Bilinen sınırlamalar ve doğrulama
- Timeline ve CTA/cevap ses başlangıçlarının preview/export eşleşmesi 15 şablon için kod/test ile doğrulandı; eşleşme bakımından kısıtlı şablon yok.
- Üretilen görsel kanıt MP4'leri sessizdir. GERÇEK TTS ile ses doğrulanmadı: CTA konuşması, ülke adlarının Türkçe okunması ve ses tutarlılığı kullanıcı tarafından uygulamada dinlenerek test edilmelidir. Testler gerçek telaffuzu veya ses miksini onaylamaz.
- `npm run typecheck`, `npm run verify`, `npm run build` release öncesi çalıştırılmalıdır; Windows EXE için CI iş akışı sonucuna bakılmalıdır.
