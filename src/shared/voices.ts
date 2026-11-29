/**
 * Ücretsiz seslendirme (Edge TTS) ses kataloğu — TR ve EN.
 *
 * Kural: ses ile metin dili ASLA ayrışmaz. Dil modu TR ise tr-TR Neural,
 * EN ise en-US Neural sesleri kullanılır. Gemini ses adları (Sadaltager,
 * Kore…) hiçbir zaman Edge motoruna gönderilmez; bu tablo üzerinden geçerli
 * bir Neural adına eşlenir.
 */

export type VoiceLanguage = 'tr' | 'en'

export const EDGE_VOICE_FEMALE = 'tr-TR-EmelNeural'
export const EDGE_VOICE_MALE = 'tr-TR-AhmetNeural'
export const EDGE_VOICE_FEMALE_EN = 'en-US-AvaNeural'
export const EDGE_VOICE_MALE_EN = 'en-US-AndrewNeural'

/** Dile göre varsayılan ücretsiz Edge sesi */
export function defaultEdgeVoice(language?: string, female = false): string {
  if (language === 'en') return female ? EDGE_VOICE_FEMALE_EN : EDGE_VOICE_MALE_EN
  return female ? EDGE_VOICE_FEMALE : EDGE_VOICE_MALE
}

export const EDGE_VOICES = [
  { id: EDGE_VOICE_FEMALE, label: 'Emel — kadın, sıcak (tr-TR)' },
  { id: EDGE_VOICE_MALE, label: 'Ahmet — erkek, net (tr-TR)' },
  { id: `${EDGE_VOICE_FEMALE}|pitch+50Hz`, label: 'Emel — enerjik (perde +)' },
  { id: `${EDGE_VOICE_MALE}|pitch+30Hz`, label: 'Ahmet — sunucu tonu' }
]

export const EDGE_VOICES_EN = [
  { id: EDGE_VOICE_FEMALE_EN, label: 'Ava — female, warm (en-US)' },
  { id: EDGE_VOICE_MALE_EN, label: 'Andrew — male, clear (en-US)' },
  { id: `${EDGE_VOICE_FEMALE_EN}|pitch+40Hz`, label: 'Ava — upbeat (pitch +)' },
  { id: `${EDGE_VOICE_MALE_EN}|pitch+30Hz`, label: 'Andrew — host tone' }
]

/** Dil moduna göre ücretsiz Edge ses listesi (Ayarlar → Ses) */
export function edgeVoicesFor(language?: string): Array<{ id: string; label: string }> {
  return language === 'en' ? EDGE_VOICES_EN : EDGE_VOICES
}

/** Seçili ses adı bu dil moduna uygun mu? (örn. EN modda tr-TR ses kalmamalı) */
export function voiceMatchesLanguage(voice: string | undefined, language?: string): boolean {
  const base = (voice ?? '').split('|')[0]
  return language === 'en' ? /^en-/i.test(base) : /^tr-/i.test(base)
}
