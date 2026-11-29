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

/** Kenar/sınır yardımcıları */
export const FRAME = {
  thin: 3,
  regular: 5,
  heavy: 8
} as const

/** Reels güvenli alanı (1080x1920 içinde) */
export const SAFE_ZONE = {
  top: 250,
  bottom: 420,
  left: 60,
  right: 60
} as const

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30
} as const
