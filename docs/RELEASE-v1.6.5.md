# Paper Reel Studio v1.6.5

## Türkçe kısa cevap telaffuzu
- TR TTS kopyasında, sözlükte bulunan `Fosil`, `Japonya`, `Mısır` için hecelemeli telaffuz gösterimi etkinleştirildi. Video ekranındaki cevap metni değişmez; sözlük dışı kelimelere dokunulmaz. EN modu etkilenmez.
- Özellik bayrağı `ENABLE_TR_SHORT_ANSWER_SYLLABIFICATION` varsayılan olarak açıktır; `src/shared/ttsText.ts` içindeki `true` değerini `false` yapmak tek satırlık geri alma yoludur.
- Önbellek telaffuz sürümü v3'tür; eski klipler bu sözlük sürümünde yeniden kullanılmaz. Dil de önbellek anahtarında ayrıdır.
- Release Windows CI'da tam `npm run verify` bloklayıcı kapıdır; ikon fixture'ları test öncesinde üretilir. Görsel kanıt testleri platforma uygun `ffprobe-static` yolunu kullanır.

**Tam verify sonucu: tüm testler geçti. Gerçek TTS çıktısı doğrulanmadı; Fosil, Japonya, Mısır, Kahve, İstanbul dinlenmeli.**
