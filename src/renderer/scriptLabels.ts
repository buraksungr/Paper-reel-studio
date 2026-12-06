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
  // v1.5.5: giriş kartındaki KAVRAM ŞERİDİ anonsu (anahtar: 'concept')
  if (kind === 'concept' || key === 'concept') return en ? 'Concept line (intro card)' : 'Kavram şeridi (giriş kartı)'
  if (kind === 'cta') return en ? 'Like & Follow (CTA — once)' : 'Beğen & Takip Et (CTA — tek sefer)'
  // v1.4.1: parça geçiş konuşması klibi ('outro-part3' → "Bölüm 3 kapanışı")
  const mp = /^outro-part(\d+)$/.exec(key ?? '')
  if (kind === 'outro' && mp) return en ? `Part ${mp[1]} bridge (transition line)` : `Bölüm ${mp[1]} kapanışı (geçiş konuşması)`
  if (kind === 'outro') return en ? 'Outro (closing line)' : 'Kapanış (Outro)'
  if (kind === 'question') return en ? `${n}. Question` : `${n}. Soru`
  return en ? `${n}. Answer` : `${n}. Cevap`
}
