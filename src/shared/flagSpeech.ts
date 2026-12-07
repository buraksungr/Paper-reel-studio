import { COUNTRY_BY_CODE, resolveCountry } from './flags'
import type { FlagItem } from './types'

/** Ülkeyi Bil'e özel: ekrandaki locale'den bağımsız, TTS için kanonik ülke adı. */
export function flagSpokenCountry(item: Pick<FlagItem, 'code' | 'country' | 'countryEn'>, lang: 'tr' | 'en' = 'tr'): string {
  if (lang === 'en') return item.countryEn?.trim() || item.country.trim()
  const code = String(item.code ?? '').trim().toLocaleLowerCase('en-US')
  const canonical = COUNTRY_BY_CODE[code] ?? resolveCountry(item.countryEn || item.country)
  // Unknown content must never fall back to its English display label in Turkish TTS.
  return canonical?.country ?? 'ülke'
}

export const FLAG_CTA_TEXT_TR = 'CluePaperTR hesabını takip edip videoyu beğenmeyi unutma!'
