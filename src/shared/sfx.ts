/**
 * v1.0.6 — SFX SES PAKETİ kataloğu.
 *
 * 6 kategori × 4 doğal/retro seçenek (assets/sfx/ altında üretilir:
 * `node scripts/gen-sfx.mjs`). Kullanıcı seçimi `VoiceSettings.sfxChoices`
 * içinde saklanır; hem canlı önizleme (Remotion <Sfx>) hem ffmpeg render
 * (exportAudio.pushSfx) AYNI dosyayı çalar.
 *
 * Seçim yoksa v1.0.5 varsayılanları (legacy set) kullanılır — davranış
 * geriye dönük birebir aynıdır.
 */
export type SfxCategory = 'intro' | 'transition' | 'countdown' | 'cta' | 'reveal' | 'outro'

export interface SfxOption {
  /** assets/sfx/ altındaki dosya adı */
  file: string
  /** Sağ panelde görünen Türkçe etiket */
  label: string
}

export interface SfxCategoryInfo {
  key: SfxCategory
  label: string
  options: SfxOption[]
}

export const SFX_CATALOG: SfxCategoryInfo[] = [
  {
    key: 'intro',
    label: 'Intro (Giriş Kartı)',
    options: [
      { file: 'intro-a.wav', label: 'Yumuşak Kağıt Açılışı' },
      { file: 'intro-b.wav', label: 'Matbaa Damgası' },
      { file: 'intro-c.wav', label: 'Sıcak Akor' },
      { file: 'intro-d.wav', label: 'Hafif Vurgu' }
    ]
  },
  {
    key: 'transition',
    label: 'Transition (Geçiş)',
    options: [
      { file: 'transition-a.wav', label: 'İnce Gazete Çevirme' },
      { file: 'transition-b.wav', label: 'Soft Whoosh' },
      { file: 'transition-c.wav', label: 'Yumuşak Kart Sürtünmesi' },
      { file: 'transition-d.wav', label: 'Hafif Tık' }
    ]
  },
  {
    key: 'countdown',
    label: 'Countdown (Geri Sayım)',
    options: [
      { file: 'countdown-a.wav', label: 'Mekanik Saat Tiki' },
      { file: 'countdown-b.wav', label: 'Woodblock' },
      { file: 'countdown-c.wav', label: 'Yumuşak Kalem Tıklaması' },
      { file: 'countdown-d.wav', label: 'Klasik Yumuşak Nabız' }
    ]
  },
  {
    key: 'cta',
    label: 'CTA (Takip/Beğeni)',
    options: [
      { file: 'cta-a.wav', label: 'Hafif Zil Vurgusu' },
      { file: 'cta-b.wav', label: 'Yumuşak Pop' },
      { file: 'cta-c.wav', label: 'Kağıt Damgası' },
      { file: 'cta-d.wav', label: 'İkili Yumuşak Nota' }
    ]
  },
  {
    key: 'reveal',
    label: 'Reveal (Cevap Açılışı)',
    options: [
      { file: 'reveal-a.wav', label: 'Sıcak Marimba' },
      { file: 'reveal-b.wav', label: 'Klasik Yarışma Zili' },
      { file: 'reveal-c.wav', label: 'Yumuşak Piyano Akoru' },
      { file: 'reveal-d.wav', label: 'Ahşap Çift Tık' }
    ]
  },
  {
    key: 'outro',
    label: 'Outro (Kapanış)',
    options: [
      { file: 'outro-a.wav', label: 'Gazete Katlama' },
      { file: 'outro-b.wav', label: 'Sıcak Bitiş Akoru' },
      { file: 'outro-c.wav', label: 'Yumuşak Zil Kapanışı' },
      { file: 'outro-d.wav', label: 'Kısa Mühür' }
    ]
  }
]

/** Seçim yoksa çalınacak v1.0.5 varsayılan dosyaları (kategori başına) */
export const SFX_DEFAULTS: Record<SfxCategory, string[]> = {
  intro: ['whoosh.wav', 'paper.wav'],
  transition: ['whoosh.wav'],
  countdown: ['tick.wav'],
  cta: ['whoosh.wav'],
  reveal: ['gong.wav', 'correct.wav'],
  outro: ['finish.wav']
}

/** Geri sayımın SON karesi için varsayılan (seçim yoksa) */
export const SFX_COUNTDOWN_FINAL_DEFAULT = 'tick-final.wav'

/**
 * Dosya başına göreli efekt seviyesi (sfxVolume ile çarpılır). Önizleme ve
 * ffmpeg miksi AYNI tabloyu kullanır → seçilen sesler birebir aynı duyum.
 */
const SFX_FILE_VOLUME: Record<string, number> = {
  'whoosh.wav': 0.7,
  'paper.wav': 0.7,
  'gong.wav': 0.85,
  'correct.wav': 1,
  'tick.wav': 0.62,
  'tick-final.wav': 0.9,
  'finish.wav': 0.85,
  'slide.wav': 0.75,
  'pencil.wav': 0.5
}

export function sfxVolumeFor(file: string): number {
  return SFX_FILE_VOLUME[file] ?? 0.8
}

const CATALOG_FILES = new Set<string>()
for (const cat of SFX_CATALOG) for (const o of cat.options) CATALOG_FILES.add(o.file)

/** Kullanıcı seçimi geçerli mi (katalogda var mı)? */
export function sfxChoiceFor(cat: SfxCategory, choices?: Partial<Record<SfxCategory, string>> | null): string | null {
  const f = (choices?.[cat] ?? '').trim()
  return f && CATALOG_FILES.has(f) ? f : null
}

/**
 * Kategori için çalınacak dosya listesi: kullanıcı seçimi TEK dosyaysa
 * onu, değilse legacy varsayılanları döndürür. Önizleme ve render aynı
 * fonksiyonu kullanır → birebir aynı sesler.
 */
export function resolveSfxFiles(cat: SfxCategory, choices?: Partial<Record<SfxCategory, string>> | null): string[] {
  const picked = sfxChoiceFor(cat, choices)
  return picked ? [picked] : SFX_DEFAULTS[cat]
}

/** Geri sayım son kare sesi: seçim varsa o, yoksa tick-final.wav */
export function resolveSfxCountdownFinal(choices?: Partial<Record<SfxCategory, string>> | null): string {
  return sfxChoiceFor('countdown', choices) ?? SFX_COUNTDOWN_FINAL_DEFAULT
}

/* ------------------------------------------------------------------ */
/* v1.5.5: MİT Mİ GERÇEK Mİ? — KARAR MÜHRÜ EFEKTLERİ                    */
/* ------------------------------------------------------------------ */

/**
 * DAMGA sesi: "GERÇEK" mührü parlak bir onay ziliyle, "MİT" mührü alçalan tok
 * bir vuruşla oturur. Dosyalar `scripts/gen-sfx.mjs` içinde kodla sentezlenir
 * (telifsiz, çevrimdışı). Seçilebilir SFX paketlerinden BAĞIMSIZDIR: kullanıcı
 * reveal paketini değiştirse bile karar mührü bu iki sesle duyulur (reveal
 * paketi ayrıca çalar).
 */
export const MYTH_VERDICT_SFX = {
  true: 'myth-true.wav',
  myth: 'reveal-miss.wav'
} as const

/**
 * Mührün OTURMA anıyla eşleşmesi için küçük gecikme (sn). Önizleme (SimpleFrame
 * Sequence `from`) ve FFmpeg miksi (adelay) AYNI değeri kullanır → karar sesi
 * iki çıktıda da aynı karede duyulur.
 */
export const MYTH_VERDICT_DELAY_SECONDS = 0.15

/** Karar mührü sesi: yalnızca 'myth' kırmızı mühürdür; diğer her şey GERÇEK. */
export function mythVerdictSfx(verdict: unknown): string {
  return verdict === 'myth' ? MYTH_VERDICT_SFX.myth : MYTH_VERDICT_SFX.true
}
