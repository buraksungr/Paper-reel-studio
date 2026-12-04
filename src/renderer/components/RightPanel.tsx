import React, { useEffect, useMemo, useRef, useState } from 'react'
import { prepareCrossword } from '@shared/puzzle'
import { buildArrowword } from '@shared/arrowword'
import { MAX_WHEEL_SIZE, MIN_WHEEL_SIZE, alphabetFor } from '@shared/passaparola'
import { entryMatchesItem, normalizeKey } from '@shared/contentHistory'
import type {
  ArrowDirection,
  ArrowEntry,
  ClueEffect,
  CrosswordClue,
  PassaparolaRound,
  QuizQuestion,
  ShellSpeed
} from '@shared/types'
import { audioMapFor, useStudio, voiceItemsFor } from '../store'
import { SPREADSHEET_ACCEPT, readSpreadsheetRows } from '../importSpreadsheet'
import { scriptLineLabel } from '../scriptLabels'
import type { Difficulty, TempoMode } from '@shared/types'
import { SFX_CATALOG, SFX_DEFAULTS, type SfxCategory } from '@shared/sfx'

const DIFFICULTIES: Array<{ id: Difficulty; label: string; title: string }> = [
  { id: 'easy', label: 'Kolay', title: 'Herkesin bildiği temel, eğlenceli genel kültür' },
  { id: 'medium', label: 'Orta', title: 'Kısa süre düşündüren dengeli sorular' },
  { id: 'hard', label: 'Zor', title: 'Detay bilgi, güçlü çeldiriciler' },
  { id: 'ultra', label: 'Ultra Zor', title: 'Uzman/niş seviye, en şaşırtıcı sorular' }
]

const uid = () => Math.random().toString(36).slice(2, 9)

/** v1.0.6: Tempo seçenekleri (Dengeli varsayılan; Hızlı ~-%20, Yavaş ~+%25) */
const TEMPOS: Array<{ id: TempoMode; tr: string; en: string }> = [
  { id: 'fast', tr: 'Hızlı', en: 'Fast' },
  { id: 'balanced', tr: 'Dengeli', en: 'Balanced' },
  { id: 'slow', tr: 'Yavaş', en: 'Slow' }
]

const SFX_CAT_EN: Record<SfxCategory, string> = {
  intro: 'Intro (Topic Card)',
  transition: 'Transition',
  countdown: 'Countdown',
  cta: 'CTA (Follow/Like)',
  reveal: 'Reveal (Answer)',
  outro: 'Outro (Closing)'
}

/** v1.0.6: ▶ Dinle — tek seferde tek önizleme çalar */
let sfxPreviewAudio: HTMLAudioElement | null = null
let sfxPreviewUrl = ''
async function playSfxPreview(file: string, volume: number): Promise<void> {
  try {
    const bytes = await window.studio.audio.previewSfx(file)
    if (!bytes || bytes.length === 0) return
    if (sfxPreviewAudio) sfxPreviewAudio.pause()
    if (sfxPreviewUrl) URL.revokeObjectURL(sfxPreviewUrl)
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'audio/wav' })
    sfxPreviewUrl = URL.createObjectURL(blob)
    sfxPreviewAudio = new Audio(sfxPreviewUrl)
    sfxPreviewAudio.volume = Math.max(0.05, Math.min(1, volume))
    sfxPreviewAudio.onended = () => {
      if (sfxPreviewUrl) URL.revokeObjectURL(sfxPreviewUrl)
      sfxPreviewUrl = ''
      sfxPreviewAudio = null
    }
    await sfxPreviewAudio.play()
  } catch {
    /* önizleme sessizce başarısız olabilir (web mock vb.) */
  }
}

/**
 * v1.2.0: öğe satırı bayrakları — 📍 Sabitle (yeniden üretimde yerinde
 * korunur) + Kullanıldı (geçmişle eşleşirse ✓; elle işaretlenip kaldırılabilir).
 */
const ItemFlags: React.FC<{ id: string; text: string; answer?: string }> = ({ id, text, answer }) => {
  const template = useStudio((s) => s.template)
  const pins = useStudio((s) => s.pins[s.template]) ?? []
  const togglePin = useStudio((s) => s.togglePin)
  const usedHistory = useStudio((s) => s.usedHistory)
  const toggleUsed = useStudio((s) => s.toggleUsed)
  const pinned = pins.includes(id)
  // v1.2.1: soru VEYA cevap tarafı geçmişle eşleşirse rozet yanar
  const qKey = normalizeKey(text)
  const aKey = normalizeKey(answer ?? '')
  const used = qKey ? usedHistory.some((e) => entryMatchesItem(e, qKey, aKey)) : false
  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginLeft: 8 }}>
      <button
        className={`btn tiny ${pinned ? 'primary' : 'ghost'}`}
        title={pinned ? 'Sabitlemeyi bırak' : 'Beğen / Tut — yeniden üretimde bu öğe metni, cevabı ve sırasıyla yerinde korunur'}
        onClick={() => togglePin(id)}
      >
        {pinned ? '📌 Sabit' : '📍 Sabitle'}
      </button>
      <button
        className={`btn tiny ${used ? 'primary' : 'ghost'}`}
        title={used ? 'Geçmişten çıkar (tekrar önerilebilir)' : 'Kullanıldı olarak işaretle'}
        onClick={() => toggleUsed(text, answer)}
      >
        {used ? '✓ Kullanıldı' : 'Kullanıldı'}
      </button>
    </span>
  )
}

/** v1.2.0: pin özeti + kullanım geçmişi sayaçları ve hızlı temizlik. */
const ContentTools: React.FC = () => {
  const template = useStudio((s) => s.template)
  const pins = useStudio((s) => s.pins[s.template]) ?? []
  const clearPins = useStudio((s) => s.clearPins)
  const usedHistory = useStudio((s) => s.usedHistory)
  const clearHistory = useStudio((s) => s.clearHistory)
  return (
    <div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
      <span className="key-count" title="Sabitlenen öğeler yeniden üretimde yerinde korunur">📌 {pins.length} sabitli</span>
      <button className="btn tiny ghost" disabled={pins.length === 0} onClick={clearPins}>
        Tümünü bırak
      </button>
      <div style={{ flex: 1 }} />
      <span className="key-count" title="MP4 export tamamlanınca otomatik işlenir; elle de işaretlenebilir">
        Kullanıldı: {usedHistory.length}
      </span>
      <button className="btn tiny ghost" disabled={usedHistory.length === 0} onClick={clearHistory}>
        Geçmişi temizle
      </button>
    </div>
  )
}

export const RightPanel: React.FC = () => {
  const { template, settings, generating, generateError, genNotice, generate, generateShellLocal, synthesize, render, startExport, cancelExport, outputDir, setOutputDir, patchSettings, difficulty, setDifficulty, lastGen, regenerate, partCount, setPartCount, exportCover, cover, cancelSynth } =
    useStudio()
  const applyImportMatrix = useStudio((s) => s.applyImportMatrix)
  const fileRef = useRef<HTMLInputElement>(null)
  /** TTS durumu ŞABLON BAŞINA izole: mesajlar şablonlar arasında taşınmaz. */
  const synth = useStudio((s) => s.synthByTemplate[s.template]) ?? { status: 'idle' as const, message: '' }
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(4)
  const en = settings.language === 'en'

  // Şablon başına öğe sayısı sınırları (başka şablondan kalan değer kırpılır)
  useEffect(() => {
    if (template === 'shell') setCount((c) => Math.min(3, Math.max(1, c)))
    else if (template === 'arrowword') setCount((c) => Math.min(10, Math.max(3, c)))
    else if (template === 'passaparola') setCount((c) => Math.min(MAX_WHEEL_SIZE, Math.max(MIN_WHEEL_SIZE, c)))
    else setCount((c) => Math.min(12, Math.max(1, c)))
  }, [template])

  const countLabel =
    template === 'crossword' || template === 'arrowword'
      ? 'Kelime sayısı'
      : template === 'passaparola'
        ? 'Tur (harf) sayısı'
        : template === 'clue'
          ? 'Kupür sayısı'
          : 'Öğe sayısı'
  const countMax = template === 'shell' ? 3 : template === 'arrowword' ? 10 : template === 'passaparola' ? MAX_WHEEL_SIZE : 12
  const countMin = template === 'passaparola' ? MIN_WHEEL_SIZE : 1

  const difficultySegmented = (
    <div className="segmented" style={{ width: '100%' }}>
      {DIFFICULTIES.map((d) => (
        <button
          key={d.id}
          title={d.title}
          className={difficulty === d.id ? 'on' : ''}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => setDifficulty(d.id)}
        >
          {d.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="col">
      <div className="card">
        {template === 'shell' ? (
          <>
            <h2>Koreografi Üret (Yerel)</h2>
            <p className="hint">
              Bardakta Top yerel, deterministik bir karıştırma oyunudur — Gemini/API çağrısı gerektirmez, tamamen ücretsizdir.
            </p>
            <label className="label">Tur Sayısı</label>
            <input
              type="number"
              min={1}
              max={3}
              value={count}
              onChange={(e) => setCount(Math.min(3, Math.max(1, Number(e.target.value) || 1)))}
            />
            <label className="label">Zorluk Seviyesi</label>
            {difficultySegmented}
            <p className="hint">Zorluk; tur hızını ve yer değiştirme sayısını yerel olarak ayarlar.</p>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary block" onClick={() => generateShellLocal(count, difficulty)}>
                ⚡ Yeni Koreografi Üret
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Gemini ile İçerik Üret</h2>
            <label className="label">Konu / Kategori</label>
            <input type="text" value={topic} placeholder="örn. Türk Kahvesi Kültürü" onChange={(e) => setTopic(e.target.value)} />
            <label className="label">{countLabel}</label>
            <input
              type="number"
              min={countMin}
              max={countMax}
              value={count}
              onChange={(e) => {
                const next = Math.min(countMax, Math.max(countMin, Number(e.target.value) || countMin))
                setCount(next)
                // v1.3.1: ikinci sayaçla çakışmayı önle (elle değişmediyse 1)
                useStudio.getState().syncWheelMeta(next)
              }}
            />
            <label className="label">Zorluk Seviyesi</label>
            {difficultySegmented}
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary block" disabled={generating || !topic.trim()} onClick={() => generate(topic.trim(), count)}>
                {generating ? (en ? 'Generating…' : 'Üretiliyor…') : en ? 'Generate English Content' : 'Türkçe İçerik Üret'}
              </button>
            </div>
            {/* v1.3.0: TEMPLATE YÜKLE — yerel seçici (drag-drop yok) */}
            <button className="btn block" style={{ marginTop: 6 }} onClick={() => fileRef.current?.click()} title="xlsx / xls / csv satırlarından şablon içeriği kur">
              {en ? '⤒ Load Template (xlsx / xls / csv)' : '⤒ Template Yükle (xlsx / xls / csv)'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={SPREADSHEET_ACCEPT}
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                // v1.3.0: dosya okuma RENDERER'da (xlsx bunda kalır), store'a
                // yalnızca satır matrisi gider (doğrulama bundaları temiz kalır)
                void (async () => {
                  try {
                    const rows = await readSpreadsheetRows(f)
                    const fallback = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'İçe Aktarılan'
                    await applyImportMatrix(rows, fallback)
                  } catch (err) {
                    useStudio.setState({ toast: `Dosya okunamadı: ${err instanceof Error ? err.message : String(err)}` })
                  }
                })()
              }}
            />
            {lastGen ? (
              <button className="btn block" style={{ marginTop: 6 }} disabled={generating} onClick={regenerate}>
                {en ? '↻ Regenerate (different questions)' : '↻ Yeniden Üret (farklı sorular)'}
              </button>
            ) : null}
            {!settings.apiKey ? <p className="hint">Gemini üretimi için soldaki Ayarlar bölümüne API anahtarı ekleyin.</p> : null}
            {genNotice ? <div className="ok-line">{genNotice}</div> : null}
            {generateError ? <div className="err">{generateError}</div> : null}
          </>
        )}
        <label className="label">{en ? 'Audio Mode' : 'Ses Modu'}</label>
        {/* v1.0.5: iki konumlu ses modu — sağ panel ses bölümü */}
        <div className="segmented" style={{ width: '100%' }} role="group" aria-label={en ? 'Audio mode' : 'Ses modu'}>
          <button
            className={!settings.voice.sfxOnly ? 'on' : ''}
            style={{ flex: 1, justifyContent: 'center' }}
            title={en ? 'Host voiceover + sound effects (default)' : 'Sunucu seslendirmesi + ses efektleri (varsayılan)'}
            onClick={() => patchSettings({ voice: { sfxOnly: false, enabled: true } })}
          >
            {en ? 'Voiceover + SFX' : 'Seslendirme + SFX'}
          </button>
          <button
            className={settings.voice.sfxOnly ? 'on' : ''}
            style={{ flex: 1, justifyContent: 'center' }}
            title={en ? 'No TTS at all: 0 API requests; screen timings computed from text' : 'Hiç TTS yok: 0 API isteği; ekran süreleri metinden otomatik'}
            onClick={() => patchSettings({ voice: { sfxOnly: true, enabled: false, sfxEnabled: true } })}
          >
            {en ? 'SFX Only (no voice)' : 'Sadece SFX (Seslendirmesiz)'}
          </button>
        </div>
        <p className="hint">
          {settings.voice.sfxOnly
            ? en
              ? 'SFX-only: ZERO TTS requests. Screen durations are computed from text length; all effects (whoosh, ticks, gong, finish) still play in preview and exported MP4.'
              : 'Sadece SFX: HİÇ TTS isteği yapılmaz (0 kota). Ekran süreleri metin uzunluğundan otomatik hesaplanır; whoosh, tik-tak, gong ve kapanış efektleri önizlemede ve MP4’te çalar.'
            : en
              ? 'Voiceover clips are synthesized with free Gemini TTS keys; effects play alongside.'
              : 'Seslendirme klipleri ücretsiz Gemini TTS ile üretilir; efektler eşlik eder.'}
        </p>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn small block" disabled={synth.status === 'working' || settings.voice.sfxOnly} onClick={synthesize}>
            {synth.status === 'working'
              ? en
                ? 'Synthesizing voice…'
                : 'Seslendiriliyor…'
              : en
                ? 'Generate / refresh voiceover (no subtitles)'
                : 'Seslendirmeyi Üret / Yenile (altyazısız)'}
          </button>
        </div>
        {/* v1.0.7: ses üretimi sürerken DURDUR — kısmi klipler korunur,
            uçuş halindeki istek AbortController ile iptal edilir */}
        {synth.status === 'working' ? (
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn danger block" onClick={() => void cancelSynth()}>
              ⏹ {en ? 'Stop voice generation' : 'Seslendirmeyi Durdur'}
            </button>
          </div>
        ) : null}
        {synth.message ? <div className={synth.status === 'error' ? 'err' : 'ok-line'}>{synth.message}</div> : null}

        {/* v1.0.6: TEMPO seçici — ekran beklemeleri önizleme VE MP4'te birebir aynı */}
        <label className="label" style={{ marginTop: 12 }}>
          {en ? 'Tempo' : 'Tempo'}
        </label>
        <div className="segmented" style={{ width: '100%' }} role="group" aria-label={en ? 'Tempo' : 'Tempo'}>
          {TEMPOS.map((t) => (
            <button
              key={t.id}
              className={(settings.render.tempo ?? 'balanced') === t.id ? 'on' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              title={
                t.id === 'fast'
                  ? en ? '~20% shorter waits (SFX-only screens)' : 'Beklemeler ~%20 kısa (Sadece SFX ekranları)'
                  : t.id === 'slow'
                    ? en ? '~25% longer waits' : 'Beklemeler ~%25 uzun'
                    : en ? 'Default: 5-question duel ≈ 38-48 s' : 'Varsayılan: 5 soruluk düello ≈ 38-48 sn'
              }
              onClick={() => patchSettings({ render: { tempo: t.id } })}
            >
              {en ? t.en : t.tr}
            </button>
          ))}
        </div>
        <p className="hint">
          {en
            ? 'Controls auto screen waits when there is no voice clip: prompt 1.1-2.2 s, reveal 1.7-2.2 s, intro 1.6-1.9 s, CTA 2.3-2.6 s (Balanced).'
            : 'Ses klibi olmayan ekranların otomatik beklemelerini yönetir: soru 1,1-2,2 sn, cevap 1,7-2,2 sn, giriş 1,6-1,9 sn, CTA 2,3-2,6 sn (Dengeli).'}
        </p>

        {/* v1.1.0: Ünlüyü Tanı — kademeli netleşme süresi (önizleme = MP4) */}
        {template === 'clue' ? (
          <>
            <label className="label" style={{ marginTop: 12 }}>{en ? 'Unblur duration (s)' : 'Netleşme süresi (sn)'}</label>
            <div className="segmented" style={{ width: '100%' }} role="group" aria-label={en ? 'Unblur duration' : 'Netleşme süresi'}>
              {[3, 5, 7, 10].map((v) => (
                <button
                  key={v}
                  className={(settings.render.unblurSeconds ?? 5) === v ? 'on' : ''}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => patchSettings({ render: { unblurSeconds: v } })}
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="hint">
              {en
                ? 'The blurred photo clears gradually over this many seconds; preview and MP4 share the same frame math.'
                : 'Bulanık fotoğraf bu süre boyunca kademeli olarak netleşir; önizleme ile MP4 aynı kare matematiğini kullanır.'}
            </p>
          </>
        ) : null}

        {/* v1.0.6: SFX SES PAKETİ — kategori başına 4 doğal seçenek + ▶ Dinle */}
        <details style={{ marginTop: 10 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{en ? 'SFX Sound Pack' : 'SFX Ses Paketi'}</summary>
          <p className="hint">
            {en
              ? 'Pick one sound per category. The EXACT selected files play in live preview AND in the exported MP4. Default keeps the classic v1.0.5 set.'
              : 'Kategori başına bir ses seçin. Seçilen dosyalar canlı önizlemede VE dışa aktarılan MP4\'te birebir aynı çalar. "Varsayılan" klasik ses setini korur.'}
          </p>
          {SFX_CATALOG.map((cat) => {
            const selected = settings.voice.sfxChoices?.[cat.key] ?? ''
            const previewFile = selected || SFX_DEFAULTS[cat.key][0]
            return (
              <div key={cat.key} style={{ marginTop: 8 }}>
                <label className="label">{en ? SFX_CAT_EN[cat.key] : cat.label}</label>
                <div className="row" style={{ gap: 6 }}>
                  <select
                    style={{ flex: 1 }}
                    value={selected}
                    onChange={(e) => {
                      const v = e.target.value
                      const next: Partial<Record<SfxCategory, string>> = { ...(settings.voice.sfxChoices ?? {}) }
                      if (v) next[cat.key] = v
                      else delete next[cat.key]
                      patchSettings({ voice: { sfxChoices: next } })
                    }}
                  >
                    <option value="">{en ? 'Default' : 'Varsayılan'}</option>
                    {cat.options.map((o) => (
                      <option key={o.file} value={o.file}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn small"
                    title={en ? 'Preview this sound' : 'Bu sesi dinle'}
                    onClick={() => void playSfxPreview(previewFile, settings.voice.sfxVolume ?? 0.8)}
                  >
                    ▶ {en ? 'Play' : 'Dinle'}
                  </button>
                </div>
              </div>
            )
          })}
        </details>
      </div>

      <ScriptPanel />

      <div className="card">
        <h2>İçerik Editörü</h2>
        <ContentTools />
        {template === 'quiz' ? <QuizEditor /> : null}
        {template === 'crossword' ? <CrosswordEditor /> : null}
        {template === 'duel' ? <DuelEditor /> : null}
        {template === 'order' ? <OrderEditor /> : null}
        {template === 'shell' ? <ShellEditor /> : null}
        {template === 'clue' ? <ClueEditor /> : null}
        {template === 'arrowword' ? <ArrowwordEditor /> : null}
        {template === 'passaparola' ? <PassaparolaEditor /> : null}
      </div>

      <div className="card">
        <h2>MP4 Dışa Aktar</h2>
        <div className="row">
          <button
            className="btn small"
            onClick={async () => {
              const dir = await window.studio.render.pickOutputDir()
              if (dir) {
                setOutputDir(dir)
                patchSettings({ lastExportDir: dir })
              }
            }}
          >
            Klasör Seç…
          </button>
          <span className="hint" style={{ margin: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {outputDir ?? 'Dışa aktarımda sorulur'}
          </span>
        </div>
        {/* v1.4.0: GENEL parça sayısı (1–10) — tüm şablonlar; "Tümünü dışa aktar" */}
        <div style={{ height: 10 }} />
        <label className="label" htmlFor="part-count-input">{en ? 'Part Count (1–10)' : 'Parça Sayısı (1–10)'}</label>
        <div className="row" style={{ alignItems: 'center', gap: 8 }}>
          <input
            id="part-count-input"
            className="part-count-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={10}
            value={partCount}
            onChange={(e) => setPartCount(Number(e.target.value) || 1)}
            style={{ width: 84 }}
          />
          <div className="segmented" style={{ flex: 1 }} role="group" aria-label={en ? 'Part count' : 'Parça sayısı'}>
            {[1, 2, 3, 4, 5].map((p) => (
              <button key={p} className={partCount === p ? 'on' : ''} onClick={() => setPartCount(p)}>
                {p}
              </button>
            ))}
            <button className={partCount > 5 ? 'on' : ''} onClick={() => setPartCount(10)} title={en ? 'Up to 10 — type a number for 6–9' : '10\'a kadar — 6–9 için sayı yazın'}>
              10
            </button>
          </div>
        </div>
        <p className="hint">
          {en
            ? 'Items are split as evenly as possible (10 items / 3 parts → 4+3+3; 28 letters / 4 parts → 7 each). Each part is a standalone MP4 with a "PART i/N" badge; names end with _Part1ofN. Intermediate parts close with a bridge ("Continues in part i/N"); the closing voiceover plays only in the LAST part, the opening call only in the FIRST part. The render button exports ALL parts in order with progress for each.'
            : 'Öğeler parçalara mümkün olduğunca eşit dağıtılır (10 soru / 3 parça → 4+3+3; 28 harf / 4 parça → 7\'şer). Her parça "BÖLÜM i/N" rozetli bağımsız bir MP4\'dir; dosya adları _Part1ofN şeklinde sıralıdır. Ara parçalar köprüyle kapanır ("DEVAMI BÖLÜM i/N\'DE"); kapanış seslendirmesi yalnızca SON parçada, başlangıç çağrısı yalnızca İLK parçada çalar. Render düğmesi TÜM parçaları sırayla, her biri için ilerleme göstergesiyle dışa aktarır. Parça sayısı 1 ise video bölünmez.'}
        </p>
        <div style={{ height: 10 }} />
        {!render.active ? (
          <button className="btn primary block" onClick={startExport}>
            ⤓ 1080×1920 H.264 MP4 Render{partCount > 1 ? (en ? ` (All ${partCount} Parts)` : ` (Tümünü Dışa Aktar: ${partCount} Bölüm)`) : ''}
          </button>
        ) : (
          <div className="row">
            <button className="btn" style={{ flex: 1 }} disabled>
              {en ? 'Rendering…' : 'Render sürüyor…'}
            </button>
            {/* v1.0.7: DURDUR — Remotion + ffmpeg sürecini anında sonlandırır */}
            <button className="btn danger" onClick={cancelExport} title={en ? 'Stop render immediately; partial files are removed' : 'Render\'ı anında durdurur; yarım dosyalar temizlenir'}>
              ⏹ {en ? 'Stop / Cancel' : 'Durdur / İptal'}
            </button>
          </div>
        )}
        {/* v1.0.7: kapak fotoğrafı — temiz açılış karesi, gerçek Remotion PNG */}
        <div style={{ height: 8 }} />
        <button className="btn block" disabled={render.active || cover.busy} onClick={() => void exportCover()}>
          {cover.busy
            ? en ? 'Rendering cover frame…' : 'Kapak karesi işleniyor…'
            : en ? '🖼 Download Cover Photo (PNG)' : '🖼 Kapak Fotoğrafı İndir (PNG)'}
        </button>
        {cover.error ? <div className="err">{cover.error}</div> : null}
        {cover.outputPath ? (
          <button className="btn block" style={{ marginTop: 6 }} onClick={() => window.studio.render.openFolder(cover.outputPath!)}>
            📁 {en ? 'Open Folder' : 'Klasörü Aç'}
          </button>
        ) : null}
        <div className="progress">
          <div className="fill" style={{ width: `${Math.min(100, Math.max(0, render.percent))}%` }} />
        </div>
        <div className="progress-meta">
          <span>%{Math.round(render.percent)}</span>
          <span>{render.message || 'Hazır bekliyor'}</span>
        </div>
        {render.error ? <div className="err">{render.error}</div> : null}
        {render.outputPath ? (
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => window.studio.render.openFolder(render.outputPath!)}>
            📁 Klasörü Aç
          </button>
        ) : null}
        <p className="hint">Render Electron main process'te gerçek FFmpeg ile yapılır; seslendirme + tik-tak + gong + çan efektleri mikslidir.</p>
      </div>
    </div>
  )
}

/* ------------------- Seslendirme Metni (Sunucu Scripti) ------------------- */

/**
 * Sunucu Scripti paneli: TTS'in TAM OLARAK ne okuyacağını önceden gösterir.
 * Her satır serbestçe düzenlenebilir; "Seslendirmeyi Üret / Yenile" doğrudan
 * burada görünen (düzenlenmiş) metinleri seslendirir. Videoya altyazı basılmaz.
 *
 * v1.0.3 — BOŞ/BAŞARISIZ KLİP ASLA SESSİZCE YUTULMAZ:
 *  - her satırda klip durumu rozeti: `✓ Hazır` / `⚠ Üretilemedi` / `○ Ses yok`
 *  - her satırda "↻ Bu klibi yenile": YALNIZCA o klibi yeniden üretir
 *    (tüm video yeniden render edilmez, diğer klipler korunur)
 *  - altta özet: "X/Y klip üretildi, şu klipler eksik: 2. Soru, 3. Soru —
 *    'Eksikleri Tamamla'ya basın" + tek tıkla eksik tamamlama düğmesi
 */
const ScriptPanel: React.FC = () => {
  const st = useStudio()
  const en = st.settings.language === 'en'
  const items = voiceItemsFor(st)
  const scripts = st.scriptByTemplate[st.template] ?? {}
  const editedCount = Object.values(scripts).filter((v) => (v ?? '').trim()).length
  const audio = audioMapFor(st)
  const synth = st.synthByTemplate[st.template] ?? { status: 'idle' as const, message: '' }
  /** Daha önce bir üretim denendi mi? (boş klip "üretilemedi" sayılsın mı) */
  const attempted = synth.status !== 'idle'
  const busy = synth.status === 'working' || Boolean(st.synthBusyKey)
  const ready = (key: string) => Boolean((audio[key]?.file ?? '').trim())
  const missing = items.filter((it) => !ready(it.key))
  const missingLabels = missing.map((it) => scriptLineLabel(it.key, it.kind, en)).join(', ')
  const showMissing = missing.length > 0 && (attempted || missing.length < items.length)

  return (
    <div className="card">
      <h2>{en ? 'Voiceover Script (Host Lines)' : 'Seslendirme Metni (Sunucu Scripti)'}</h2>
      {st.settings.voice.sfxOnly ? (
        <div className="ok-line">
          {en
            ? 'SFX-only mode is ON: there is no voiceover script and no missing-audio warning. Preview and MP4 export work directly with effects.'
            : 'Sadece SFX modu AÇIK: seslendirme metni ve "eksik klip" uyarısı yok. Önizleme ve MP4 dışa aktarma efektlerle doğrudan çalışır.'}
        </div>
      ) : null}
      <p className="hint">
        {en
          ? 'This is EXACTLY what the TTS host will read, in order — including the closing (outro) line. Edit any line; ↻ regenerates ONLY that clip. No subtitles are burned into the video.'
          : 'TTS sunucusunun OKUYACAĞI metinler, sırayla — kapanış (outro) anonsu dahil. İstediğiniz satırı düzenleyin; ↻ YALNIZCA o klibi yeniden üretir. Videoya altyazı basılmaz.'}
      </p>
      {items.length === 0 ? (
        <p className="hint">{en ? 'No lines yet — add content first.' : 'Henüz satır yok — önce içerik ekleyin.'}</p>
      ) : null}
      <div className="script-list">
        {items.map((it, i) => {
          const edited = (scripts[it.key] ?? '').trim()
          const isReady = ready(it.key)
          const isBusy = busy && st.synthBusyKey === it.key
          const state = isReady ? 'ok' : attempted ? 'bad' : 'idle'
          // v1.0.4: başarısız klibin GERÇEK nedeni (örn.
          // "Anahtar #1 · gemini-3.8-flash-tts → HTTP 429 (Kota/RPM limiti)")
          const clipError = synth.clipErrors?.[it.key] ?? ''
          return (
            <div className={`script-line${isReady ? '' : ' missing'}`} key={it.key}>
              <div className="script-head">
                <span className="script-idx">{i + 1}.</span>
                <span className="script-label">{scriptLineLabel(it.key, it.kind, en)}</span>
                <span
                  className={`clip-status ${state}`}
                  // v1.0.4: gerçek hata kodu + model + anahtar numarası tooltip'te
                  title={!isReady && clipError ? clipError : undefined}
                >
                  {isReady
                    ? en
                      ? '✓ Ready'
                      : '✓ Hazır'
                    : attempted
                      ? en
                        ? '⚠ Not generated'
                        : '⚠ Üretilemedi'
                      : en
                        ? '○ No audio yet'
                        : '○ Ses yok'}
                </span>
                <div style={{ flex: 1 }} />
                {edited ? (
                  <button className="btn small" title={en ? 'Revert to auto text' : 'Otomatik metne dön'} onClick={() => st.setScriptLine(it.key, '')}>
                    ↺
                  </button>
                ) : null}
                <button
                  className="btn small clip-refresh"
                  disabled={busy}
                  title={
                    en
                      ? 'Regenerate ONLY this clip (no full re-render)'
                      : 'YALNIZCA bu klibi yeniden üret (tüm video yeniden render edilmez)'
                  }
                  onClick={() => st.synthesizeClip(it.key)}
                >
                  {isBusy ? '…' : isReady ? '↻' : en ? '↻ Refresh clip' : '↻ Bu klibi yenile'}
                </button>
              </div>
              <textarea
                rows={2}
                value={edited || it.text}
                className={edited ? 'edited' : ''}
                onChange={(e) => st.setScriptLine(it.key, e.target.value)}
              />
              {/* v1.0.4: rozetin altında kısa gerçek hata satırı (sessiz yutma yok) */}
              {!isReady && clipError ? <div className="clip-error" title={clipError}>{clipError}</div> : null}
            </div>
          )
        })}
      </div>
      {showMissing ? (
        <div className="clip-missing">
          <span className="clip-missing-text">
            {en
              ? `${items.length - missing.length}/${items.length} clips generated — missing: ${missingLabels}. Press “Complete Missing” to synthesize only those.`
              : `${items.length - missing.length}/${items.length} klip üretildi, şu klipler eksik: ${missingLabels} — “Eksikleri Tamamla”ya basın.`}
          </span>
          <button className="btn primary small" disabled={busy} onClick={st.synthesizeMissing}>
            {en ? `Complete Missing (${missing.length})` : `Eksikleri Tamamla (${missing.length})`}
          </button>
        </div>
      ) : null}
      {editedCount ? (
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn small" onClick={st.resetScript}>
            {en ? 'Reset all edits' : 'Tüm düzenlemeleri sıfırla'} ({editedCount})
          </button>
          <span className="hint" style={{ margin: 0, flex: 1 }}>
            {en ? 'Edited lines are highlighted.' : 'Düzenlenen satırlar işaretli.'}
          </span>
        </div>
      ) : null}
    </div>
  )
}

/* ------------------- Giriş Kartı Alanları (v1.0.5) ------------------- */

/**
 * v1.0.5: "Konu & Zorluk" giriş kartı alanları — 8 şablonun HEPSİNİN
 * editöründe görünür. Üretimde otomatik dolar; boş bırakılırsa video
 * güvenle başlığa / Orta seviyeye düşer.
 */
const IntroFields: React.FC = () => {
  const {
    template,
    settings,
    quiz,
    setQuiz,
    crossword,
    setCrossword,
    duel,
    setDuel,
    order,
    setOrder,
    shell,
    setShell,
    clue,
    setClue,
    arrowword,
    setArrowword,
    passaparola,
    setPassaparola
  } = useStudio()
  const en = settings.language === 'en'
  const cur = ({ quiz, crossword, duel, order, shell, clue, arrowword, passaparola } as Record<string, { title?: string; introTopic?: string; introDifficulty?: Difficulty }>)[template]
  const patch = (p: { introTopic?: string; introDifficulty?: Difficulty }) => {
    switch (template) {
      case 'quiz':
        setQuiz({ ...quiz, ...p })
        break
      case 'crossword':
        setCrossword({ ...crossword, ...p })
        break
      case 'duel':
        setDuel({ ...duel, ...p })
        break
      case 'order':
        setOrder({ ...order, ...p })
        break
      case 'shell':
        setShell({ ...shell, ...p })
        break
      case 'clue':
        setClue({ ...clue, ...p })
        break
      case 'arrowword':
        setArrowword({ ...arrowword, ...p })
        break
      case 'passaparola':
        setPassaparola({ ...passaparola, ...p })
        break
    }
  }
  const difficulty = cur?.introDifficulty ?? 'medium'
  return (
    <>
      <label className="label">{en ? 'Intro Topic (opening card)' : 'Giriş Konusu (açılış kartı)'}</label>
      <input
        type="text"
        placeholder={cur?.title || (en ? 'Topic shown on the opening card' : 'Açılış kartında görünecek konu')}
        value={cur?.introTopic ?? ''}
        onChange={(e) => patch({ introTopic: e.target.value })}
      />
      <label className="label">{en ? 'Difficulty (opening card)' : 'Zorluk (açılış kartı)'}</label>
      <div className="segmented" style={{ width: '100%' }}>
        {DIFFICULTIES.map((d) => (
          <button
            key={d.id}
            className={difficulty === d.id ? 'on' : ''}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => patch({ introDifficulty: d.id })}
          >
            {d.label}
          </button>
        ))}
      </div>
      <p className="hint">
        {en
          ? 'Shown on the ~2s opening card at the start of the video, in both audio modes.'
          : 'Videonun başındaki ~2 sn giriş kartında gösterilir; iki ses modunda da görünür.'}
      </p>
    </>
  )
}

/* ------------------------------ Quiz ------------------------------ */

const QuizEditor: React.FC = () => {
  const { quiz, setQuiz } = useStudio()
  const patchQuestion = (id: string, patch: Partial<QuizQuestion>) =>
    setQuiz({ ...quiz, questions: quiz.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) })
  const patchOption = (qid: string, idx: number, text: string, correct: boolean) =>
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === qid
          ? { ...q, options: q.options.map((o, i) => (i === idx ? { text, correct } : { ...o, correct: correct ? false : o.correct })) }
          : q
      )
    })
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={quiz.title} onChange={(e) => setQuiz({ ...quiz, title: e.target.value })} />
      {quiz.questions.map((q, qi) => (
        <div className="q-item" key={q.id}>
          <div className="head">
            <span className="num">Soru {qi + 1}</span>
            <ItemFlags id={q.id} text={q.question} answer={q.options.find((o) => o.correct)?.text ?? ''} />
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={quiz.questions.length <= 2} onClick={() => setQuiz({ ...quiz, questions: quiz.questions.filter((x) => x.id !== q.id) })}>
              Sil
            </button>
          </div>
          <textarea value={q.question} onChange={(e) => patchQuestion(q.id, { question: e.target.value })} />
          <div style={{ height: 6 }} />
          {q.options.map((o, i) => (
            <div className="opt-row" key={i}>
              <input type="radio" name={`correct-${q.id}`} checked={Boolean(o.correct)} title="Doğru cevap" onChange={() => patchOption(q.id, i, o.text, true)} />
              <span className="letter">{'ABCD'[i]}</span>
              <input type="text" value={o.text} onChange={(e) => patchOption(q.id, i, e.target.value, Boolean(o.correct))} />
            </div>
          ))}
          <input type="text" placeholder="Açıklama (seslendirmede okunur)" value={q.explanation ?? ''} onChange={(e) => patchQuestion(q.id, { explanation: e.target.value })} />
        </div>
      ))}
      <button
        className="btn block"
        disabled={quiz.questions.length >= 8}
        onClick={() =>
          setQuiz({
            ...quiz,
            questions: [...quiz.questions, { id: uid(), question: 'Yeni soru?', options: [{ text: 'Şık 1' }, { text: 'Şık 2' }, { text: 'Şık 3', correct: true }, { text: 'Şık 4' }] }]
          })
        }
      >
        + Soru Ekle
      </button>
    </>
  )
}

/* ---------------------------- Crossword ---------------------------- */

const CrosswordEditor: React.FC = () => {
  const { crossword, setCrossword } = useStudio()
  const validation = useMemo(() => prepareCrossword(crossword), [crossword])
  const patchClue = (id: string, patch: Partial<CrosswordClue>) =>
    setCrossword({ ...crossword, clues: crossword.clues.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={crossword.title} onChange={(e) => setCrossword({ ...crossword, title: e.target.value })} />
      <p className="hint">
        Izgara otomatik: {validation.validation.rows}×{validation.validation.cols} · {validation.validation.entries.length} kelime yerleşti.
      </p>
      {validation.validation.unplaced.length ? (
        <ul className="warn-list">{validation.validation.unplaced.map((u, i) => <li key={i}>Yerleşemedi: {u}</li>)}</ul>
      ) : null}
      {validation.clues.map((c) => (
        <div className="c-item" key={c.id}>
          <div className="head">
            <span className="num">#{c.number || '?'}</span>
            <ItemFlags id={c.id} text={c.clue} answer={c.answer} />
            <select style={{ width: 96 }} value={c.direction} onChange={(e) => patchClue(c.id, { direction: e.target.value as 'across' | 'down' })}>
              <option value="across">Yatay</option>
              <option value="down">Dikey</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={crossword.clues.length <= 4} onClick={() => setCrossword({ ...crossword, clues: crossword.clues.filter((x) => x.id !== c.id) })}>
              Sil
            </button>
          </div>
          <input type="text" value={c.clue} placeholder="İpucu" onChange={(e) => patchClue(c.id, { clue: e.target.value })} />
          <div style={{ height: 6 }} />
          <input type="text" value={c.answer} placeholder="CEVAP" style={{ textTransform: 'uppercase', fontWeight: 700 }} onChange={(e) => patchClue(c.id, { answer: e.target.value.toUpperCase() })} />
        </div>
      ))}
      <button
        className="btn block"
        disabled={crossword.clues.length >= 12}
        onClick={() =>
          setCrossword({
            ...crossword,
            clues: [...crossword.clues, { id: uid(), direction: crossword.clues.length % 2 === 0 ? 'across' : 'down', number: 0, clue: 'Yeni ipucu', answer: 'YENI' }]
          })
        }
      >
        + Kelime Ekle
      </button>
    </>
  )
}

/* ------------------------------ Duel ------------------------------- */

const DuelEditor: React.FC = () => {
  const { duel, setDuel } = useStudio()
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={duel.title} onChange={(e) => setDuel({ ...duel, title: e.target.value })} />
      {duel.items.map((d, di) => (
        <div className="q-item" key={d.id}>
          <div className="head">
            <span className="num">Düello {di + 1}</span>
            <ItemFlags id={d.id} text={d.question} />
            <select style={{ width: 150 }} value={d.compare} onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, compare: e.target.value as 'higher' | 'lower' } : x)) })}>
              <option value="higher">Büyük kazanır</option>
              <option value="lower">Küçük kazanır</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={duel.items.length <= 1} onClick={() => setDuel({ ...duel, items: duel.items.filter((x) => x.id !== d.id) })}>
              Sil
            </button>
          </div>
          <textarea value={d.question} onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, question: e.target.value } : x)) })} />
          {(['a', 'b'] as const).map((side) => (
            <div key={side} className="opt-row" style={{ marginTop: 6 }}>
              <span className="letter">{side.toUpperCase()}</span>
              <input
                type="text"
                placeholder="Etiket"
                value={d[side].label}
                onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, [side]: { ...x[side], label: e.target.value } } : x)) })}
              />
              <input
                type="number"
                style={{ width: 84 }}
                title="Sayısal değer"
                value={d[side].value}
                onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, [side]: { ...x[side], value: Number(e.target.value) || 0 } } : x)) })}
              />
              <input
                type="text"
                style={{ width: 92 }}
                placeholder="Gösterim"
                value={d[side].display}
                onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, [side]: { ...x[side], display: e.target.value } } : x)) })}
              />
            </div>
          ))}
        </div>
      ))}
      <button
        className="btn block"
        disabled={duel.items.length >= 6}
        onClick={() =>
          setDuel({
            ...duel,
            items: [...duel.items, { id: uid(), question: 'Hangisi daha fazla?', compare: 'higher', a: { label: 'A', value: 1, display: '1' }, b: { label: 'B', value: 2, display: '2' } }]
          })
        }
      >
        + Düello Ekle
      </button>
    </>
  )
}

/* ------------------------------ Order ------------------------------ */

const OrderEditor: React.FC = () => {
  const { order, setOrder } = useStudio()
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={order.title} onChange={(e) => setOrder({ ...order, title: e.target.value })} />
      {order.items.map((o, oi) => (
        <div className="q-item" key={o.id}>
          <div className="head">
            <span className="num">Tur {oi + 1}</span>
            <ItemFlags id={o.id} text={o.prompt} />
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={order.items.length <= 1} onClick={() => setOrder({ ...order, items: order.items.filter((x) => x.id !== o.id) })}>
              Sil
            </button>
          </div>
          <textarea value={o.prompt} onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, prompt: e.target.value } : x)) })} />
          <p className="hint">rank = doğru sıra; ekranda bu liste karışık görünür.</p>
          {o.entries.map((en, ei) => (
            <div className="opt-row" key={en.id}>
              <span className="letter">{ei + 1}</span>
              <input type="text" placeholder="Etiket" value={en.label} onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, entries: x.entries.map((y) => (y.id === en.id ? { ...y, label: e.target.value } : y)) } : x)) })} />
              <input type="text" style={{ width: 86 }} placeholder="Değer" value={en.display} onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, entries: x.entries.map((y) => (y.id === en.id ? { ...y, display: e.target.value } : y)) } : x)) })} />
              <input
                type="number"
                style={{ width: 56 }}
                min={1}
                max={4}
                title="Doğru sıra"
                value={en.rank}
                onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, entries: x.entries.map((y) => (y.id === en.id ? { ...y, rank: Number(e.target.value) || 1 } : y)) } : x)) })}
              />
            </div>
          ))}
        </div>
      ))}
      <button
        className="btn block"
        disabled={order.items.length >= 4}
        onClick={() =>
          setOrder({
            ...order,
            items: [
              ...order.items,
              {
                id: uid(),
                prompt: 'Eskiden yeniye sırala',
                entries: [
                  { id: uid(), label: 'Öğe 1', display: '1900', rank: 1 },
                  { id: uid(), label: 'Öğe 2', display: '1950', rank: 2 },
                  { id: uid(), label: 'Öğe 3', display: '1980', rank: 3 },
                  { id: uid(), label: 'Öğe 4', display: '2000', rank: 4 }
                ]
              }
            ]
          })
        }
      >
        + Tur Ekle
      </button>
    </>
  )
}

/* ------------------------------ Shell ------------------------------ */

const ShellEditor: React.FC = () => {
  const { shell, setShell } = useStudio()
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={shell.title} onChange={(e) => setShell({ ...shell, title: e.target.value })} />
      <p className="hint">Karıştırma koreografisi seed'e göre deterministiktir; hız ve swap sayısı tur zorluğunu belirler.</p>
      {shell.rounds.map((r, ri) => (
        <div className="q-item" key={r.id}>
          <div className="head">
            <span className="num">Tur {ri + 1}</span>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={shell.rounds.length <= 1} onClick={() => setShell({ ...shell, rounds: shell.rounds.filter((x) => x.id !== r.id) })}>
              Sil
            </button>
          </div>
          <input type="text" value={r.label} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)) })} />
          <div className="row" style={{ marginTop: 6 }}>
            <select style={{ flex: 1 }} value={r.speed} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, speed: e.target.value as ShellSpeed } : x)) })}>
              <option value="slow">Yavaş</option>
              <option value="medium">Orta</option>
              <option value="fast">Çok hızlı</option>
            </select>
            <input type="number" style={{ width: 70 }} min={1} max={12} title="Swap sayısı" value={r.swaps} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, swaps: Number(e.target.value) || 1 } : x)) })} />
            <input type="number" style={{ width: 70 }} min={1} max={99999} title="Seed" value={r.seed} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, seed: Number(e.target.value) || 1 } : x)) })} />
          </div>
        </div>
      ))}
      <button
        className="btn block"
        disabled={shell.rounds.length >= 3}
        onClick={() => setShell({ ...shell, rounds: [...shell.rounds, { id: uid(), label: `${shell.rounds.length + 1}. TUR`, speed: 'medium', swaps: 4, seed: Math.floor(Math.random() * 900) + 10 }] })}
      >
        + Tur Ekle (max 3)
      </button>
    </>
  )
}

/* ------------------------------ Clue ------------------------------- */

const ClueEditor: React.FC = () => {
  const { clue, setClue, notify } = useStudio()
  const [busy, setBusy] = useState<string | null>(null)
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={clue.title} onChange={(e) => setClue({ ...clue, title: e.target.value })} />
      {clue.items.map((k, ki) => (
        <div className="q-item" key={k.id}>
          <div className="head">
            <span className="num">Kupür {ki + 1}</span>
            <ItemFlags id={k.id} text={k.hint} answer={k.name} />
            <select
              style={{ width: 130 }}
              value={k.effect}
              onChange={(e) => setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, effect: e.target.value as ClueEffect } : x)) })}
            >
              <option value="halftone">Nokta baskı</option>
              <option value="pixel">Pikselli</option>
              <option value="zoom">Yakın kesit</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={clue.items.length <= 1} onClick={() => setClue({ ...clue, items: clue.items.filter((x) => x.id !== k.id) })}>
              Sil
            </button>
          </div>
          <input type="text" placeholder="Tek satırlık ipucu" value={k.hint} onChange={(e) => setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, hint: e.target.value } : x)) })} />
          <div style={{ height: 6 }} />
          <input type="text" placeholder="ÜNLÜNÜN ADI" style={{ textTransform: 'uppercase', fontWeight: 700 }} value={k.name} onChange={(e) => setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, name: e.target.value } : x)) })} />
          <div className="row" style={{ marginTop: 8 }}>
            <button
              className="btn small"
              disabled={busy === k.id}
              onClick={async () => {
                setBusy(k.id)
                const res = await window.studio.photo.importFile()
                setBusy(null)
                if (res.ok && res.file) {
                  setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, photo: res.file! } : x)) })
                  notify('Fotoğraf kupüre yerleştirildi.')
                }
              }}
            >
              {busy === k.id ? '…' : k.photo ? 'Fotoğrafı Değiştir' : 'Fotoğraf Yükle'}
            </button>
            <span className="hint" style={{ margin: 0, flex: 1 }}>{k.photo || 'Fotoğraf yok — yer tutucu desen kullanılır'}</span>
          </div>
          {k.photo ? (
            <img className="photo-thumb" style={{ marginTop: 8 }} src={`${window.__ASSET_BASE__ ?? './'}${k.photo}`} alt="kupür" />
          ) : null}
        </div>
      ))}
      <button
        className="btn block"
        disabled={clue.items.length >= 5}
        onClick={() => setClue({ ...clue, items: [...clue.items, { id: uid(), hint: 'Yeni ipucu', name: 'AD SOYAD', effect: 'halftone', photo: '' }] })}
      >
        + Kupür Ekle
      </button>
    </>
  )
}

/* --------------------------- Arrowword (Çengel) --------------------------- */

const ARROW_DIRECTIONS: Array<{ id: ArrowDirection; label: string }> = [
  { id: 'right', label: 'Sağa →' },
  { id: 'down', label: 'Aşağı ↓' },
  { id: 'left', label: 'Sola ←' },
  { id: 'up', label: 'Yukarı ↑' }
]

const ArrowwordEditor: React.FC = () => {
  const { arrowword, setArrowword, notify, settings } = useStudio()
  const [busy, setBusy] = useState(false)
  const layout = useMemo(() => buildArrowword(arrowword), [arrowword])
  const patchEntry = (id: string, patch: Partial<ArrowEntry>) =>
    setArrowword({ ...arrowword, entries: arrowword.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) })
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={arrowword.title} onChange={(e) => setArrowword({ ...arrowword, title: e.target.value })} />
      <label className="label">Tarih / Editoryal Şerit</label>
      <input
        type="text"
        placeholder={settings.language === 'en' ? 'SUNDAY PUZZLE PAGE' : 'PAZAR BULMACA SAYFASI'}
        value={arrowword.dateline ?? ''}
        onChange={(e) => setArrowword({ ...arrowword, dateline: e.target.value })}
      />
      <p className="hint">
        Izgara otomatik: {layout.rows}×{layout.cols} · {layout.order.length} kelime yerleşti · ipuçları ızgara içinde oklarla
        gösterilir.
      </p>
      {layout.unplaced.length ? (
        <ul className="warn-list">
          {layout.unplaced.map((u, i) => (
            <li key={i}>Yerleşemedi: {u}</li>
          ))}
        </ul>
      ) : null}
      {arrowword.entries.map((e, ei) => (
        <div className="c-item" key={e.id}>
          <div className="head">
            <span className="num">#{ei + 1}</span>
            <ItemFlags id={e.id} text={e.clue} answer={e.answer} />
            <select
              style={{ width: 110 }}
              value={e.direction}
              onChange={(ev) => patchEntry(e.id, { direction: ev.target.value as ArrowDirection })}
            >
              {ARROW_DIRECTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <div style={{ flex: 1 }} />
            <button
              className="btn small"
              disabled={arrowword.entries.length <= 3}
              onClick={() => setArrowword({ ...arrowword, entries: arrowword.entries.filter((x) => x.id !== e.id) })}
            >
              Sil
            </button>
          </div>
          <input
            type="text"
            value={e.clue}
            placeholder="İpucu (ızgara kutusunda yazar)"
            onChange={(ev) => patchEntry(e.id, { clue: ev.target.value })}
          />
          <div style={{ height: 6 }} />
          <input
            type="text"
            value={e.answer}
            placeholder="CEVAP"
            style={{ textTransform: 'uppercase', fontWeight: 700 }}
            onChange={(ev) => patchEntry(e.id, { answer: ev.target.value.toUpperCase() })}
          />
        </div>
      ))}
      <button
        className="btn block"
        disabled={arrowword.entries.length >= 10}
        onClick={() =>
          setArrowword({
            ...arrowword,
            entries: [
              ...arrowword.entries,
              {
                id: uid(),
                clue: 'Yeni ipucu',
                answer: 'YENI',
                direction: arrowword.entries.length % 2 === 0 ? 'right' : 'down'
              }
            ]
          })
        }
      >
        + Kelime Ekle (max 10)
      </button>
    </>
  )
}

/* --------------------------- Bilgi Çarkı (Quiz Wheel) --------------------------- */

const PassaparolaEditor: React.FC = () => {
  const { passaparola, setPassaparola, settings } = useStudio()
  const lang = settings.language
  const alphabet = alphabetFor(lang)
  const patchRound = (id: string, patch: Partial<PassaparolaRound>) =>
    setPassaparola({ ...passaparola, rounds: passaparola.rounds.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input
        type="text"
        value={passaparola.title}
        onChange={(e) => setPassaparola({ ...passaparola, title: e.target.value })}
      />
      {/* v1.3.1: İKİNCİ SAYAÇ — üretim adedini ETKİLEMEZ; varsayılan 1 */}
      <label className="label">
        {lang === 'en' ? 'Second counter (video/round meta — does NOT affect generation)' : 'İkinci Sayaç (video/tur meta — üretimi ETKİLEMEZ)'}
      </label>
      <input
        type="number"
        min={1}
        max={MAX_WHEEL_SIZE}
        value={Math.max(1, Math.min(MAX_WHEEL_SIZE, Math.round(Number(passaparola.wheelSize) || 1)))}
        onChange={(e) => {
          const v = Math.max(1, Math.min(MAX_WHEEL_SIZE, Math.round(Number(e.target.value) || 1)))
          useStudio.setState({ wheelMetaTouched: true })
          setPassaparola({ ...passaparola, wheelSize: v })
        }}
      />
      <p className="hint">
        {lang === 'en'
          ? `Informational only; default 1. The REAL round count is chosen in the generate panel (currently ${passaparola.rounds.length} rounds loaded). The wheel always shows the full alphabet; letters with rounds become the active ring.`
          : `Yalnızca bilgi amaçlıdır; varsayılan 1. GERÇEK soru sayısı üretim panelindeki "Tur (harf) sayısı" alanından seçilir (şu an ${passaparola.rounds.length} tur yüklü). Çark her zaman tam alfabeyi gösterir (Ğ hariç 28 / EN 26); turu olan harf aktif halka olur.`}
      </p>
      {passaparola.rounds.map((r, ri) => (
        <div className="c-item" key={r.id}>
          <div className="head">
            <span className="num">{ri + 1}. tur</span>
            <ItemFlags id={r.id} text={r.clue} answer={r.answer} />
            <select
              style={{ width: 86 }}
              value={r.letter}
              onChange={(e) => patchRound(r.id, { letter: e.target.value })}
            >
              {alphabet.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
              {alphabet.includes(r.letter) ? null : <option value={r.letter}>{r.letter}</option>}
            </select>
            {/* v1.1.1: kural seçici KALDIRILDI — çarkta tek kural var:
                harfle başlar (harf, cevabın ilk harfinden otomatik türetilir) */}
            <span style={{ width: 140, fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', opacity: 0.65, textTransform: 'uppercase' }}>
              {lang === 'en' ? 'Starts with' : 'Harfle başlar'}
            </span>
            <div style={{ flex: 1 }} />
            <button
              className="btn small"
              disabled={passaparola.rounds.length <= 1}
              onClick={() => setPassaparola({ ...passaparola, rounds: passaparola.rounds.filter((x) => x.id !== r.id) })}
            >
              Sil
            </button>
          </div>
          <input
            type="text"
            value={r.clue}
            placeholder={lang === 'en' ? 'Definition read by the host' : 'Sunucunun okuduğu tanım'}
            onChange={(e) => patchRound(r.id, { clue: e.target.value })}
          />
          <div style={{ height: 6 }} />
          <input
            type="text"
            value={r.answer}
            placeholder={lang === 'en' ? 'ANSWER' : 'CEVAP'}
            style={{ textTransform: 'uppercase', fontWeight: 700 }}
            onChange={(e) => patchRound(r.id, { answer: e.target.value.toUpperCase() })}
          />
        </div>
      ))}
      <button
        className="btn block"
        disabled={passaparola.rounds.length >= MAX_WHEEL_SIZE}
        onClick={() =>
          setPassaparola({
            ...passaparola,
            rounds: [
              ...passaparola.rounds,
              {
                id: uid(),
                letter: alphabet[passaparola.rounds.length % alphabet.length],
                rule: 'starts',
                clue: lang === 'en' ? 'New definition' : 'Yeni tanım',
                answer: 'CEVAP'
              }
            ]
          })
        }
      >
        + Tur Ekle (max {MAX_WHEEL_SIZE})
      </button>
    </>
  )
}
