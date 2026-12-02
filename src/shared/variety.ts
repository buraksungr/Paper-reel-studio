/**
 * v1.2.0 — ÇEŞİTLİLİK TOHUMLARI (anti-tekrar).
 *
 * Her üretim isteğinde prompt'a rastgele 2 açı (perspektif) tohumu ve
 * "son üretilenler + kaçınılacaklar" listesi enjekte edilir; böylece aynı
 * konu/şablonda ardışık üretimler klişe tekrara düşmez.
 */

export const ANGLE_CATALOG: Record<'tr' | 'en', string[]> = {
  tr: [
    'tarihi dönüm noktaları ve ilkler',
    'az bilinen gerçekler ve yaygın yanlış inanışlar',
    'kurallar, terminoloji ve işin mutfağı',
    'rekorlar, istatistikler ve sayılar',
    'ikonik anlar, sözler ve isimler',
    'farklı dönemler: eski kuşak vs yeni kuşak',
    'bölgeler ve yerel farklılıklar',
    'araçlar, nesneler ve malzemeler',
    'ekonomi, üretim ve ticaret tarafı',
    'kültür, sanat ve gündelik hayat ayrıntıları'
  ],
  en: [
    'historical milestones and firsts',
    'lesser-known facts and common misconceptions',
    'rules, terminology and craft details',
    'records, statistics and numbers',
    'iconic moments, quotes and names',
    'different eras: old generation vs new',
    'regions and local variations',
    'tools, objects and materials',
    'economy, production and trade side',
    'culture, art and everyday-life details'
  ]
}

/** Katalogdan tekrarsız `count` açı seçer (rand enjekte edilebilir). */
export function pickAngles(lang: 'tr' | 'en', count = 2, rand: () => number = Math.random): string[] {
  const pool = [...ANGLE_CATALOG[lang === 'en' ? 'en' : 'tr']]
  const out: string[] = []
  while (out.length < count && pool.length > 0) {
    const idx = Math.min(pool.length - 1, Math.floor(rand() * pool.length))
    out.push(pool.splice(idx, 1)[0])
  }
  return out
}

/**
 * Prompt'a eklenecek çeşitlilik + anti-tekrar bloğu.
 * `recent`: bu oturumda son üretilen soru/ipucu metinleri (yuvarlanan liste).
 * `avoid`: kullanılmış + sabitlenmiş + listelenmiş öğelerin normalize anahtarları.
 */
export function varietyBlock(lang: 'tr' | 'en', angles: string[], recent: string[], avoid: string[]): string {
  const en = lang === 'en'
  const lines: string[] = []
  lines.push(
    en
      ? `VARIETY (v1.2.0): focus this batch on these angles: ${angles.join('; ')}. Mix perspectives; avoid cliché repeats of earlier batches.`
      : `ÇEŞİTLİLİK (v1.2.0): bu partiyi şu açılara odakla: ${angles.join('; ')}. Perspektifleri karıştır; önceki partilerin klişe tekrarından kaçın.`
  )
  if (recent.length > 0) {
    lines.push(
      en
        ? `RECENTLY GENERATED (do NOT repeat or closely rephrase): ${recent.slice(0, 12).join(' | ')}`
        : `SON ÜRETİLENLER (TEKRARLAMA, benzerini de yazma): ${recent.slice(0, 12).join(' | ')}`
    )
  }
  if (avoid.length > 0) {
    lines.push(
      en
        ? `FORBIDDEN (already used or kept by the user — never output these or near-identical variants): ${avoid.slice(0, 40).join(' | ')}`
        : `YASAKLI (daha önce kullanıldı veya kullanıcı sabitledi — bunları ya da neredeyse aynısını ASLA üretme): ${avoid.slice(0, 40).join(' | ')}`
    )
  }
  return lines.join('\n')
}
