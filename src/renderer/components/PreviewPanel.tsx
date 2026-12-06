import React, { Component, useEffect, useMemo } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Player } from '@remotion/player'
import { SAFE_ZONE, VIDEO } from '@shared/theme'
import { channelFor } from '@shared/i18n'
import type { TemplateId } from '@shared/types'
import {
  buildAnagramTimeline,
  buildArrowwordTimeline,
  buildClueTimeline,
  buildCrosswordTimeline,
  buildDuelTimeline,
  buildFlagTimeline,
  buildMatchTimeline,
  buildMathTimeline,
  buildMythTimeline,
  buildOddTimeline,
  buildOrderTimeline,
  buildPassaparolaTimeline,
  buildProverbTimeline,
  buildQuizTimeline,
  buildShellTimeline,
  buildSequenceTimeline,
  buildRankTimeline,
  buildWordleTimeline,
  buildSudokuTimeline,
  buildMapTimeline,
  buildFalseOneTimeline
} from '@shared/timeline'
import { prepareCrossword } from '@shared/puzzle'
import { CrosswordVideo } from '@video/CrosswordVideo'
import { QuizVideo } from '@video/QuizVideo'
import { DuelVideo } from '@video/DuelVideo'
import { OrderVideo } from '@video/OrderVideo'
import { ShellVideo } from '@video/ShellVideo'
import { ClueVideo } from '@video/ClueVideo'
import { ArrowwordVideo } from '@video/ArrowwordVideo'
import { PassaparolaVideo } from '@video/PassaparolaVideo'
// v1.5.0 — yedi yeni şablon
import { ProverbVideo } from '@video/ProverbVideo'
import { MythVideo } from '@video/MythVideo'
import { OddVideo } from '@video/OddVideo'
import { MathVideo } from '@video/MathVideo'
import { AnagramVideo } from '@video/AnagramVideo'
import { MatchVideo } from '@video/MatchVideo'
import { FlagVideo } from '@video/FlagVideo'
// v1.6.0 — altı yeni şablon
import { SequenceVideo } from '@video/SequenceVideo'
import { RankVideo } from '@video/RankVideo'
import { WordleVideo } from '@video/WordleVideo'
import { SudokuVideo } from '@video/SudokuVideo'
import { MapVideo } from '@video/MapVideo'
import { FalseOneVideo } from '@video/FalseOneVideo'
import { contentFor, useStudio } from '../store'
import { stopAllPreviewAudio } from '../audioGuard'

type AnyComp = React.ComponentType<Record<string, unknown>>

const COMPOSITIONS: Record<TemplateId, AnyComp> = {
  quiz: QuizVideo as unknown as AnyComp,
  crossword: CrosswordVideo as unknown as AnyComp,
  duel: DuelVideo as unknown as AnyComp,
  order: OrderVideo as unknown as AnyComp,
  shell: ShellVideo as unknown as AnyComp,
  clue: ClueVideo as unknown as AnyComp,
  arrowword: ArrowwordVideo as unknown as AnyComp,
  passaparola: PassaparolaVideo as unknown as AnyComp,
  // v1.5.0 — yedi yeni şablon
  proverb: ProverbVideo as unknown as AnyComp,
  myth: MythVideo as unknown as AnyComp,
  odd: OddVideo as unknown as AnyComp,
  math: MathVideo as unknown as AnyComp,
  anagram: AnagramVideo as unknown as AnyComp,
  match: MatchVideo as unknown as AnyComp,
  flag: FlagVideo as unknown as AnyComp,
  // v1.6.0 — altı yeni şablon
  sequence: SequenceVideo as unknown as AnyComp,
  rank: RankVideo as unknown as AnyComp,
  wordle: WordleVideo as unknown as AnyComp,
  sudoku: SudokuVideo as unknown as AnyComp,
  map: MapVideo as unknown as AnyComp,
  falseone: FalseOneVideo as unknown as AnyComp
}

/* ------------------------------------------------------------------ */
/* Hata kalkanı: bir şablonun hatası diğerlerini KİLİTLEMEZ            */
/* ------------------------------------------------------------------ */

interface BoundaryProps {
  /** Değiştiğinde hata durumu otomatik sıfırlanır (şablon/içerik geçişi) */
  signature: string
  children: ReactNode
}

interface BoundaryState {
  error: Error | null
}

/**
 * Önizleme hata kalkanı. Eski sürümde bir şablonda oluşan hata tüm uygulamayı
 * yeniden başlatmaya kadar kilitliyordu; burada hata yalnızca bu paneli
 * etkiler, `signature` değişince (şablon/içerik/ses değişimi) otomatik
 * sıfırlanır ve kullanıcı "Tekrar dene" ile elle de temizleyebilir.
 */
class PreviewErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }

  componentDidUpdate(prev: BoundaryProps): void {
    if (prev.signature !== this.props.signature && this.state.error) {
      this.setState({ error: null })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[PaperReel] önizleme hatası', error, info?.componentStack)
  }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="player-error">
        <div className="pe-title">⚠ Önizleme Hatası</div>
        <div className="pe-msg">{error.message || 'Bilinmeyen hata'}</div>
        {/* v1.4.1: ham yığın paneli doldurmasın — isteyen ayrıntıyı açar */}
        <details className="pe-details">
          <summary>Ayrıntılar (yığın izi)</summary>
          <pre className="pe-stack">{error.stack ?? ''}</pre>
        </details>
        <div className="pe-hint">
          Bu hata yalnızca önizleme panelini etkiler; diğer şablonlar çalışmaya devam eder. Aşağıdaki düğme paneli
          sıfırlar.
        </div>
        <button className="btn small" style={{ marginTop: 10 }} onClick={() => this.setState({ error: null })}>
          ↻ Tekrar dene
        </button>
      </div>
    )
  }
}

export const PreviewPanel: React.FC = () => {
  const state = useStudio()
  const {
    template,
    settings,
    safeZone,
    setSafeZone,
    audioEpoch,
    partCount,
    previewPart,
    setPreviewPart,
    layoutEdit,
    setLayoutEdit,
    setElementOffset,
    resetLayoutOffsets,
    patchSettings
  } = state

  // v1.1.0: Nesne Taşıma Modu — aktif şablonun özel konumları + ızgara adımı
  const layoutOffsets = settings.layoutOffsets?.[template] ?? {}
  const layoutSnapStep = settings.layoutSnap === false ? 0 : 10

  const content = contentFor(state)

  const timeline = useMemo(() => {
    const opts = { render: settings.render }
    if (template === 'quiz') return buildQuizTimeline(state.quiz, opts)
    if (template === 'crossword') {
      const prepared = prepareCrossword(state.crossword)
      return buildCrosswordTimeline({ ...state.crossword, clues: prepared.clues }, opts)
    }
    if (template === 'duel') return buildDuelTimeline(state.duel, opts)
    if (template === 'order') return buildOrderTimeline(state.order, opts)
    if (template === 'shell') return buildShellTimeline(state.shell, opts)
    if (template === 'arrowword') return buildArrowwordTimeline(state.arrowword, opts)
    // v1.0.7: Bilgi Çarkı bölünmüş modda seçili PART'ın kendi zaman çizelgesi
    if (template === 'passaparola') return buildPassaparolaTimeline(content as never, opts)
    // v1.5.0: yedi yeni şablon — bölünmüş modda seçili PART'ın çizelgesi
    if (template === 'proverb') return buildProverbTimeline(content as never, opts)
    if (template === 'myth') return buildMythTimeline(content as never, opts)
    if (template === 'odd') return buildOddTimeline(content as never, opts)
    if (template === 'math') return buildMathTimeline(content as never, opts)
    if (template === 'anagram') return buildAnagramTimeline(content as never, opts)
    if (template === 'match') return buildMatchTimeline(content as never, opts)
    if (template === 'flag') return buildFlagTimeline(content as never, opts)
    // v1.6.0: altı yeni şablon — bölünmüş modda seçili PART'ın çizelgesi
    if (template === 'sequence') return buildSequenceTimeline(content as never, opts)
    if (template === 'rank') return buildRankTimeline(content as never, opts)
    if (template === 'wordle') return buildWordleTimeline(content as never, opts)
    if (template === 'sudoku') return buildSudokuTimeline(content as never, opts)
    if (template === 'map') return buildMapTimeline(content as never, opts)
    if (template === 'falseone') return buildFalseOneTimeline(content as never, opts)
    return buildClueTimeline(state.clue, opts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    template,
    state.quiz,
    state.crossword,
    state.duel,
    state.order,
    state.shell,
    state.clue,
    state.arrowword,
    state.passaparola,
    settings.render,
    content,
    partCount,
    previewPart
  ])

  const inputProps = useMemo(
    () => ({
      content,
      lang: settings.language,
      channel: channelFor(settings.language, settings.channelTr, settings.channelEn),
      theme: settings.theme,
      render: settings.render,
      voice: settings.voice,
      // v1.1.0: taşıma modu durumu + konumlar Player'a akar; render servisi
      // aynı offsets haritasını kendi inputProps'unda ayrıca gönderir
      layout: { offsets: layoutOffsets, edit: layoutEdit, snap: layoutSnapStep, onOffset: setElementOffset }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content, settings, layoutEdit, layoutSnapStep]
  )

  /**
   * Player anahtarı: şablon + zaman çizelgesi imzası + ses haritası + audioEpoch.
   * Anahtar değişince Player TAMAMEN yeniden mount olur → eski şablonun kareleri
   * ve paylaşılan <audio> etiketleri sıfırlanır (ses taşması imkânsız).
   */
  const audioSignature = useMemo(() => {
    const keys = Object.keys((content as { audio?: Record<string, unknown> })?.audio ?? {}).sort()
    return `${keys.length}:${keys.join(',')}`
  }, [content])
  const playerKey = `${template}|${timeline.fps}|${timeline.totalFrames}|${audioSignature}|e${audioEpoch}`

  // Şablon geçişi: çalan TÜM önizleme sesleri anında durdurulur
  useEffect(() => {
    stopAllPreviewAudio()
  }, [template, audioEpoch])

  const seconds = (timeline.totalFrames / timeline.fps).toFixed(1)

  return (
    <div className="center">
      <div className="preview-bar">
        <div className="segmented">
          <button className={safeZone ? 'on' : ''} onClick={() => setSafeZone(true)}>
            Güvenli Alan Açık
          </button>
          <button className={!safeZone ? 'on' : ''} onClick={() => setSafeZone(false)}>
            Kapalı
          </button>
        </div>
        {/* v1.1.0: Nesne Taşıma Modu — aç/kapa + ızgara + sıfırla */}
        <div className="segmented">
          <button
            className={layoutEdit ? 'on' : ''}
            title="Nesneleri sahne üzerinde sürükleyerek yeniden konumlayın"
            onClick={() => setLayoutEdit(!layoutEdit)}
          >
            ✥ Nesne Taşıma
          </button>
        </div>
        {layoutEdit ? (
          <div className="segmented">
            <button className={layoutSnapStep ? 'on' : ''} onClick={() => patchSettings({ layoutSnap: layoutSnapStep === 0 })}>
              Izgara 10px
            </button>
            <button onClick={resetLayoutOffsets}>Konumları Sıfırla</button>
          </div>
        ) : null}
        {/* v1.4.0: parçalı çıktı — hangi BÖLÜM önizleniyor (tüm şablonlar, 1..10) */}
        {partCount > 1 ? (
          <div className="segmented parts-segmented" role="group" aria-label={settings.language === 'en' ? 'Preview part' : 'Önizlenen bölüm'}>
            {Array.from({ length: partCount }, (_, i) => i + 1).map((p) => (
              <button key={p} className={previewPart === p ? 'on' : ''} onClick={() => setPreviewPart(p)}>
                {settings.language === 'en' ? `PART ${p}` : `BÖLÜM ${p}`}
              </button>
            ))}
          </div>
        ) : null}
        <span className="hint" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
          {VIDEO.width}×{VIDEO.height} · {timeline.fps} fps · {seconds} sn
          {partCount > 1 ? ` · ${settings.language === 'en' ? `PART ${previewPart}/${partCount}` : `BÖLÜM ${previewPart}/${partCount}`}` : ''}
        </span>
      </div>

      <div className="preview-shell">
        <div className="preview-frame">
          <PreviewErrorBoundary key={`boundary-${playerKey}`} signature={playerKey}>
            <Player
              key={playerKey}
              component={COMPOSITIONS[template]}
              inputProps={inputProps}
              durationInFrames={timeline.totalFrames}
              fps={timeline.fps}
              compositionWidth={VIDEO.width}
              compositionHeight={VIDEO.height}
              style={{ width: '100%', height: '100%' }}
              controls
              loop
              doubleClickToFullscreen
              spaceKeyToPlayOrPause
              numberOfSharedAudioTags={24}
              errorFallback={({ error }) => (
                <div className="player-error">
                  <div className="pe-title">⚠ Önizleme Hatası</div>
                  <div className="pe-msg">{error?.message ?? 'Bilinmeyen hata'}</div>
                  <pre className="pe-stack">{error?.stack ?? ''}</pre>
                  <div className="pe-hint">
                    Bu panel artık sarı üçgen yerine gerçek hatayı gösterir. Şablon değiştirdiğinizde panel otomatik
                    sıfırlanır.
                  </div>
                </div>
              )}
            />
          </PreviewErrorBoundary>
          {safeZone ? (
            <div
              className="safezone"
              style={{
                top: `${(SAFE_ZONE.top / VIDEO.height) * 100}%`,
                bottom: `${(SAFE_ZONE.bottom / VIDEO.height) * 100}%`,
                left: `${(SAFE_ZONE.left / VIDEO.width) * 100}%`,
                right: `${(SAFE_ZONE.right / VIDEO.width) * 100}%`
              }}
            >
              <span className="tag">GÜVENLİ ALAN</span>
            </div>
          ) : null}
        </div>
      </div>
      <p className="hint" style={{ margin: 0 }}>
        {layoutEdit
          ? 'Nesne Taşıma Modu AÇIK: başlık, rozet, ızgara ve kutuları sürükleyin; konumlar şablon başına saklanır ve MP4 + kapak PNG’sine birebir işlenir. Mod kapalıyken sürükleme devre dışıdır.'
          : 'Kesikli kırmızı çerçeve Reels arayüzünün kapattığı bölgedir; önemli metin ve rozetleri içinde tutun. Önizleme ile dışa aktarılan MP4 aynı zaman çizelgesini ve aynı ses miksini kullanır.'}
      </p>
    </div>
  )
}
