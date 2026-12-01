/**
 * Paper Reel Studio — Görsel kimlik sabitleri.
 * Ekteki referans görselin (retro-editoryal baskı / bulmaca sayfası) birebir
 * renk, çizgi ve tipografi değerleri.
 */

export const COLORS = {
  /** Sıcak kırık beyaz / krem zemin */
  paper: '#F5F3E8',
  /** Kutular, ızgara dolgusu */
  white: '#FFFFFF',
  /** Çerçeveler, harfler, metin */
  ink: '#1E1E1E',
  /** Vurgu rozeti */
  red: '#E6392E',
  /** Kırmızı rozet üzerindeki metin */
  badgeText: '#FFFFFF',
  /** İkincil gri (yardımcı metin) */
  inkSoft: '#5A574E',
  /** Doğru cevap vurgusu için kullanılan sıcak vurgu */
  highlight: '#F4D35E',
  /** Doğru cevap / kazanan vurgusu — canlı yeşil */
  green: '#22C55E',
  /** Yeşilin editoryal koyu tonu */
  greenDeep: '#16A34A',
  /** Yeşil vurgunun açık zemini */
  greenSoft: '#DCFCE7'
} as const

export const FONTS = {
  display: "'Fraunces', 'Georgia', serif",
  sans: "'DM Sans', 'Segoe UI', system-ui, sans-serif"
} as const

/** Kullanıcının seçebileceği hazır arka plan paleti */
export const BACKGROUND_PRESETS: Array<{ name: string; value: string }> = [
  { name: 'Krem (varsayılan)', value: '#F5F3E8' },
  { name: 'Kağıt beyazı', value: '#FBF9F1' },
  { name: 'Bebe mavisi', value: '#DDE8EF' },
  { name: 'Adaçayı', value: '#E2E9DC' },
  { name: 'Pudra', value: '#F3E1DC' },
  { name: 'Kum', value: '#EFE3CF' },
  { name: 'Lavanta', value: '#E7E1EF' },
  { name: 'Gece mürekkebi', value: '#25231F' }
]

/** Video yazı rengi için hazır palet */
export const FONT_COLOR_PRESETS: Array<{ name: string; value: string }> = [
  { name: 'Koyu Mürekkep', value: '#1E1E1E' },
  { name: 'Saf Beyaz', value: '#FFFFFF' },
  { name: 'Sıcak Krem', value: '#F5F3E8' },
  { name: 'Koyu Kahve', value: '#3B2F2F' },
  { name: 'Lacivert', value: '#1B2A4A' },
  { name: 'Kırmızı Vurgu', value: '#E6392E' }
]

/**
 * Kontrast koruması: verilen dolgu rengi üzerinde okunaklı mürekkep rengi.
 * Beyaz kutular her zaman #1E1E1E ile yazılır (font renginden bağımsız).
 */
export function inkOn(fill: string): string {
  const hex = fill.replace('#', '')
  if (hex.length !== 6) return COLORS.ink
  const r = parseInt(hex.slice(0, 2), 16) / 255
  const g = parseInt(hex.slice(2, 4), 16) / 255
  const b = parseInt(hex.slice(4, 6), 16) / 255
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return lum > 0.45 ? COLORS.ink : COLORS.white
}

/** Kenar/sınır yardımcıları */
export const FRAME = {
  thin: 3,
  regular: 5,
  heavy: 8
} as const

/**
 * Reels/Shorts güvenli alanı (1080x1920 içinde).
 * v1.0.7: platform arayüzünden nefes payı — üst durum çubuğu için daha fazla
 * boşluk (250→284), alt açıklama/kontroller için daha yüksek taban (420→470),
 * sol/sağ kenarlardan daha geniş pay (60→84). Önizlemedeki "GÜVENLİ ALAN"
 * rehberi de aynı sabiti kullanır → gösterge daima güncel sınırlarla hizalı.
 */
export const SAFE_ZONE = {
  top: 284,
  bottom: 470,
  left: 84,
  right: 84
} as const

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30
} as const
