/**
 * v1.0.5: TTS metin saflaştırma — Gemini TTS'e giden `contents` alanı
 * YALNIZCA okunacak çıplak cümleyi içerir.
 *
 * Sorun: TTS modelleri text-to-audio çalışır; `contents` içine yazılan HER
 * metin (rol/ton/talimat önekleri, sistem etiketleri, sahne yönleri) SESLİ
 * OKUNUR. "Türkçe bir sunucu gibi oku:" tarzı sarmalayıcılar videoda sunucunun
 * talimatı yüksek sesle okumasına yol açıyordu.
 *
 * Çözüm:
 *  1) `sanitizeTtsText()` — metindeki sistem etiketlerini, köşeli/yuvarlak
 *     parantezli sahne yönlerini ([enerjik], (hızlı) …) ve teknik önekleri
 *     ("Soru 1:", "Prompt:", "Oku:" …) TTS isteğinden ÖNCE söker.
 *  2) Gemini payload'ı çıplak metin + `speechConfig.voiceConfig` taşır;
 *     `systemInstruction` HİÇ kullanılmaz (seslendirilebilir veya 400 üretebilir).
 */

/** `<style>warm</style>` gibi İÇERİKLİ sistem/SSML bloklarını tümden söker. */
const TAG_BLOCK_RE = /<([a-zA-Z][\w-]*)[^>]*>[\s\S]*?<\/\1>/g

/** Kalan tekil `<tag>` / `</tag>` işaretlerini söker. */
const TAG_RE = /<\/?[a-zA-Z][^>]*>/g

/** [enerjik], (hızlı), {ton: sıcak} gibi sahne yönlerini söker. */
const STAGE_RE = /[\[(\{][^\]\)\}]{0,60}[\]\)\}]/g

/** Satır başındaki teknik önekler: "Soru 1:", "Prompt:", "Oku:", "System:", "Talimat:", "Ton:" … */
const PREFIX_RE =
  /^(?:soru\s*\d*|prompt|oku(?:nacak)?|okuma|sistem|system|talimat|instruction|ton|tone|not|note|giriş|intro|cta|cevap\s*\d*|answer|host|sunucu|spiker|voice|ses)\s*[:\-–—>]\s*/gi

/** Markdown vurgu işaretleri (**kalın**, _alt_) ve kontrol karakterleri. */
const MD_RE = /[*_`~]/g

/**
 * TTS'e gönderilecek metni saflaştırır: yalnızca okunacak çıplak cümle kalır.
 * Boş sonuç dönerse çağıran taraf orijinal (trim edilmiş) metne düşmelidir.
 */
export function sanitizeTtsText(raw: unknown): string {
  let text = String(raw ?? '')
  text = text.replace(/\r/g, ' ')
  text = text.replace(TAG_BLOCK_RE, ' ')
  text = text.replace(TAG_RE, ' ')
  text = text.replace(STAGE_RE, ' ')
  text = text.replace(MD_RE, ' ')
  // Teknik önekler satır satır ve zincirleme sökülür ("Soru 1: Oku: …")
  text = text
    .split('\n')
    .map((line) => {
      let out = line.trim()
      for (let i = 0; i < 4; i++) {
        const next = out.replace(PREFIX_RE, '')
        if (next === out) break
        out = next.trim()
      }
      return out
    })
    .filter((line) => line.length > 0)
    .join(' ')
  text = text.replace(/\s+/g, ' ').trim()
  // Her şey önek/etiketten ibaretse ham metne düş (asla boş klip isteme)
  if (!text) text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  return text
}

/**
 * Gemini TTS `contents` yükü — ÇIPLAK METİN. Rol/ton/talimat cümlesi YOK,
 * systemInstruction YOK; ses kimliği yalnızca `speechConfig.voiceConfig`'te.
 */
export function ttsContents(text: unknown): Array<{ role: 'user'; parts: Array<{ text: string }> }> {
  return [{ role: 'user', parts: [{ text: sanitizeTtsText(text) }] }]
}
