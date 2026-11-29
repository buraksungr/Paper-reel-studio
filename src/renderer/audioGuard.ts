/**
 * Önizleme ses bekçisi.
 *
 * Şablon değiştirildiğinde eski şablonun seslendirmesi çalmaya devam ediyordu
 * (Player'ın paylaşılan <audio> etiketleri mount'ta kalıyordu). Bu modül DOM'daki
 * tüm medya öğelerini anında durdurur/sıfırlar; PreviewPanel ayrıca Player'ı
 * benzersiz bir `key` ile yeniden mount eder, böylece ses havuzu temiz kurulur.
 */

/** DOM'daki tüm <audio>/<video> öğelerini durdurur ve başa sarar. */
export function stopAllPreviewAudio(): number {
  if (typeof document === 'undefined') return 0
  let stopped = 0
  try {
    const nodes = document.querySelectorAll<HTMLMediaElement>('audio, video')
    nodes.forEach((el) => {
      try {
        if (!el.paused) {
          el.pause()
          stopped++
        }
        el.muted = true
        el.currentTime = 0
      } catch {
        /* öğe zaten kaldırılmış olabilir */
      }
    })
  } catch {
    /* yoksay */
  }
  // Web Audio bağlamları (varsa) askıya alınır
  try {
    for (const ctx of registeredContexts) {
      void ctx.suspend?.().catch?.(() => undefined)
    }
  } catch {
    /* yoksay */
  }
  return stopped
}

/** Kayıtlı Web Audio bağlamları (ileride efekt motoru eklenirse kullanılır). */
const registeredContexts: Array<{ suspend?: () => Promise<void> }> = []

export function registerAudioContext(ctx: { suspend?: () => Promise<void> }): void {
  if (!registeredContexts.includes(ctx)) registeredContexts.push(ctx)
}
