/**
 * Sayı okunuşları (TTS için) — TR ve EN.
 *
 * v1.6.0'a kadar bu yardımcılar `mathGen.ts` (Hızlı İşlem şablonu) içindeydi.
 * Hızlı İşlem şablonu KALDIRILDI ama okunuşlar hâlâ kullanılıyor:
 *   • Sıradaki Sayı — dizinin seslendirilmesi ("iki, dört, altı, sekiz")
 *   • store.voiceItemsFor — sayısal cevapların okunuşu
 * Bu yüzden bağımsız, şablonsuz bir modüle taşındı (davranış birebir aynı).
 */

/* ------------------------------------------------------------------ */
/* Türkçe sayı okunuşu (TTS için; 0 … 999.999)                         */
/* ------------------------------------------------------------------ */

const ONES_TR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
const TENS_TR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan']

function threeDigitsTr(n: number): string {
  const parts: string[] = []
  const h = Math.floor(n / 100)
  const rest = n % 100
  if (h > 0) {
    parts.push(h === 1 ? 'yüz' : `${ONES_TR[h]} yüz`)
  }
  const t = Math.floor(rest / 10)
  const o = rest % 10
  if (t > 0) parts.push(TENS_TR[t])
  if (o > 0) parts.push(ONES_TR[o])
  return parts.join(' ')
}

/** Tam sayı → Türkçe okunuş (örn. 102 → "yüz iki", 17 → "on yedi"). */
export function numberToTurkish(n: number): string {
  const v = Math.round(n)
  if (!Number.isFinite(v)) return ''
  if (v === 0) return 'sıfır'
  const neg = v < 0
  let x = Math.abs(v)
  const groups: number[] = []
  while (x > 0) {
    groups.push(x % 1000)
    x = Math.floor(x / 1000)
  }
  const names = ['', 'bin', 'milyon', 'milyar']
  const out: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i]
    if (g === 0) continue
    const word = threeDigitsTr(g)
    if (i === 1 && g === 1) out.push('bin')
    else out.push(`${word}${names[i] ? ` ${names[i]}` : ''}`)
  }
  return `${neg ? 'eksi ' : ''}${out.join(' ')}`.trim()
}

/** Tam sayı → İngilizce okunuş (EN dil modu) */
const ONES_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const TEENS_EN = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS_EN = ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

export function numberToEnglish(n: number): string {
  const v = Math.round(n)
  if (!Number.isFinite(v)) return ''
  if (v === 0) return 'zero'
  if (v < 1000000) return enGroup(v)
  return String(v)
}

function enGroup(n: number): string {
  if (n >= 1000000) return `${enGroup(Math.floor(n / 1000000))} million ${enGroup(n % 1000000)}`.trim()
  if (n >= 1000) return `${enGroup(Math.floor(n / 1000))} thousand ${enGroup(n % 1000)}`.trim()
  if (n >= 100) return `${ONES_EN[Math.floor(n / 100)]} hundred ${enGroup(n % 100)}`.trim()
  if (n >= 20) return `${TENS_EN[Math.floor(n / 10)]} ${ONES_EN[n % 10]}`.trim()
  if (n >= 10) return TEENS_EN[n - 10]
  return ONES_EN[n]
}
