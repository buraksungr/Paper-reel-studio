/**
 * Sunucu scripti satır etiketleri — TEK kaynak (v1.0.3).
 *
 * Hem ScriptPanel satır başlıkları hem de eksik klip özeti
 * ("şu klipler eksik: 2. Soru, 3. Soru") aynı etiketleri kullanır; böylece
 * arayüzdeki ad ile seslendirme anahtarı asla ayrışmaz.
 */

/** `q1-question` → "1. Soru" · `q1-cta` → "Beğen & Takip Et" · `outro` → "Kapanış (Outro)" */
export function scriptLineLabel(key: string, kind: string, en: boolean): string {
  const m = /^[a-z]+(\d+)-(question|answer|cta)$/.exec(key ?? '')
  const n = m ? m[1] : '?'
  if (kind === 'cta') return en ? 'Like & Follow (CTA — once)' : 'Beğen & Takip Et (CTA — tek sefer)'
  if (kind === 'outro') return en ? 'Outro (closing line)' : 'Kapanış (Outro)'
  if (kind === 'question') return en ? `${n}. Question` : `${n}. Soru`
  return en ? `${n}. Answer` : `${n}. Cevap`
}
