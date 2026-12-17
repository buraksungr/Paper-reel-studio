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


/* ------------------------------------------------------------------ */
/* v1.5.3: KONUŞMA METNİ HAZIRLAMA — dil sabitleme + telaffuz          */
/* ------------------------------------------------------------------ */

/**
 * Küçük telaffuz sözlüğü (yazım → okunuş). Türkçe içerikte yabancı
 * kısaltma/ödünç kelimelerin İngilizce okunmasını engeller. Eşleme
 * büyük/küçük harf duyarsızdır, kelime sınırında uygulanır.
 */
export const TTS_PRONUNCIATION_VERSION = 'tr-pronunciation-v4'

/** One-line rollback switch for the optional Turkish short-answer syllabification. */
export const ENABLE_TR_SHORT_ANSWER_SYLLABIFICATION = false
export const PRONUNCIATION_SYLLABLES_TR: Record<string, string> = {
  fosil: 'fo-sil',
  japonya: 'ja-pon-ya',
  mısır: 'mı-sır',
  misir: 'mı-sır'
}

export const PRONUNCIATION_TR: Record<string, string> = {
  quiz: 'kuiz',
  web: 'veb',
  wifi: 'vayfay',
  chat: 'çet',
  show: 'şov',
  logo: 'logo',
  'örn': 'örneğin',
  'vb': 've benzeri',
  'vs': 've saire',
  'dr': 'doktor',
  'prof': 'profesör'
}

/** 1-10 sayılarının Türkçe okunuşu ("Part 2" → "Part iki"). */
export const NUMBER_WORDS_TR: Record<number, string> = {
  1: 'bir', 2: 'iki', 3: 'üç', 4: 'dört', 5: 'beş',
  6: 'altı', 7: 'yedi', 8: 'sekiz', 9: 'dokuz', 10: 'on'
}

/** Bulunma eki: sayı okunuşuna göre "ikide", "üçte", "altıda", "onda". */
const LOCATIVE_SPOKEN_TR: Record<number, string> = {
  1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te',
  6: 'da', 7: 'de', 8: 'de', 9: 'da', 10: 'da'
}

/** Türkçe kurallı küçük harf: İ→i, I→ı (toLocaleLowerCase('tr') ile aynı). */
function trLower(word: string): string {
  return word.replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr')
}

/** Türkçe kurallı ilk harf büyütmek: i→İ, ı→I. */
function trUpperFirst(word: string): string {
  if (!word) return word
  const head = word[0] === 'i' ? 'İ' : word[0] === 'ı' ? 'I' : word[0].toLocaleUpperCase('tr')
  return head + word.slice(1)
}

/**
 * TÜMÜ BÜYÜK HARFLİ kelimeyi normal yazıma çevirir (Türkçe İ/ı kurallarıyla):
 * "FOSİL" → "Fosil", "IŞIK" → "Işık", "İSTANBUL" → "İstanbul".
 * TTS tümü-büyük metni harf harf heceleyebilir ya da dilini şaşırabilir;
 * cevaplara normal yazım telaffuzu belirgin biçimde düzeltir.
 * Kesme işaretli ekler korunur: "ANKARA\u2019DA" → "Ankara\u2019da".
 */
export function decapsAllCaps(text: string, lang: 'tr' | 'en'): string {
  return text.replace(/[A-ZÇĞİÖŞÜ]+[0-9]*/g, (word, offset: number, full: string) => {
    // Salt sayı içermeyen, en az 2 harfli tümü-büyük kelimeler
    if (word.length < 2) return word
    const lower = lang === 'en' ? word.toLocaleLowerCase('en') : trLower(word)
    // Kesme işaretinden SONRAKİ ek küçük kalır: "ANKARA\u2019DA" → "Ankara\u2019da"
    const prev = offset > 0 ? full.charAt(offset - 1) : ''
    if (prev === "'" || prev === '\u2019') return lower
    return lang === 'en' ? lower.charAt(0).toUpperCase() + lower.slice(1) : trUpperFirst(lower)
  })
}

/**
 * "Part 2\u2019de" → "Part ikide" (Türkçe sayı + doğru bulunma eki).
 * Yalnızca "Part <sayı>" kalıbına uygulanır; ekran yazısı DEĞİŞMEZ, bu
 * dönüşüm sadece TTS\u2019e giden konuşma kopyasında yapılır.
 */
export function spokenPartNumbersTr(text: string): string {
  return text
    .replace(/\bPart\s+(10|[1-9])(?:\s*(?:\u2019|')\s*([a-zçğıöşüA-ZÇĞİÖŞÜ]+))?/g, (_m, num, suffix) => {
      const n = Number(num)
      const word = NUMBER_WORDS_TR[n] ?? String(n)
      if (suffix) {
        const loc = LOCATIVE_SPOKEN_TR[n] ?? 'de'
        return `Part ${word}${loc}`
      }
      return `Part ${word}`
    })
    .replace(/\bilk\s+(10|[1-9])\s+partta\b/gi, (_m, num) => `ilk ${NUMBER_WORDS_TR[Number(num)] ?? num} partta`)
}

/**
 * v1.5.3: TTS\u2019e gönderilecek metnin SON hazırlığı (sanitize\u2019den önce):
 *  1) "Part N" sayıları Türkçe okunuşa çevrilir (TR).
 *  2) TÜMÜ BÜYÜK kelimeler normal yazıma iner (Türkçe İ/ı kuralları).
 *  3) Telaffuz sözlüğü uygulanır (yazım → okunuş).
 * Bu dönüşümler metne HİÇBİR talimat cümlesi EKLEMEZ — v1.0.5 kuralı geçerli:
 * contents yalnızca okunacak cümleyi taşır, dil bilgisi languageCode ve ses
 * seçimindedir (asla seslendirilmez).
 */
export function prepareSpeechText(raw: unknown, lang?: 'tr' | 'en', syllabificationEnabled = ENABLE_TR_SHORT_ANSWER_SYLLABIFICATION): string {
  let text = String(raw ?? '')
  if (!text.trim()) return text
  const isEn = lang === 'en'
  if (!isEn) {
    text = spokenPartNumbersTr(text)
    text = text.replace(/@CluePaperTR/gi, 'Klu Peypır Ti Ar').replace(/@CluePaper\b/gi, 'Klu Peypır')
  } else {
    text = text.replace(/@CluePaperTR/gi, 'Clue Paper T R').replace(/@CluePaper\b/gi, 'Clue Paper')
  }
  // Unknown social handles are kept on-screen but omitted from CTA speech when
  // no pronunciation rule is available; known CluePaper handles were spoken above.
  if (/like|follow|beğen|takip/i.test(text)) text = text.replace(/@[\p{L}\p{N}_]+/gu, '')
  text = decapsAllCaps(text, isEn ? 'en' : 'tr')
  if (!isEn) {
    if (syllabificationEnabled) {
      text = text.replace(/[A-Za-zÇĞİÖŞÜçğıöşü]+(?:-[A-Za-zÇĞİÖŞÜçğıöşü]+)*/g, (word) => {
        const key = trLower(word)
        const syllables = PRONUNCIATION_SYLLABLES_TR[key]
        if (!syllables) return word
        return word.charAt(0) === trLower(word.charAt(0)) ? syllables : trUpperFirst(syllables)
      })
    }
    text = text.replace(/[A-Za-zÇĞİÖŞÜçğıöşü]+(?:\.[A-Za-zÇĞİÖŞÜçğıöşü]+)*/g, (word) => {
      const key = trLower(word.replace(/\.$/, ''))
      const hit = PRONUNCIATION_TR[key]
      if (!hit) return word
      // Baş harf büyüklüğü korunur: "Quiz" → "Kuiz"
      const startsUpper = word.charAt(0) !== trLower(word.charAt(0))
      const spoken = startsUpper ? trUpperFirst(hit) : hit
      return word.endsWith('.') ? `${spoken}.` : spoken
    })
  }
  return text
}
