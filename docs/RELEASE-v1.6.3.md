# Paper Reel Studio v1.6.3

## Quiz: ilk cevaptan önce Beğen & Takip Et kartı

- Quiz şablonunda ortalanmış, beyaz ve siyah çerçeveli kart; sabit siyah “BEĞEN & TAKİP ET” başlığı, kırmızı kalp, sarı takip ikonu ve `@CluePaperTR` etiketi.
- Varsayılan mesaj: “Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!”
- Quiz transkriptindeki `q1-cta` satırı yalnızca ana mesajı değiştirir. Düzenlenen metin TTS satırı ve kart kopyası olarak aynı resolver'dan geçer; boş metin varsayılana döner. Tasarım başlığı, ikonlar ve handle sabittir; alternatif CTA menüsü yoktur.
- Kart ilk sorunun geri sayımından sonra ve cevabın açılmasından hemen önce gelir. TTS klibi mevcutsa pencere klip süresi + kısa çıkış payına göre; klip yoksa metin uzunluğu ve tempo ile tahmin edilir. Cevap animasyonu/sesi kart tamamlanana kadar bekler. Diğer şablonların CTA tasarımları değişmemiştir.

## Doğrulama durumu / bilinen sınırlama

- `npm run typecheck`, `npm run verify`, `git diff --check` ve `npm run build:all` başarılıdır.
- Varsayılan ve değiştirilmiş metinle Remotion + FFmpeg sessiz MP4 örnekleri oluşturulmuş ve kareleri incelenmiştir. Bu sessiz örnekler ses doğrulaması değildir.
- Bu geliştirme ortamında canlı Edge TTS bağlantısı `ECONNRESET` ile başarısız oldu. Gerçek ses klibi üretilmedi; dolayısıyla telaffuz, ses dalgası/klip süresi ve ekrandaki metinle gerçek konuşmanın birebir eşleşmesi bu sürümde canlı sesle dinlenerek doğrulanmış değildir. Otomatik testler yalnızca TTS metninin aynı CTA metninden türetildiğini ve zaman çizelgesinin klip metadata'sını kullandığını doğrular.
- Gemini TTS bu ortamda erişilebilir kullanıcı API anahtarı/izinli dış ağ bağlantısı olmadığı için canlı denenemedi. Uygulamada motorlar arası sessiz otomatik geçiş yoktur; bu davranış bilerek korunur.
- Referans “Mimari Tarih Sıralaması” MP4'ü çalışma alanında bulunamadı ve Drive aramasında dosya adıyla eşleşme çıkmadı; görsel karşılaştırma yapılamadı.
