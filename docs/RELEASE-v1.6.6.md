# Paper Reel Studio v1.6.6

## Türkçe kısa cevap TTS
- TR modunda yalnızca Gemini motoruyla üretilen en fazla 3 kelimelik cevap klipleri için TTS'e sabit “Doğru cevap, <cevap>.” taşıyıcısı gönderilir; üretilen WAV'daki taşıyıcı/cevap arasındaki sessizlik algılanıp klip cevap öncesinden kırpılır. Video ekranındaki metin değişmez; soru, şık, ipucu, CTA, sayım ve diğer TTS satırlarına taşıyıcı eklenmez.
- Sessizlik bulunamazsa veya kesim klibi 0,25 saniyenin altına indirecekse kırpma yapılmaz; taşıyıcı cümleli klip atlanır (eksik/başarısız işaretlenir) ve sentez durumunda kullanıcı uyarılır. Kelime-only yöntemine düşülmez. Edge yolu değişmez.
- Eski heceleme sözlüğü varsayılan kapalıdır. Önbellek telaffuz sürümü v4; cevap taşıyıcı sürümü ayrıca cache anahtarındadır. Kullanıcı verisi ve “Kullanıldı” geçmişi korunur.

**Gerçek TTS çıktısı doğrulanmadı, kullanıcı şu cevapları dinlemeli: aslan, kahve, İstanbul, Japonya, Fosil.**

Kırpma entegrasyon testi Windows CI'da: geçti.

Windows verify statik kaynak kontrolleri CRLF'yi LF'ye normalize eder; eşikler gevşetilmez. Windows CI'da tam `npm run verify` raporlanır ve test adları/sonuçları summary/log'a yazılır. Verify bloklayıcı değildir; typecheck tek bloklayıcı kalite kapısıdır.
