# v1.6.4 sessiz görsel kanıtı

Yeniden üretim: `node scripts/verify/render-cta-evidence.mjs` (Remotion bundle + Chromium + kaynak FFmpeg/ffprobe). Üç örnekte TTS ve SFX kapalı; `ffprobe` yalnızca video akışını doğruluyor.

| Şablon | CTA kareleri | Cevap kareleri | Kanıt dosyaları | Görsel gözlem |
|---|---:|---:|---|---|
| Yanlış Hangisi? | 270–360 | 360–438 | `falseone-silent-proof.mp4`, `falseone-cta.jpg`, `falseone-answer.jpg` | CTA karesinde kart görünür; cevap işaretleri henüz görünmez. Cevap karesinde doğru/yanlış işaretleri görünür. |
| Mit mi Gerçek mi? | 255–345 | 345–417 | `myth-silent-proof.mp4`, `myth-cta.jpg`, `myth-answer.jpg` | CTA, hüküm damgasından önce; sonraki cevap karesinde “GERÇEK” damgası görünür. |
| Ülkeyi Bil | 284–374 | 374–425 | `flag-silent-proof.mp4`, `flag-cta.jpg`, `flag-answer-late.jpg` | CTA sırasında bayrak gizli; cevap penceresinin son karesinde Türkiye bayrağı ve ülke adı görünür. |

Yanlış Hangisi? part 2 için CTA'sız kontrol: `falseone-part2-no-cta-proof.mp4`, `falseone-part2-answer.jpg`; CTA timeline'da bulunmuyor ve cevap sahnesi görünüyor. Tüm kart görsellerinde ortak TR metni kadraja sığıyor; TTS testleri ses metnini telaffuz dönüşümüyle denetler, gerçek ses üretimi yapılmadı.
