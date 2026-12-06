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
import { audioMapFor, rawSlotFor, useStudio, voiceItemsFor } from '../store'
import { TEMPLATE_META, NEW_TEMPLATE_IDS, V16_TEMPLATE_IDS, defaultCountFor, isLocalTemplate } from '@shared/templateMeta'
import { evaluateExpression, spokenForExpression, verifyMathPair } from '@shared/mathGen'
import { COUNTRIES, resolveCountry } from '@shared/flags'
import { clampCountryClues, countryCluesFor, COUNTRY_CLUE_MAX, COUNTRY_CLUE_MIN } from '@shared/countryClues'
import { CONCEPT_TEXT_MAX, conceptLineEnabled, conceptSpeechText } from '@shared/concept'
import { isValidAnagramWord, scrambleWord, trUpperWord, categoryLeaksAnswer } from '@shared/anagram'
import { derangement, isValidRightOrder } from '@shared/matching'
/* v1.6.0: altı yeni şablonun doğrulama/üretim yardımcıları (editörde canlı denetim) */
import { SEQUENCE_MIN_NUMBERS, SEQUENCE_MAX_NUMBERS, verifySequence, sequenceSpoken } from '@shared/sequence'
import { RANK_MIN_ENTRIES, RANK_MAX_ENTRIES, normalizeRankDirection, rankDirectionLabel, rankOrder, verifyRankItem, parseRankValue } from '@shared/rank'
import { WORDLE_LENGTH, verifyWordleItem, wordleUpper } from '@shared/wordle'
import { SUDOKU_SIZE, verifySudokuItem } from '@shared/sudoku'
import { hasMapShape, mapShapeCoverage, mapShapeSvgPath } from '@shared/mapShapes'
import { MAP_MIN_COVERAGE } from '@shared/mapGame'
import { FALSE_ONE_STATEMENT_COUNT, FALSE_ONE_MAX_WORDS, verifyFalseOneItem } from '@shared/falseOne'
import { offlineProverbItems } from '@shared/proverbs'
import { IMPORT_COLUMN_DOC } from '@shared/importBuilder'
import { mixedVoiceKeysFor } from '../store'
import { downloadSampleTemplate } from '../importSpreadsheet'
import { SPREADSHEET_ACCEPT, readSpreadsheetRows } from '../importSpreadsheet'
import { scriptLineLabel } from '../scriptLabels'
import type { Difficulty, TemplateId, TempoMode, ProverbItem, MythItem, OddItem, MathItem, AnagramItem, MatchItem, FlagItem, SequenceItem, RankItem, RankEntry, WordleItem, SudokuItem, MapItem, FalseOneItem } from '@shared/types'
import { SFX_CATALOG, SFX_DEFAULTS, type SfxCategory } from '@shared/sfx'

const DIFFICULTIES: Array<{ id: Difficulty; label: string; title: string }> = [
  { id: 'easy', label: 'Kolay', title: 'Herkesin bildiği temel, eğlenceli genel kültür' },
  { id: 'medium', label: 'Orta', title: 'Kısa süre düşündüren dengeli sorular' },
  { id: 'hard', label: 'Zor', title: 'Detay bilgi, güçlü çeldiriciler' },
  { id: 'ultra', label: 'Ultra Zor', title: 'Uzman/niş seviye, en şaşırtıcı sorular' }
]

const uid = () => Math.random().toString(36).slice(2, 9)

/** v1.5.0: yeni şablonlar (sayı sınırları/etiketleri kayıt defterinden) */
const NEW_TEMPLATES = NEW_TEMPLATE_IDS as TemplateId[]

/**
 * v1.6.0: YEREL şablonların açıklama + zorluk metinleri (TR/EN).
 * Hepsi API'sizdir (₺0); metinler hangi verinin pakette gömülü olduğunu ve
 * zorluğun neyi değiştirdiğini söyler.
 */
const LOCAL_HELP: Partial<Record<TemplateId, { descTr: string; descEn: string; diffTr: string; diffEn: string }>> = {
  math: {
    descTr:
      'Hızlı İşlem TAMAMEN YEREL üretilir: internet ve API çağrısı yok, maliyet ₺0. Zorluk; işlem türünü ve sayı aralığını belirler. Her sonuç kodda hesaplanır ve doğrulanır (pozitif tam sayı, tam bölünme, tekrar eden işlem yok).',
    descEn:
      'Quick Math is generated LOCALLY: no internet, no API call, zero cost. Difficulty sets the operation type and number range; every result is computed and verified in code (positive whole numbers, exact division, no repeated problem).',
    diffTr:
      'Kolay: 2 basamaklı toplama/çıkarma · Orta: çarpma + tam bölme · Zor: 3 basamaklı + iki işlemli · Ultra Zor: parantezli karışık işlemler.',
    diffEn:
      'Easy: 2-digit add/subtract · Medium: multiply + exact divide · Hard: 3-digit + two operations · Ultra: parenthesized mixed operations.'
  },
  flag: {
    descTr:
      'Ülkeyi Bil TAMAMEN YERELDİR: bayrak görselleri (MIT lisanslı flag-icons, 1200×900) VE ülke olguları tablosu (GeoNames CC BY 4.0 + Dünya Bankası nüfus 2025) uygulamayla birlikte paketlenir — internet ve API çağrısı yok, maliyet ₺0. Zorluk hem ülke havuzunu hem ipucu türlerini seçer (Kolay: kıta/bölge/başkent · Ultra: para birimi, telefon kodu, TLD). İpuçları ülke adını asla sızdırmaz; ülke tekrar etmez.',
    descEn:
      'Guess the Country is fully LOCAL: flag images (MIT-licensed flag-icons, 1200×900) AND the country facts table (GeoNames CC BY 4.0 + World Bank population 2025) ship with the app — no internet, no API call, zero cost. Difficulty selects both the country pool and which clues are used (Easy: continent/region/capital · Ultra: currency, calling code, TLD). Clues never leak the country name; no country repeats.',
    diffTr: 'Kolay: çok bilinen ülkeler · Orta: bilinen · Zor: az bilinen + benzer bayraklar · Ultra Zor: nadir ve karıştırılabilir bayraklar.',
    diffEn: 'Easy: very well-known countries · Medium: known · Hard: lesser-known + look-alikes · Ultra: rare and confusable flags.'
  },
  sequence: {
    descTr:
      'Sıradaki Sayı TAMAMEN YERELDİR (₺0): diziler paket içindeki kural ailelerinden üretilir (aritmetik, geometrik, kare, üçgensel, Fibonacci, iki farkın toplamı, dönüşümlü, iç içe). Her dizi üretimden sonra TÜM ailelerle yeniden denetlenir; birden fazla farklı devam öngörülüyorsa dizi BELİRSİZ sayılır ve asla ekrana gelmez. Zorluk dizi uzunluğunu ve sayı aralığını belirler.',
    descEn:
      'Next Number is fully LOCAL (zero cost): sequences come from bundled rule families (arithmetic, geometric, square, triangular, Fibonacci, sum of two previous differences, alternating, interleaved). Every sequence is re-verified against ALL families after generation; if more than one continuation fits, the sequence is AMBIGUOUS and never reaches the screen. Difficulty sets sequence length and number range.',
    diffTr: 'Kolay: 4 sayı, küçük aritmetik · Orta: 5 sayı, geometrik/kare · Zor: 5 sayı, iç içe/dönüşümlü · Ultra Zor: 6 sayı, geniş aralık.',
    diffEn: 'Easy: 4 numbers, small arithmetic · Medium: 5 numbers, geometric/square · Hard: 5 numbers, interleaved/alternating · Ultra: 6 numbers, wide range.'
  },
  rank: {
    descTr:
      'Büyükten Küçüğe TAMAMEN YERELDİR (₺0): kayıtlar paketteki elle denetlenmiş 26 veri kümesinden gelir (nüfus, yüzölçümü, uzunluk, yükseklik, hız, üretim…). Doğru sıra KODDA hesaplanır; eşit ya da %0,5’ten yakın değerler BELİRSİZ sıralama sayılır ve kayıt reddedilir. Zorluk havuzu ve satır sayısını belirler.',
    descEn:
      'Largest to Smallest is fully LOCAL (zero cost): rows come from 26 hand-checked bundled datasets (population, area, length, height, speed, production…). The correct order is computed IN CODE; equal values or ones within 0.5% are treated as AMBIGUOUS and the row is rejected. Difficulty selects the pool and row count.',
    diffTr: 'Kolay: 3 satır, çok bilinen kümeler · Orta: 3-4 satır · Zor: 4 satır, yakın değerler · Ultra Zor: 4 satır, uzman/niş veriler.',
    diffEn: 'Easy: 3 rows, well-known sets · Medium: 3-4 rows · Hard: 4 rows, close values · Ultra: 4 rows, specialist data.'
  },
  wordle: {
    descTr:
      'Kelime Tahmini TAMAMEN YERELDİR (₺0): 223 kelimelik Türkçe sözlük ve 23 kategori pakette gömülüdür. Tahmin zinciri, sözlükte cevaptan başka uyumlu kelime kalmayana kadar kodda çözülür; TEK ANLAMLI olmayan bulmaca reddedilir. Renkler resmî mükerrer harf kotasıyla hesaplanır. Kategori ipucu yalnızca editörde görünür — ekranda yoktur ve seslendirilmez.',
    descEn:
      'Word Guess is fully LOCAL (zero cost): a 223-word Turkish lexicon in 23 categories ships with the app. The guess chain is solved in code until no other lexicon word fits; puzzles that are NOT uniquely determined are rejected. Tile colours follow the official duplicate-letter quota. The category hint is editor-only — never on screen, never voiced.',
    diffTr: 'Kolay/Orta: 3 tahmin satırı · Zor/Ultra Zor: 2 tahmin satırı (daha az ipucu).',
    diffEn: 'Easy/Medium: 3 guess rows · Hard/Ultra: 2 guess rows (less help).'
  },
  sudoku: {
    descTr:
      'Mini Sudoku TAMAMEN YERELDİR (₺0): 4×4 ızgaralar kodda üretilir ve her bulmacanın TEK çözümü olduğu çözüm sayacıyla KANITLANIR; çok çözümlü bulmaca reddedilir. Bu şablonda öğe başına seslendirme yoktur — süreler animasyondan hesaplanır (kavram şeridi, beğen/takip çağrısı ve kapanış yine seslendirilir).',
    descEn:
      'Mini Sudoku is fully LOCAL (zero cost): 4×4 grids are generated in code and each puzzle is PROVEN to have a UNIQUE solution with a solution counter; multi-solution puzzles are rejected. This template has no per-item voiceover — timings come from the animation (concept strip, like/follow call and outro are still voiced).',
    diffTr: 'Kolay: 9 ipucu · Orta: 8 · Zor: 7 · Ultra Zor: 6 (en az 4 her zaman).',
    diffEn: 'Easy: 9 givens · Medium: 8 · Hard: 7 · Ultra: 6 (always at least 4).'
  },
  map: {
    descTr:
      'Harita Tanı TAMAMEN YERELDİR (₺0): 178 ülke silueti world-atlas (ISC) + Natural Earth 4.1.0 (kamu malı) verisinden üretilip uygulamayla paketlenmiştir; ipuçları Ülkeyi Bil ile aynı olgu tablosundan gelir. Siluet BAŞTAN görünür (bulanıklaştırma yok), ipuçları sırayla damgalanır. İpuçları ülke adını asla sızdırmaz; ülke tekrar etmez.',
    descEn:
      'Guess the Map is fully LOCAL (zero cost): 178 country silhouettes are generated from world-atlas (ISC) + Natural Earth 4.1.0 (public domain) and ship with the app; clues come from the same facts table as Guess the Country. The silhouette is visible FROM THE START (no blur) and clues stamp in one by one. Clues never leak the country name; no country repeats.',
    diffTr: 'Kolay: çok bilinen ülkeler · Orta: bilinen · Zor: az bilinen + benzer siluetler · Ultra Zor: nadir ve karıştırılabilir siluetler.',
    diffEn: 'Easy: very well-known countries · Medium: known · Hard: lesser-known + look-alikes · Ultra: rare, confusable silhouettes.'
  },
  falseone: {
    descTr:
      'Yanlış Hangisi? TAMAMEN YERELDİR (₺0): ifadeler paketteki elle denetlenmiş 36 kayıtlık havuzdan gelir (21 kategori: bilim, doğa, mutfak, dil, coğrafya, sanat, spor, tarih, insan bedeni…). Yapay zekâ KULLANILMAZ çünkü bu şablonun tüm değeri tartışmasız doğruluktur. Yıl/tarih iddiaları ve siyaset, din, sağlık tavsiyesi gibi yasaklı konular kodda reddedilir; yanlışın konumu her üretimde karıştırılır.',
    descEn:
      'Which One Is Wrong? is fully LOCAL (zero cost): statements come from a hand-checked bundled pool of 36 rows (21 categories: science, nature, food, language, geography, art, sport, history, the human body…). No AI is used because the entire value of this template is indisputable accuracy. Year/date claims and banned topics (politics, religion, medical advice) are rejected in code; the false statement is rotated to a different position each time.',
    diffTr: 'Kolay/Orta: günlük genel kültür · Zor/Ultra Zor: daha az bilinen, niş kayıtlar.',
    diffEn: 'Easy/Medium: everyday general knowledge · Hard/Ultra: lesser-known, niche rows.'
  }
}

/** v1.5.2: örnek CSV indir (Bardakta Top yereldir → bilgi toast'ı). */
function handleSampleDownload(template: TemplateId, en: boolean): void {
  const done = downloadSampleTemplate(template)
  useStudio.setState({
    toast: done
      ? en
        ? 'Sample CSV downloaded — open it to see the exact column names.'
        : 'Örnek CSV indirildi — uygulamanın kabul ettiği sütun adlarını içinde görebilirsiniz.'
      : en
        ? 'No sample for this template (Bardakta Top is generated locally).'
        : 'Bu şablon için örnek dosya yok (Bardakta Top yerel üretilir).'
  })
}

/**
 * v1.5.2: Template Yükle sütun rehberi — hangi şablon hangi sütunları kabul
 * eder? Başlık eşleme büyük/küçük harf ve Türkçe karakter duyarsızdır;
 * tanınmayan sütunlar sessizce yok sayılır.
 */
const ImportHelp: React.FC = () => {
  const template = useStudio((s) => s.template)
  const en = useStudio((s) => s.settings.language) === 'en'
  return (
    <details style={{ marginTop: 8 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>
        {en ? 'Template Load — accepted columns per template' : 'Template Yükle — hangi şablon hangi sütunları kabul eder?'}
      </summary>
      <p className="hint">
        {en
          ? 'Header matching is case- and Turkish-character-insensitive; unrecognized columns are silently ignored. CSV delimiter (; , Tab) is auto-detected, UTF-8 BOM is supported, and the first non-empty sheet of xlsx/xls files is read. An optional "Şablon" column overrides detection.'
          : 'Başlık eşleştirme büyük/küçük harf ve Türkçe karakter duyarsızdır; tanınmayan sütunlar sessizce yok sayılır. CSV ayıracı (; , Sekme) otomatik algılanır, UTF-8 BOM desteklenir, xlsx/xls dosyalarında İLK DOLU SAYFA okunur. İsteğe bağlı "Şablon" sütunu sezginin önüne geçer (örn. "Çoktan Seçmeli").'}
      </p>
      {Object.entries(IMPORT_COLUMN_DOC).map(([id, doc]) => (
        <div key={id} className={id === template ? 'ok-line' : 'hint'} style={{ margin: '6px 0' }}>
          <b>{TEMPLATE_META[id as TemplateId]?.nameTr ?? id}</b>
          <br />
          {doc.required}
          <br />
          <span style={{ opacity: 0.8 }}>{en ? 'Optional: ' : 'Opsiyonel: '}{doc.optional}</span>
        </div>
      ))}
      <p className="hint">
        {en
          ? 'Bardakta Top (shell) is generated locally — spreadsheet import is not supported.'
          : 'Bardakta Top yerel/deterministik üretilir — içe aktarma desteklenmez.'}
      </p>
    </details>
  )
}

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
  const { template, settings, generating, generateError, genNotice, generate, generateShellLocal, generateLocal, synthesize, render, startExport, cancelExport, outputDir, setOutputDir, patchSettings, difficulty, setDifficulty, lastGen, regenerate, partCount, setPartCount, exportCover, cover, cancelSynth } =
    useStudio()
  const applyImportMatrix = useStudio((s) => s.applyImportMatrix)
  const fileRef = useRef<HTMLInputElement>(null)
  /** TTS durumu ŞABLON BAŞINA izole: mesajlar şablonlar arasında taşınmaz. */
  const synth = useStudio((s) => s.synthByTemplate[s.template]) ?? { status: 'idle' as const, message: '' }
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(4)
  const en = settings.language === 'en'

  // Şablon başına öğe sayısı sınırları (başka şablondan kalan değer kırpılır)
  // v1.5.0: sınırlar + varsayılanlar TEMPLATE_META kayıt defterinden gelir
  useEffect(() => {
    if (template === 'passaparola') setCount((c) => Math.min(MAX_WHEEL_SIZE, Math.max(MIN_WHEEL_SIZE, c)))
    else if (template === 'arrowword') setCount((c) => Math.min(10, Math.max(3, c)))
    else if (NEW_TEMPLATES.includes(template)) setCount(defaultCountFor(template))
    else setCount((c) => Math.min(12, Math.max(1, c)))
  }, [template])

  const meta = TEMPLATE_META[template]
  const countLabel = NEW_TEMPLATES.includes(template) ? (en ? meta.countLabelEn : meta.countLabelTr) :
    template === 'crossword' || template === 'arrowword'
      ? 'Kelime sayısı'
      : template === 'passaparola'
        ? 'Tur (harf) sayısı'
        : template === 'clue'
          ? 'Kupür sayısı'
          : 'Öğe sayısı'
  const countMax = NEW_TEMPLATES.includes(template) ? meta.maxCount : template === 'shell' ? 3 : template === 'arrowword' ? 10 : template === 'passaparola' ? MAX_WHEEL_SIZE : 12
  const countMin = NEW_TEMPLATES.includes(template) ? meta.minCount : template === 'passaparola' ? MIN_WHEEL_SIZE : 1
  /**
   * v1.5.0: Hızlı İşlem + Ülkeyi Bil yereldir (API/internet yok, ₺0).
   * v1.6.0: altı yeni şablon da yereldir → AI kartı yerine yerel üretim kartı.
   * Bardakta Top (shell) kendi koreografi kartını kullanır, burada hariçtir.
   */
  const localTemplate = template !== 'shell' && isLocalTemplate(template)
  const localHelp = LOCAL_HELP[template]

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
        {localTemplate ? (
          /* v1.5.0: HIZLI İŞLEM + ÜLKEYİ BİL — TAMAMEN YEREL ÜRETİM (₺0) */
          <>
            <h2>
              {en ? `Local Generation — ${meta.nameEn} (no API)` : `Yerel Üretim — ${meta.nameTr} (API çağrısı yok)`}
            </h2>
            {/* v1.6.0: açıklama metni LOCAL_HELP kayıt defterinden gelir (8 yerel şablon) */}
            <p className="hint">{localHelp ? (en ? localHelp.descEn : localHelp.descTr) : ''}</p>
            <label className="label">{countLabel}</label>
            <input
              type="number"
              min={countMin}
              max={countMax}
              value={count}
              onChange={(e) => setCount(Math.min(countMax, Math.max(countMin, Number(e.target.value) || countMin)))}
            />
            <label className="label">{en ? 'Difficulty' : 'Zorluk Seviyesi'}</label>
            {difficultySegmented}
            <p className="hint">{localHelp ? (en ? localHelp.diffEn : localHelp.diffTr) : ''}</p>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary block" onClick={() => generateLocal(count, difficulty)}>
                {en ? '⚡ Generate locally' : '⚡ Yerel Olarak Üret'}
              </button>
            </div>
            {/* Template Yükle: yerel şablonlarda da çalışır (xlsx/xls/csv) */}
            <button
              className="btn block"
              style={{ marginTop: 6 }}
              onClick={() => fileRef.current?.click()}
              title={en ? 'Build content from xlsx / xls / csv rows' : 'xlsx / xls / csv satırlarından şablon içeriği kur'}
            >
              {en ? '⤒ Load Template (xlsx / xls / csv)' : '⤒ Template Yükle (xlsx / xls / csv)'}
            </button>
            <button
              className="btn block"
              style={{ marginTop: 6 }}
              onClick={() => handleSampleDownload(template, en)}
              title={en ? 'Download a sample CSV with the exact column names this template accepts' : 'Bu şablonun kabul ettiği sütun adlarıyla dolu örnek CSV indir'}
            >
              {en ? '⬇ Download sample template (CSV)' : '⬇ Örnek Şablon İndir (CSV)'}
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
                void (async () => {
                  try {
                    const rows = await readSpreadsheetRows(f)
                    // v1.4.1: dosya adı başlık/konu olarak KULLANILMAZ
                    await applyImportMatrix(rows)
                  } catch (err) {
                    useStudio.setState({ toast: `Dosya okunamadı: ${err instanceof Error ? err.message : String(err)}` })
                  }
                })()
              }}
            />
            {lastGen ? (
              <button className="btn block" style={{ marginTop: 6 }} onClick={() => generateLocal(count, difficulty)}>
                {en ? '↻ Generate again (different items)' : '↻ Yeniden Üret (farklı öğeler)'}
              </button>
            ) : null}
            {genNotice ? <div className="ok-line">{genNotice}</div> : null}
            {generateError ? <div className="err">{generateError}</div> : null}
          </>
        ) : template === 'shell' ? (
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
            <h2>{NEW_TEMPLATES.includes(template) ? (en ? 'Generate with AI (provider pool + auto-failover)' : 'Yapay Zekâ ile Üret (sağlayıcı havuzu + otomatik devir)') : 'Gemini ile İçerik Üret'}</h2>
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
            {/* v1.5.2: uygulamanın kabul ettiği sütun adlarıyla örnek dosya */}
            <button
              className="btn block"
              style={{ marginTop: 6 }}
              onClick={() => handleSampleDownload(template, en)}
              title={en ? 'Download a sample CSV with the exact column names this template accepts' : 'Bu şablonun kabul ettiği sütun adlarıyla dolu örnek CSV indir'}
            >
              {en ? '⬇ Download sample template (CSV)' : '⬇ Örnek Şablon İndir (CSV)'}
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
                    // v1.4.1: dosya adı başlık/konu olarak KULLANILMAZ
                    await applyImportMatrix(rows)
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
            {/* v1.5.0: Atasözü Tamamla — ÇEVRIMDIŞI 100+ atasözü listesi (₺0, internetsiz) */}
            {template === 'proverb' ? (
              <button
                className="btn block"
                style={{ marginTop: 6 }}
                title={en ? `Fill from the bundled offline list (${offlineProverbItems().length} proverbs, no API call)` : `Paket içindeki çevrimdışı listeden doldur (${offlineProverbItems().length} atasözü, API çağrısı yok)`}
                onClick={() => generateLocal(count, difficulty)}
              >
                {en ? '⚡ Fill from offline proverb list' : '⚡ Çevrimdışı Atasözü Listesinden Doldur'}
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
        {/* v1.5.4: Ülkeyi Bil — ipuçları da seslendirilsin mi? (varsayılan KAPALI) */}
        {(template === 'flag' || template === 'map') && !settings.voice.sfxOnly ? (
          <>
            <label className="label" style={{ marginTop: 10 }}>
              {en ? 'Voice the clues too' : 'İpuçlarını da seslendir'}
            </label>
            <div className="segmented" style={{ width: '100%' }} role="group" aria-label={en ? 'Clue voiceover' : 'İpucu seslendirmesi'}>
              <button
                className={!settings.voice.flagClueVoice ? 'on' : ''}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => patchSettings({ voice: { flagClueVoice: false } })}
              >
                {en ? 'Off (on-screen only)' : 'Kapalı (yalnızca ekranda)'}
              </button>
              <button
                className={settings.voice.flagClueVoice ? 'on' : ''}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => patchSettings({ voice: { flagClueVoice: true } })}
              >
                {en ? 'Read clues aloud' : 'İpuçlarını oku'}
              </button>
            </div>
            <p className="hint">
              {en
                ? 'Off: clues are only stamped on screen (shorter video, fewer TTS clips). On: one clip per country reads all clues in order and the prompt phase syncs to its real length.'
                : 'Kapalı: ipuçları yalnızca ekranda damgalanır (daha kısa video, daha az TTS klibi). Açık: ülke başına tek klip tüm ipuçlarını sırayla okur ve soru fazı bu klibin gerçek süresine senkronlanır.'}
            </p>
          </>
        ) : null}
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

        {/* v1.1.0: Ünlüyü Tanı — kademeli netleşme süresi (önizleme = MP4).
            v1.5.4: Ülkeyi Bil'de netleşme YOK (ipucu damgaları var) → seçici
            yalnızca Ünlü Tanı'da görünür. */}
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

        {/* v1.5.4: ÜLKEYİ BİL — ipucu sayısı (3..6). Önizleme ile MP4 aynı
            damga karelerini kullanır (countryClueStamps). */}
        {template === 'flag' || template === 'map' ? (
          <>
            <label className="label" style={{ marginTop: 12 }}>
              {en ? 'Clues per country' : 'Ülke başına ipucu'}
            </label>
            <div className="segmented" style={{ width: '100%' }} role="group" aria-label={en ? 'Clue count' : 'İpucu sayısı'}>
              {[3, 4, 5, 6].map((v) => (
                <button
                  key={v}
                  className={clampCountryClues(settings.render.countryClues) === v ? 'on' : ''}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => patchSettings({ render: { countryClues: v } })}
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="hint">
              {en
                ? template === 'map'
                  ? `Clues stamp one by one from general to specific (${COUNTRY_CLUE_MIN}-${COUNTRY_CLUE_MAX}). The silhouette is visible from the start — no blur, no pixelation; the country name opens on a green plate when time is up. Preview and MP4 share the same frame math.`
                  : `Clues stamp one by one from general to specific (${COUNTRY_CLUE_MIN}-${COUNTRY_CLUE_MAX}). The flag stays hidden until time is up, then it wipes in sharp with the country name. Preview and MP4 share the same frame math.`
                : template === 'map'
                  ? `İpuçları genelden özele tek tek damgalanır (${COUNTRY_CLUE_MIN}-${COUNTRY_CLUE_MAX}). Siluet BAŞTAN görünür — bulanıklaştırma ve pikselleştirme yoktur; süre bitince ülke adı yeşil plakada açılır. Önizleme ile MP4 aynı kare matematiğini kullanır.`
                  : `İpuçları genelden özele tek tek damgalanır (${COUNTRY_CLUE_MIN}-${COUNTRY_CLUE_MAX}). Bayrak süre bitene kadar gizli kalır, sonra keskin biçimde silinerek açılır ve ülke adı görünür. Önizleme ile MP4 aynı kare matematiğini kullanır.`}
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
        <ImportHelp />
        {template === 'quiz' ? <QuizEditor /> : null}
        {template === 'crossword' ? <CrosswordEditor /> : null}
        {template === 'duel' ? <DuelEditor /> : null}
        {template === 'order' ? <OrderEditor /> : null}
        {template === 'shell' ? <ShellEditor /> : null}
        {template === 'clue' ? <ClueEditor /> : null}
        {template === 'arrowword' ? <ArrowwordEditor /> : null}
        {template === 'passaparola' ? <PassaparolaEditor /> : null}
        {/* v1.5.0: yedi yeni şablonun editörleri */}
        {template === 'proverb' ? <ProverbEditor /> : null}
        {template === 'myth' ? <MythEditor /> : null}
        {template === 'odd' ? <OddEditor /> : null}
        {template === 'math' ? <MathEditor /> : null}
        {template === 'anagram' ? <AnagramEditor /> : null}
        {template === 'match' ? <MatchEditor /> : null}
        {template === 'flag' ? <FlagEditor /> : null}
        {/* v1.6.0: altı yeni şablonun editörleri */}
        {template === 'sequence' ? <SequenceEditor /> : null}
        {template === 'rank' ? <RankEditor /> : null}
        {template === 'wordle' ? <WordleEditor /> : null}
        {template === 'sudoku' ? <SudokuEditor /> : null}
        {template === 'map' ? <MapEditor /> : null}
        {template === 'falseone' ? <FalseOneEditor /> : null}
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
  // v1.5.3 SES KİLİTİ — projenin tek sesi: motor+model+ses+dil
  const lock = st.voiceLocks?.[st.template] ?? null
  const curVoice =
    st.settings.voice.engine === 'gemini' ? st.settings.voice.geminiVoice : st.settings.voice.edgeVoice
  const settingsDiffer = Boolean(
    lock &&
      (lock.engine !== st.settings.voice.engine ||
        lock.voice !== curVoice ||
        lock.language !== (st.settings.language === 'en' ? 'en' : 'tr'))
  )
  const [lockNoticeDismissed, setLockNoticeDismissed] = React.useState(false)
  const mismatched = synth.mismatchedKeys?.length
    ? synth.mismatchedKeys
    : mixedVoiceKeysFor(audio, lock)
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
      {/* v1.5.3: SES KİLİDİ rozeti — tüm klipler + tüm parçalar aynı seste */}
      {lock && !st.settings.voice.sfxOnly ? (
        <div className="hint" style={{ marginTop: 2 }}>
          {en
            ? `🔒 Voice lock: ${lock.engine === 'gemini' ? 'Gemini TTS' : 'Edge TTS'} · ${lock.model} · ${lock.voice} · ${lock.language.toUpperCase()} — every clip & part of this project uses the SAME voice (never switches silently).`
            : `🔒 Ses kilidi: ${lock.engine === 'gemini' ? 'Gemini TTS' : 'Edge TTS'} · ${lock.model} · ${lock.voice} · ${lock.language.toUpperCase()} — bu projenin TÜM klipleri ve parçaları aynı sesle üretilir (sessizce ses/model/motor DEĞİŞMEZ).`}
        </div>
      ) : null}
      {/* v1.5.3: ayarlar değişti → yeni sesin tüm projeye uygulanacağı uyarısı */}
      {settingsDiffer && !st.settings.voice.sfxOnly && !lockNoticeDismissed ? (
        <div className="clip-missing" style={{ marginTop: 6 }}>
          <span className="clip-missing-text">
            {en
              ? 'Voice/engine settings changed. The project has a voice lock — new clips would still use the LOCKED voice. Applying the new voice regenerates ALL clips of the project with it.'
              : 'Ses/motor ayarı değişti. Projede ses kilidi var — klipler kilitli sesle üretilmeye devam eder. Yeni sesi uygularsanız projedeki TÜM klipler yeni sesle yeniden üretilir.'}
          </span>
          <button
            className="btn primary small"
            disabled={busy}
            onClick={() => {
              setLockNoticeDismissed(false)
              void st.applyVoiceSettingsToProject()
            }}
          >
            {en ? 'Regenerate all clips with the new voice' : 'Tüm klipleri yeni sesle yeniden üret'}
          </button>
          <button className="btn small" onClick={() => setLockNoticeDismissed(true)}>
            {en ? 'Keep locked voice' : 'Kilitli sesle devam et'}
          </button>
        </div>
      ) : null}
      {/* v1.5.3: karışık ses algılaması → tek tıkla düzeltme */}
      {!settingsDiffer && mismatched.length > 0 && !st.settings.voice.sfxOnly ? (
        <div className="clip-missing" style={{ marginTop: 6 }}>
          <span className="clip-missing-text">
            {en
              ? `This project has ${mismatched.length} clip(s) generated with a DIFFERENT voice/model. One click re-generates them with the locked voice.`
              : `Bu projede farklı ses/modelle üretilmiş ${mismatched.length} klip var. Tek tıkla hepsi kilitli sesle yeniden üretilir.`}
          </span>
          <button className="btn primary small" disabled={busy} onClick={() => void st.synthesizeMismatched()}>
            {en ? `Fix ${mismatched.length} clip(s) with locked voice` : `${mismatched.length} klibi kilitli sesle düzelt`}
          </button>
        </div>
      ) : null}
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
              {/* v1.5.3: süre denetimi — olağan dışı kısa/uzun klip uyarısı */}
              {isReady && audio[it.key]?.durationWarning ? (
                <div className="clip-error" title={en ? 'Clip duration looks unusual for this text — refresh the clip if it sounds wrong.' : 'Klip süresi bu metne göre olağan dışı — kulağa yanlış geliyorsa klibi yenileyin.'}>
                  {en ? '⏱ Unusual clip duration' : '⏱ Klip süresi olağan dışı'}
                </div>
              ) : null}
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
            {synth.quotaStopped
              ? en
                ? `Continue from where it left off (${missing.length})`
                : `Kaldığı yerden devam et (${missing.length})`
              : en
                ? `Complete Missing (${missing.length})`
                : `Eksikleri Tamamla (${missing.length})`}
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
  // v1.5.0: GENEL intro alanları — her şablonun kendi yuvasına patchContent ile yazar
  const template = useStudio((s) => s.template)
  const settings = useStudio((s) => s.settings)
  // v1.5.1 (React #185): seçicide NORMALİZE içerik (contentFor) kullanılamaz —
  // her çağrıda yeni referans üretir ve useSyncExternalStore sonsuz döngüye
  // girer. Ham yuva referansı durağandır; intro alanları zaten ham yuvada.
  const cur = useStudio((s) => rawSlotFor(s as never) as unknown as { title?: string; introTopic?: string; introDifficulty?: Difficulty })
  const patch = useStudio((s) => s.patchContent)
  const patchSettings = useStudio((s) => s.patchSettings)
  void template
  const en = settings.language === 'en'
  const difficulty = cur?.introDifficulty ?? 'medium'
  // v1.5.5: kavram şeridi — görünürlük render ayarından, seslendirme voice'tan
  const conceptOn = conceptLineEnabled(settings.render)
  const conceptVoice = settings.voice.conceptVoice !== false
  const conceptDefaultText = conceptSpeechText({ lang: settings.language })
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

      {/* v1.5.5: KAVRAM ŞERİDİ — giriş kartının altındaki kısa kanal konsepti.
          Metin + seslendirme; klip varsa giriş kartı klibin gerçek süresi kadar
          uzar (önizleme = MP4). 15 şablonun hepsinde aynı ayar geçerlidir. */}
      <label className="label" style={{ marginTop: 12 }}>
        {en ? 'Concept line (intro card)' : 'Kavram şeridi (giriş kartı)'}
      </label>
      <div className="segmented" style={{ width: '100%' }} role="group" aria-label={en ? 'Concept line' : 'Kavram şeridi'}>
        <button
          className={conceptOn ? 'on' : ''}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => patchSettings({ render: { conceptLine: true } })}
        >
          {en ? 'On' : 'Açık'}
        </button>
        <button
          className={!conceptOn ? 'on' : ''}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => patchSettings({ render: { conceptLine: false } })}
        >
          {en ? 'Off' : 'Kapalı'}
        </button>
      </div>
      {conceptOn ? (
        <>
          <input
            type="text"
            maxLength={CONCEPT_TEXT_MAX}
            placeholder={conceptDefaultText}
            value={settings.render.conceptText ?? ''}
            onChange={(e) => patchSettings({ render: { conceptText: e.target.value } })}
          />
          <div className="segmented" style={{ width: '100%', marginTop: 8 }} role="group" aria-label={en ? 'Concept voiceover' : 'Kavram seslendirmesi'}>
            <button
              className={conceptVoice ? 'on' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => patchSettings({ voice: { conceptVoice: true } })}
            >
              {en ? 'Read aloud' : 'Seslendir'}
            </button>
            <button
              className={!conceptVoice ? 'on' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => patchSettings({ voice: { conceptVoice: false } })}
            >
              {en ? 'On-screen only' : 'Yalnızca ekranda'}
            </button>
          </div>
          <p className="hint">
            {conceptVoice && settings.voice.sfxOnly
              ? en
                ? 'SFX-only mode generates no voice clips: the strip stays visual and the intro keeps its normal length.'
                : '“Sadece SFX” modunda ses klibi üretilmez: şerit görsel kalır, giriş süresi normal uzunluğunda kalır.'
              : en
                ? `One short line about your channel, shown under the topic/difficulty stamps (max ${CONCEPT_TEXT_MAX} characters). Voiced: a single “concept” clip is generated and the intro card lasts exactly as long as that clip. Preview and MP4 share the same timing.`
                : `Kanalınızı anlatan tek kısa cümle; Konu/Zorluk damgalarının altında görünür (en fazla ${CONCEPT_TEXT_MAX} karakter). Seslendirme açıkken tek bir “kavram” klibi üretilir ve giriş kartı tam olarak bu klip boyunca ekranda kalır. Önizleme ile MP4 aynı süreyi kullanır.`}
          </p>
        </>
      ) : null}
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

/* ========================================================================== */
/* v1.5.0 — YEDİ YENİ ŞABLONUN İÇERİK EDITÖRLERİ                              */
/* ========================================================================== */

/** Ortak şablon: başlık + öğe listesi + ekle/sil; üst sınır TEMPLATE_META'dan. */
/**
 * v1.6.0: yuva adı → setter adı. Altı yeni şablon da aynı kalıbı kullanır;
 * yalnızca "falseone" → setFalseOne (büyük O) istisnadır.
 */
type ItemEditorKey =
  | 'proverb'
  | 'myth'
  | 'odd'
  | 'math'
  | 'anagram'
  | 'match'
  | 'flag'
  | 'sequence'
  | 'rank'
  | 'wordle'
  | 'sudoku'
  | 'map'
  | 'falseone'

const ITEM_SETTER: Record<ItemEditorKey, string> = {
  proverb: 'setProverb',
  myth: 'setMyth',
  odd: 'setOdd',
  math: 'setMath',
  anagram: 'setAnagram',
  match: 'setMatch',
  flag: 'setFlag',
  sequence: 'setSequence',
  rank: 'setRank',
  wordle: 'setWordle',
  sudoku: 'setSudoku',
  map: 'setMap',
  falseone: 'setFalseOne'
}

function useItemEditor<T extends { title: string; items: I[] }, I extends { id: string }>(key: ItemEditorKey) {
  const content = useStudio((s) => (s as unknown as Record<string, unknown>)[key]) as unknown as T
  const setter = useStudio((s) => (s as unknown as Record<string, unknown>)[ITEM_SETTER[key]]) as unknown as (c: T) => void
  const max = TEMPLATE_META[key].maxCount
  const patchTitle = (title: string) => setter({ ...content, title })
  const patchItems = (items: I[]) => setter({ ...content, items })
  const patchItem = (id: string, patch: Partial<I>) => patchItems(content.items.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const removeItem = (id: string) => patchItems(content.items.filter((x) => x.id !== id))
  const addItem = (item: I) => {
    if (content.items.length >= max) return
    patchItems([...content.items, item])
  }
  return { content, items: content.items, max, patchTitle, patchItems, patchItem, removeItem, addItem }
}

const ProverbEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, ProverbItem>('proverb')
  const items = (content as unknown as { items: ProverbItem[] }).items
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      {items.map((k, ki) => {
        const bad = !k.answer.trim() || !k.prompt.includes('___')
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">Atasözü {ki + 1}</span>
              <ItemFlags id={k.id} text={k.prompt} answer={k.answer} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                Sil
              </button>
            </div>
            <input
              type="text"
              placeholder={'Yarım atasözü — eksik kelime yerine ___ (örn. "Damlaya damlaya ___ olur")'}
              value={k.prompt}
              onChange={(e) => patchItem(k.id, { prompt: e.target.value })}
            />
            {bad ? <p className="hint" style={{ color: '#E6392E' }}>Boşluk için tam olarak üç alt çizgi (___) kullanın.</p> : null}
            <div style={{ height: 6 }} />
            <input
              type="text"
              placeholder="EKSİK KELİME (tek kelime)"
              style={{ textTransform: 'uppercase', fontWeight: 700 }}
              value={k.answer}
              onChange={(e) => patchItem(k.id, { answer: e.target.value })}
            />
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => addItem({ id: uid(), prompt: 'Yeni atasözü ___ burada', answer: 'KELİME' } as unknown as ProverbItem)}
      >
        + Atasözü Ekle (max {max})
      </button>
    </>
  )
}

const MythEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, MythItem>('myth')
  const items = (content as unknown as { items: MythItem[] }).items
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      {items.map((k, ki) => (
        <div className="q-item" key={k.id}>
          <div className="head">
            <span className="num">İddia {ki + 1}</span>
            <ItemFlags id={k.id} text={k.claim} answer={k.verdict === 'true' ? 'Gerçek' : 'Mit'} />
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
              Sil
            </button>
          </div>
          <input type="text" placeholder="Kısa iddia cümlesi (en fazla ~10 kelime)" value={k.claim} onChange={(e) => patchItem(k.id, { claim: e.target.value })} />
          <div className="row" style={{ marginTop: 6, gap: 6 }}>
            <div className="segmented" style={{ flex: 1 }}>
              <button className={k.verdict === 'true' ? 'on' : ''} style={{ flex: 1, justifyContent: 'center' }} onClick={() => patchItem(k.id, { verdict: 'true' })}>
                Gerçek
              </button>
              <button className={k.verdict === 'myth' ? 'on' : ''} style={{ flex: 1, justifyContent: 'center' }} onClick={() => patchItem(k.id, { verdict: 'myth' })}>
                Mit
              </button>
            </div>
          </div>
          <div style={{ height: 6 }} />
          <input
            type="text"
            placeholder="Tek cümlelik açıklama (yalnızca ekranda; seslendirilmez)"
            value={k.note}
            onChange={(e) => patchItem(k.id, { note: e.target.value })}
          />
          {k.note.trim().length > 90 ? <p className="hint" style={{ color: '#E6392E' }}>Açıklama 90 karakteri aşıyor — ekrana sığmayabilir.</p> : null}
        </div>
      ))}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => addItem({ id: uid(), claim: 'Yeni iddia cümlesi.', verdict: 'true', note: 'Tek cümlelik açıklama.' } as unknown as MythItem)}
      >
        + İddia Ekle (max {max})
      </button>
    </>
  )
}

const OddEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, OddItem>('odd')
  const items = (content as unknown as { items: OddItem[] }).items
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      {items.map((k, ki) => (
        <div className="q-item" key={k.id}>
          <div className="head">
            <span className="num">Set {ki + 1}</span>
            <ItemFlags id={k.id} text={k.words.join(' ')} answer={k.words[k.oddIndex]} />
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
              Sil
            </button>
          </div>
          {k.words.map((w, wi) => (
            <div className="row" key={wi} style={{ gap: 6, marginTop: 4 }}>
              <input
                type="text"
                placeholder={`Kelime ${wi + 1}`}
                style={{ flex: 1 }}
                value={w}
                onChange={(e) => {
                  const words = k.words.slice() as [string, string, string, string]
                  words[wi] = e.target.value
                  patchItem(k.id, { words })
                }}
              />
              <button
                className={`btn tiny ${k.oddIndex === wi ? 'primary' : 'ghost'}`}
                title="Bu kelime farklı olan"
                onClick={() => patchItem(k.id, { oddIndex: wi })}
              >
                {k.oddIndex === wi ? '✗ Farklı' : 'Farklı'}
              </button>
            </div>
          ))}
          <div style={{ height: 6 }} />
          <input type="text" placeholder="Grup adı (üç ortak kelime)" value={k.group} onChange={(e) => patchItem(k.id, { group: e.target.value })} />
        </div>
      ))}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => addItem({ id: uid(), words: ['Kelime', 'Kelime', 'Kelime', 'Farklı'], oddIndex: 3, group: 'Grup adı' } as unknown as OddItem)}
      >
        + Set Ekle (max {max})
      </button>
    </>
  )
}

const MathEditor: React.FC = () => {
  const { content, max, patchTitle, patchItems, removeItem, addItem } = useItemEditor<never, MathItem>('math')
  const items = (content as unknown as { items: MathItem[] }).items
  /** İşlem metni değişince sonucu YEREL olarak hesapla + doğrula. */
  const recompute = (it: MathItem, expression: string): MathItem => {
    const value = evaluateExpression(expression)
    const spoken = spokenForExpression(expression)
    if (value === null || !verifyMathPair(expression, value)) {
      return { ...it, expression, spoken: spoken || it.spoken }
    }
    return { ...it, expression, answer: value, spoken }
  }
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        Sonuç KODDA hesaplanır ve doğrulanır: elle yanlış değer yazılamaz. İşlem metnini yazın; cevap ve seslendirme otomatik dolar.
      </p>
      {items.map((k, ki) => {
        const valid = verifyMathPair(k.expression, k.answer)
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">İşlem {ki + 1}</span>
              <ItemFlags id={k.id} text={k.expression} answer={String(k.answer)} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                Sil
              </button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="text"
                placeholder={'İşlem (örn. "17 × 6 = ?" — + − × ÷ parantez serbest)'}
                style={{ flex: 1 }}
                value={k.expression}
                onChange={(e) => patchItems(items.map((x) => (x.id === k.id ? recompute(x, e.target.value) : x)))}
              />
              <span className="key-count" style={{ minWidth: 64, textAlign: 'right' }}>
                = {valid ? k.answer : '?'}
              </span>
            </div>
            {!valid ? <p className="hint" style={{ color: '#E6392E' }}>Geçerli işlem değil: pozitif tam sayı sonuç üreten + − × ÷ ifadesi yazın.</p> : null}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => addItem({ id: uid(), expression: '12 + 9 = ?', answer: 21, spoken: 'on iki artı dokuz' } as unknown as MathItem)}
      >
        + İşlem Ekle (max {max})
      </button>
    </>
  )
}

const AnagramEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, AnagramItem>('anagram')
  const items = (content as unknown as { items: AnagramItem[] }).items
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      {items.map((k, ki) => {
        const upper = trUpperWord(k.word)
        const validWord = isValidAnagramWord(k.word)
        const leak = k.category.trim() ? categoryLeaksAnswer(k.category, upper) : false
        const validScramble = k.scrambled ? k.scrambled !== upper : true
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">Kelime {ki + 1}</span>
              <ItemFlags id={k.id} text={upper} answer={k.category} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                Sil
              </button>
            </div>
            <input
              type="text"
              placeholder="CEVAP KELİME (4–8 harf)"
              style={{ textTransform: 'uppercase', fontWeight: 700 }}
              value={k.word}
              onChange={(e) => {
                // kelime değişince karışım GEÇERSİZLEŞİR → yeniden karıştır
                const word = e.target.value
                patchItem(k.id, { word, scrambled: isValidAnagramWord(word) ? scrambleWord(word, Date.now() % 100000) : '' })
              }}
            />
            {!validWord ? <p className="hint" style={{ color: '#E6392E' }}>4–8 arası Türkçe harf kullanılmalı (boşluk/rakam/yabancı karakter yok).</p> : null}
            <div style={{ height: 6 }} />
            <input type="text" placeholder="Kategori ipucu (cevabı içermemeli)" value={k.category} onChange={(e) => patchItem(k.id, { category: e.target.value })} />
            {leak ? <p className="hint" style={{ color: '#E6392E' }}>Kategori ipucu cevabı sızdırıyor.</p> : null}
            <div className="row" style={{ marginTop: 6, gap: 6 }}>
              <span className="key-count" style={{ flex: 1, letterSpacing: 4 }}>
                {k.scrambled || '— karışım otomatik —'}
              </span>
              <button
                className="btn tiny"
                disabled={!validWord}
                onClick={() => patchItem(k.id, { scrambled: scrambleWord(upper, Date.now() % 100000) })}
              >
                ↻ Yeniden Karıştır
              </button>
            </div>
            {!validScramble ? <p className="hint" style={{ color: '#E6392E' }}>Karışım kelimenin kendisi olamaz.</p> : null}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => addItem({ id: uid(), word: 'KİTAP', category: 'Okunan nesne', scrambled: scrambleWord('KİTAP', Date.now() % 100000) } as unknown as AnagramItem)}
      >
        + Kelime Ekle (max {max})
      </button>
    </>
  )
}

const MatchEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, MatchItem>('match')
  const items = (content as unknown as { items: MatchItem[] }).items
  return (
    <>
      <IntroFields />
      <label className="label">Başlık</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      {items.map((k, ki) => (
        <div className="q-item" key={k.id}>
          <div className="head">
            <span className="num">Set {ki + 1}</span>
            <ItemFlags id={k.id} text={k.category} answer={k.pairs.map((pp) => `${pp.left}-${pp.right}`).join(' ')} />
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
              Sil
            </button>
          </div>
          <input type="text" placeholder="Set kategorisi (örn. Ülke — Başkent)" value={k.category} onChange={(e) => patchItem(k.id, { category: e.target.value })} />
          {k.pairs.map((pp, pi) => (
            <div className="row" key={pi} style={{ gap: 6, marginTop: 4 }}>
              <input
                type="text"
                placeholder={`Sol ${pi + 1}`}
                style={{ flex: 1 }}
                value={pp.left}
                onChange={(e) => {
                  const pairs = k.pairs.map((x, xi) => (xi === pi ? { ...x, left: e.target.value } : x)) as MatchItem['pairs']
                  patchItem(k.id, { pairs })
                }}
              />
              <span className="hint" style={{ margin: 0 }}>↔</span>
              <input
                type="text"
                placeholder={`Sağ ${pi + 1}`}
                style={{ flex: 1 }}
                value={pp.right}
                onChange={(e) => {
                  const pairs = k.pairs.map((x, xi) => (xi === pi ? { ...x, right: e.target.value } : x)) as MatchItem['pairs']
                  patchItem(k.id, { pairs })
                }}
              />
            </div>
          ))}
          <div className="row" style={{ marginTop: 6 }}>
            <button
              className="btn tiny"
              onClick={() => patchItem(k.id, { rightOrder: derangement(4, Date.now() % 100000) })}
              title="Sağ sütunu yeniden karıştır (hiçbir eş kendi karşısında başlamaz)"
            >
              ↻ Sağ Sütunu Karıştır
            </button>
            <span className="hint" style={{ margin: 0, flex: 1 }}>
              {isValidRightOrder(k.rightOrder, 4) ? `Karışım: ${k.rightOrder.map((i) => i + 1).join(' · ')}` : 'Karışım geçersiz — yeniden karıştırın.'}
            </span>
          </div>
        </div>
      ))}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() =>
          addItem({
            id: uid(),
            category: 'Ülke — Başkent',
            pairs: [
              { left: 'Fransa', right: 'Paris' },
              { left: 'Japonya', right: 'Tokyo' },
              { left: 'Mısır', right: 'Kahire' },
              { left: 'Kanada', right: 'Ottawa' }
            ],
            rightOrder: derangement(4, Date.now() % 100000)
          } as unknown as MatchItem)
        }
      >
        + Set Ekle (max {max})
      </button>
    </>
  )
}

/**
 * v1.5.4 ÜLKEYİ BİL editörü: ülke kodu + adlar. GÖRSEL EFEKT SEÇİCİSİ YOKTUR
 * (bulanıklaştırma/pikselleştirme/yakın kesit kaldırıldı). İpuçları
 * PAKETTEKİ olgu tablosundan otomatik üretilir; editör yalnızca ÖNİZLEME
 * satırı gösterir (kıta, nüfus, para birimi…) — elle ipucu girilmez, çünkü
 * tüm sayısal veriler doğrulanmış kaynaklardan gelir (₺0, internetsiz).
 */
const FlagEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, FlagItem>('flag')
  const items = (content as unknown as { items: FlagItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  const difficulty = useStudio((s) => s.difficulty)
  const clueCount = useStudio((s) => clampCountryClues(s.settings.render.countryClues))
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      {items.map((k, ki) => {
        const resolved = resolveCountry(k.code)
        const name = en ? k.countryEn || resolved?.countryEn || '' : k.country || resolved?.country || ''
        const clues = countryCluesFor({ code: k.code, country: k.country, countryEn: k.countryEn }, difficulty, en ? 'en' : 'tr', clueCount)
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Country ${ki + 1}` : `Ülke ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={k.code} answer={name} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="text"
                placeholder="KOD (tr, jp…)"
                style={{ width: 90, textTransform: 'lowercase' }}
                value={k.code}
                onChange={(e) => {
                  const code = e.target.value.trim().toLowerCase().slice(0, 2)
                  const hit = resolveCountry(code)
                  patchItem(k.id, { code, country: hit?.country ?? k.country, countryEn: hit?.countryEn ?? k.countryEn })
                }}
              />
              <input type="text" placeholder="Ülke adı (TR)" style={{ flex: 1 }} value={k.country} onChange={(e) => patchItem(k.id, { country: e.target.value })} />
              <input type="text" placeholder="Country (EN)" style={{ flex: 1 }} value={k.countryEn} onChange={(e) => patchItem(k.id, { countryEn: e.target.value })} />
            </div>
            <div className="row" style={{ marginTop: 6, alignItems: 'flex-start' }}>
              {resolved ? (
                <img className="photo-thumb" style={{ width: 72, height: 44, objectFit: 'cover' }} src={`${window.__ASSET_BASE__ ?? './'}flags/${k.code}.png`} alt={k.code} />
              ) : (
                <p className="hint" style={{ color: '#E6392E', margin: 0 }}>
                  {en ? `"${k.code}" is not in the bundled country list — enter a valid ISO code.` : `"${k.code}" paket ülke listesinde yok — geçerli ISO kodu girin.`}
                </p>
              )}
            </div>
            {/* üretilen ipuçlarının önizlemesi (paketteki olgu tablosundan) */}
            {clues.length ? (
              <p className="hint" style={{ margin: '6px 0 0' }}>
                {en ? 'Clues (automatic, from the bundled facts table): ' : 'İpuçları (otomatik, paketteki olgu tablosundan): '}
                {clues.map((c) => c.text).join(' · ')}
              </p>
            ) : resolved ? (
              <p className="hint" style={{ color: '#E6392E', margin: '6px 0 0' }}>
                {en
                  ? 'This code has no facts row in the bundled table — clues cannot be generated.'
                  : 'Bu kodun paketteki olgu tablosunda kaydı yok — ipucu üretilemiyor.'}
              </p>
            ) : null}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => {
          const pick = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)]
          addItem({ id: uid(), code: pick.code, country: pick.country, countryEn: pick.countryEn } as unknown as FlagItem)
        }}
      >
        {en ? `+ Add Country (max ${max})` : `+ Ülke Ekle (max ${max})`}
      </button>
    </>
  )
}

/* ========================================================================== */
/* v1.6.0 — ALTI YENİ ŞABLONUN İÇERİK EDITÖRLERİ                              */
/*                                                                            */
/* Ortak ilke: ekrana gidecek her değer KODDA doğrulanır. Kullanıcı yanlış     */
/* bir şey yazarsa satır kırmızı uyarı alır ve video bileşeni onu çizmez       */
/* (normalize katmanı düşürür). Sıra/renk/çözüm gibi TÜRETİLMİŞ alanlar asla   */
/* elle yazılmaz — her düzenlemede yeniden hesaplanır.                         */
/* ========================================================================== */

const SequenceEditor: React.FC = () => {
  const { content, max, patchTitle, patchItems, removeItem, addItem } = useItemEditor<never, SequenceItem>('sequence')
  const items = (content as unknown as { items: SequenceItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  /** Dizi metni değişince devam sayısını KODDA hesapla (tek anlamlılık denetimiyle). */
  const recompute = (it: SequenceItem, raw: string): SequenceItem => {
    const numbers = raw
      .split(/[^0-9\-+]+/)
      .map((s) => s.trim())
      .filter((s) => /^[-+]?\d+$/.test(s))
      .map((s) => Number(s))
      .slice(0, SEQUENCE_MAX_NUMBERS)
    const verdict = verifySequence(numbers)
    return {
      ...it,
      numbers,
      answer: verdict.ok && verdict.answer !== null ? verdict.answer : it.answer,
      rule: verdict.ok ? verdict.families.join(' · ') : it.rule,
      spoken: sequenceSpoken(numbers, en ? 'en' : 'tr')
    }
  }
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        {en
          ? `Enter ${SEQUENCE_MIN_NUMBERS}-${SEQUENCE_MAX_NUMBERS} numbers separated by commas. The next number is COMPUTED IN CODE and checked against every rule family: if more than one continuation fits, the row is flagged ambiguous and will not be rendered.`
          : `Virgülle ayrılmış ${SEQUENCE_MIN_NUMBERS}-${SEQUENCE_MAX_NUMBERS} sayı girin. Sıradaki sayı KODDA hesaplanır ve tüm kural aileleriyle denetlenir: birden fazla devam uyuyorsa satır "belirsiz" işaretlenir ve videoda çizilmez.`}
      </p>
      {items.map((k, ki) => {
        const verdict = verifySequence(k.numbers)
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Sequence ${ki + 1}` : `Dizi ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={k.numbers.join(', ')} answer={String(verdict.answer ?? k.answer)} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="text"
                placeholder={en ? 'Numbers (e.g. 2, 4, 8, 16)' : 'Sayılar (örn. 2, 4, 8, 16)'}
                style={{ flex: 1 }}
                value={k.numbers.join(', ')}
                onChange={(e) => patchItems(items.map((x) => (x.id === k.id ? recompute(x, e.target.value) : x)))}
              />
              <span className="key-count" style={{ minWidth: 72, textAlign: 'right' }}>
                → {verdict.ok ? verdict.answer : '?'}
              </span>
            </div>
            {verdict.ok ? (
              <p className="hint" style={{ margin: '4px 0 0' }}>
                {en ? 'Rule: ' : 'Kural: '}
                {verdict.families.join(' · ') || (en ? 'verified' : 'doğrulandı')}
              </p>
            ) : (
              <p className="hint" style={{ color: '#E6392E', margin: '4px 0 0' }}>
                {verdict.reason || (en ? 'Not a valid sequence.' : 'Geçerli bir dizi değil.')}
              </p>
            )}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() =>
          addItem({
            id: uid(),
            numbers: [2, 4, 8, 16],
            answer: 32,
            rule: 'geo',
            spoken: sequenceSpoken([2, 4, 8, 16], en ? 'en' : 'tr')
          } as unknown as SequenceItem)
        }
      >
        {en ? `+ Add Sequence (max ${max})` : `+ Dizi Ekle (max ${max})`}
      </button>
    </>
  )
}

const RankEditor: React.FC = () => {
  const { content, max, patchTitle, patchItems, removeItem, addItem } = useItemEditor<never, RankItem>('rank')
  const items = (content as unknown as { items: RankItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  /** Satır kümesi değişince SIRAYI KODDA yeniden hesapla (dosyaya güvenilmez). */
  const rebuild = (it: RankItem, next: { prompt?: string; direction?: 'asc' | 'desc'; entries?: RankEntry[] }): RankItem => {
    const prompt = next.prompt ?? it.prompt
    const direction = next.direction ?? it.direction
    const drafts = (next.entries ?? it.entries).map((e) => ({ label: e.label, value: e.value, display: e.display }))
    const verdict = verifyRankItem(prompt, direction, drafts)
    return {
      ...it,
      prompt,
      direction,
      entries: verdict.ok ? verdict.entries : it.entries
    }
  }
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        {en
          ? `Each row is one ranking task with ${RANK_MIN_ENTRIES}-${RANK_MAX_ENTRIES} items. The correct order is COMPUTED IN CODE; equal or near-equal values (within 0.5%) are rejected as ambiguous. The direction label stays on screen during every phase.`
          : `Her satır, ${RANK_MIN_ENTRIES}-${RANK_MAX_ENTRIES} öğeli bir sıralama görevidir. Doğru sıra KODDA hesaplanır; eşit ya da %0,5'ten yakın değerler belirsiz sayılıp reddedilir. Yön etiketi her fazda ekranda kalır.`}
      </p>
      {items.map((k, ki) => {
        const verdict = verifyRankItem(
          k.prompt,
          k.direction,
          k.entries.map((e) => ({ label: e.label, value: e.value, display: e.display }))
        )
        const order = rankOrder(
          k.entries.map((e) => e.value),
          k.direction
        )
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Task ${ki + 1}` : `Görev ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={k.prompt} answer={k.entries.map((e) => e.label).sort().join(' / ')} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            <input
              type="text"
              placeholder={en ? 'Instruction (e.g. "Rank these countries by population")' : 'Yönerge (örn. "Bu ülkeleri nüfusuna göre sırala")'}
              value={k.prompt}
              onChange={(e) => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { prompt: e.target.value }) : x)))}
            />
            <div className="row" style={{ gap: 6, marginTop: 6, alignItems: 'center' }}>
              <span className="label" style={{ margin: 0 }}>
                {en ? 'Direction' : 'Yön'}
              </span>
              <div className="segmented" style={{ flex: 1 }} role="group" aria-label={en ? 'Sort direction' : 'Sıralama yönü'}>
                {(['desc', 'asc'] as const).map((dir) => (
                  <button
                    key={dir}
                    className={k.direction === dir ? 'on' : ''}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { direction: dir }) : x)))}
                  >
                    {rankDirectionLabel(dir, en ? 'en' : 'tr')}
                  </button>
                ))}
              </div>
            </div>
            {k.entries.map((e, ei) => (
              <div className="row" key={e.id || ei} style={{ gap: 6, marginTop: 6 }}>
                <span className="key-count" style={{ minWidth: 26, textAlign: 'center' }}>{order?.[ei] ?? '–'}</span>
                <input
                  type="text"
                  placeholder={en ? 'Row name' : 'Satır adı'}
                  style={{ flex: 2 }}
                  value={e.label}
                  onChange={(ev) =>
                    patchItems(
                      items.map((x) =>
                        x.id === k.id
                          ? rebuild(x, { entries: x.entries.map((y, yi) => (yi === ei ? { ...y, label: ev.target.value } : y)) })
                          : x
                      )
                    )
                  }
                />
                <input
                  type="text"
                  placeholder={en ? 'Value (number)' : 'Değer (sayı)'}
                  style={{ flex: 1 }}
                  value={String(e.value)}
                  onChange={(ev) =>
                    patchItems(
                      items.map((x) =>
                        x.id === k.id
                          ? rebuild(x, {
                              entries: x.entries.map((y, yi) =>
                                yi === ei ? { ...y, value: parseRankValue(ev.target.value) ?? y.value } : y
                              )
                            })
                          : x
                      )
                    )
                  }
                />
                <input
                  type="text"
                  placeholder={en ? 'Shown as' : 'Gösterim'}
                  style={{ flex: 1 }}
                  value={e.display}
                  onChange={(ev) =>
                    patchItems(
                      items.map((x) =>
                        x.id === k.id
                          ? rebuild(x, { entries: x.entries.map((y, yi) => (yi === ei ? { ...y, display: ev.target.value } : y)) })
                          : x
                      )
                    )
                  }
                />
              </div>
            ))}
            <div className="row" style={{ gap: 6, marginTop: 6 }}>
              <button
                className="btn small"
                disabled={k.entries.length >= RANK_MAX_ENTRIES}
                onClick={() =>
                  patchItems(
                    items.map((x) =>
                      x.id === k.id
                        ? rebuild(x, {
                            entries: [
                              ...x.entries,
                              { id: `r${x.entries.length + 1}`, label: '', value: 0, display: '', rank: x.entries.length + 1 }
                            ]
                          })
                        : x
                    )
                  )
                }
              >
                {en ? '+ Row' : '+ Satır'}
              </button>
              <button
                className="btn small"
                disabled={k.entries.length <= RANK_MIN_ENTRIES}
                onClick={() =>
                  patchItems(
                    items.map((x) => (x.id === k.id ? rebuild(x, { entries: x.entries.slice(0, -1) }) : x))
                  )
                }
              >
                {en ? '− Row' : '− Satır'}
              </button>
            </div>
            {verdict.ok ? (
              <p className="hint" style={{ margin: '4px 0 0' }}>
                {en ? 'Order (computed in code): ' : 'Sıra (kodda hesaplandı): '}
                {k.entries
                  .map((e, i) => ({ e, rank: order?.[i] ?? 0 }))
                  .sort((a, b) => a.rank - b.rank)
                  .map(({ e, rank }) => `${rank}. ${e.label}`)
                  .join(' · ')}
              </p>
            ) : (
              <p className="hint" style={{ color: '#E6392E', margin: '4px 0 0' }}>
                {verdict.reason || (en ? 'Ambiguous ranking.' : 'Belirsiz sıralama.')}
              </p>
            )}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() =>
          addItem({
            id: uid(),
            prompt: en ? 'Rank these by size' : 'Bunları büyüklüğüne göre sırala',
            direction: 'desc',
            entries: [
              { id: 'r1', label: 'A', value: 3, display: '3', rank: 1 },
              { id: 'r2', label: 'B', value: 2, display: '2', rank: 2 },
              { id: 'r3', label: 'C', value: 1, display: '1', rank: 3 }
            ]
          } as unknown as RankItem)
        }
      >
        {en ? `+ Add Task (max ${max})` : `+ Görev Ekle (max ${max})`}
      </button>
    </>
  )
}

const WordleEditor: React.FC = () => {
  const { content, max, patchTitle, patchItems, removeItem, addItem } = useItemEditor<never, WordleItem>('wordle')
  const items = (content as unknown as { items: WordleItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  /** Kelime/tahmin değişince RENKLERİ ve çözülebilirliği KODDA hesapla. */
  const rebuild = (it: WordleItem, next: { answer?: string; guesses?: string[]; category?: string }): WordleItem => {
    const answer = wordleUpper(next.answer ?? it.answer)
    const guesses = (next.guesses ?? it.guesses.map((g) => g.word)).map((g) => wordleUpper(g))
    const verdict = verifyWordleItem(answer, guesses, next.category ?? it.category, 0)
    return verdict.ok && verdict.item ? { ...verdict.item, id: it.id } : { ...it, answer, category: next.category ?? it.category }
  }
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        {en
          ? `The answer must be a ${WORDLE_LENGTH}-letter Turkish word from the bundled lexicon. Guess rows are re-scored in code (official duplicate-letter quota) and the chain must leave EXACTLY one matching word — otherwise the row is rejected as ambiguous. The category is editor-only: it never appears on screen and is never voiced.`
          : `Cevap, paketteki sözlükte bulunan ${WORDLE_LENGTH} harfli bir Türkçe kelime olmalı. Tahmin satırları kodda yeniden renklendirilir (resmî mükerrer harf kotası) ve zincir sözlükte TEK kelime bırakmalı — aksi hâlde satır belirsiz sayılıp reddedilir. Kategori yalnızca editörde görünür: ekranda çıkmaz ve seslendirilmez.`}
      </p>
      {items.map((k, ki) => {
        const verdict = verifyWordleItem(
          k.answer,
          k.guesses.map((g) => g.word),
          k.category,
          ki
        )
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Puzzle ${ki + 1}` : `Bulmaca ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={k.guesses.map((g) => g.word).join(' / ')} answer={k.answer} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="text"
                placeholder={en ? 'ANSWER (5 letters)' : 'CEVAP (5 harf)'}
                style={{ flex: 1, textTransform: 'uppercase', fontWeight: 700 }}
                maxLength={WORDLE_LENGTH + 2}
                value={k.answer}
                onChange={(e) => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { answer: e.target.value }) : x)))}
              />
              <input
                type="text"
                placeholder={en ? 'Category (editor only)' : 'Kategori (yalnızca editör)'}
                style={{ flex: 1 }}
                value={k.category}
                onChange={(e) => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { category: e.target.value }) : x)))}
              />
            </div>
            {k.guesses.map((g, gi) => (
              <div className="row" key={gi} style={{ gap: 6, marginTop: 6 }}>
                <span className="key-count" style={{ minWidth: 44, textAlign: 'center' }}>{gi + 1}.</span>
                <input
                  type="text"
                  placeholder={en ? 'GUESS (5 letters)' : 'TAHMİN (5 harf)'}
                  style={{ flex: 1, textTransform: 'uppercase' }}
                  maxLength={WORDLE_LENGTH + 2}
                  value={g.word}
                  onChange={(e) =>
                    patchItems(
                      items.map((x) =>
                        x.id === k.id ? rebuild(x, { guesses: x.guesses.map((y, yi) => (yi === gi ? e.target.value : y.word)) }) : x
                      )
                    )
                  }
                />
                <span className="key-count" style={{ minWidth: 120 }}>
                  {g.marks.map((m) => (m === 'green' ? '🟩' : m === 'yellow' ? '🟨' : '⬜')).join('')}
                </span>
              </div>
            ))}
            <div className="row" style={{ gap: 6, marginTop: 6 }}>
              <button
                className="btn small"
                disabled={k.guesses.length >= 4}
                onClick={() => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { guesses: [...x.guesses.map((g) => g.word), 'KALEM'] }) : x)))}
              >
                {en ? '+ Row' : '+ Satır'}
              </button>
              <button
                className="btn small"
                disabled={k.guesses.length <= 2}
                onClick={() =>
                  patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { guesses: x.guesses.slice(0, -1).map((g) => g.word) }) : x))
                )}
              >
                {en ? '− Row' : '− Satır'}
              </button>
            </div>
            {verdict.ok ? (
              <p className="hint" style={{ margin: '4px 0 0' }}>
                {en ? 'Unique solution verified in code. ' : 'Tek çözüm kodda doğrulandı. '}
                {k.category ? (en ? `Category "${k.category}" is hidden from the video.` : `"${k.category}" kategorisi videoda görünmez.`) : ''}
              </p>
            ) : (
              <p className="hint" style={{ color: '#E6392E', margin: '4px 0 0' }}>
                {verdict.reason || (en ? 'Not solvable to a single word.' : 'Tek kelimeye çözülemiyor.')}
              </p>
            )}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => {
          const built = verifyWordleItem('KİTAP', ['SALON', 'BEYAZ'], en ? 'School' : 'Okul', items.length)
          addItem((built.ok && built.item ? built.item : { id: uid(), answer: '', guesses: [], category: '' }) as unknown as WordleItem)
        }}
      >
        {en ? `+ Add Puzzle (max ${max})` : `+ Bulmaca Ekle (max ${max})`}
      </button>
    </>
  )
}

const SudokuEditor: React.FC = () => {
  const { content, max, patchTitle, patchItems, removeItem, addItem } = useItemEditor<never, SudokuItem>('sudoku')
  const items = (content as unknown as { items: SudokuItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  const total = SUDOKU_SIZE * SUDOKU_SIZE
  /** Izgara değişince ÇÖZÜMÜ KODDA bul ve tekliğini kanıtla. */
  const rebuild = (it: SudokuItem, cells: number[]): SudokuItem => {
    const verdict = verifySudokuItem(cells)
    return verdict.ok
      ? { id: it.id, puzzle: verdict.puzzle, solution: verdict.solution, givens: verdict.puzzle.filter((v) => v !== 0).length }
      : { ...it, puzzle: cells.slice(0, total), givens: cells.filter((v) => v !== 0).length }
  }
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        {en
          ? `Fill the ${SUDOKU_SIZE}×${SUDOKU_SIZE} grid (1-${SUDOKU_SIZE}; leave blanks empty). The solution is found IN CODE and its UNIQUENESS is proven; a grid with several solutions is rejected. No per-item voiceover is produced for this template.`
          : `${SUDOKU_SIZE}×${SUDOKU_SIZE} ızgarayı doldurun (1-${SUDOKU_SIZE}; boş hücreyi boş bırakın). Çözüm KODDA bulunur ve TEKLİĞİ kanıtlanır; birden çok çözümü olan ızgara reddedilir. Bu şablonda öğe başına seslendirme üretilmez.`}
      </p>
      {items.map((k, ki) => {
        const verdict = verifySudokuItem(k.puzzle, k.solution.length ? k.solution : null)
        const cells = Array.from({ length: total }, (_, i) => k.puzzle[i] ?? 0)
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Grid ${ki + 1}` : `Izgara ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={cells.join('')} answer={verdict.solution.join('')} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${SUDOKU_SIZE}, 44px)`, gap: 4 }}>
              {cells.map((v, ci) => (
                <input
                  key={ci}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  style={{ width: 44, textAlign: 'center', fontWeight: 700, padding: '6px 0' }}
                  value={v ? String(v) : ''}
                  onChange={(e) => {
                    const digit = Number(String(e.target.value).replace(/[^1-4]/g, '').slice(0, 1))
                    const next = cells.slice()
                    next[ci] = Number.isFinite(digit) ? digit : 0
                    patchItems(items.map((x) => (x.id === k.id ? rebuild(x, next) : x)))
                  }}
                />
              ))}
            </div>
            {verdict.ok ? (
              <p className="hint" style={{ margin: '6px 0 0' }}>
                {en ? `Unique solution proven · ${verdict.puzzle.filter((v) => v !== 0).length} givens · ` : `Tek çözüm kanıtlandı · ${verdict.puzzle.filter((v) => v !== 0).length} ipucu · `}
                {verdict.solution.join(' ')}
              </p>
            ) : (
              <p className="hint" style={{ color: '#E6392E', margin: '6px 0 0' }}>
                {verdict.reason || (en ? 'Invalid grid.' : 'Geçersiz ızgara.')}
              </p>
            )}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => {
          const base = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1]
          const puzzle = base.map((v, i) => (i % 3 === 0 ? v : 0))
          addItem({ id: uid(), puzzle, solution: base, givens: puzzle.filter((v) => v !== 0).length } as unknown as SudokuItem)
        }}
      >
        {en ? `+ Add Grid (max ${max})` : `+ Izgara Ekle (max ${max})`}
      </button>
    </>
  )
}

const MapEditor: React.FC = () => {
  const { content, max, patchTitle, patchItem, removeItem, addItem } = useItemEditor<never, MapItem>('map')
  const items = (content as unknown as { items: MapItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  const difficulty = useStudio((s) => s.difficulty)
  const clueCount = useStudio((s) => clampCountryClues(s.settings.render.countryClues))
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        {en
          ? 'Enter an ISO code (or country name). The silhouette is drawn from bundled map data (world-atlas ISC + Natural Earth, public domain) — no internet. Clues come from the same facts table as Guess the Country and never leak the name.'
          : 'ISO kodu (veya ülke adı) girin. Siluet paketteki harita verisinden çizilir (world-atlas ISC + Natural Earth, kamu malı) — internet gerekmez. İpuçları Ülkeyi Bil ile aynı olgu tablosundan gelir ve adı asla sızdırmaz.'}
      </p>
      {items.map((k, ki) => {
        const resolved = resolveCountry(k.code)
        const name = en ? k.countryEn || resolved?.countryEn || '' : k.country || resolved?.country || ''
        const hasShape = hasMapShape(k.code)
        const coverage = hasShape ? mapShapeCoverage(k.code) : 0
        const playable = hasShape && coverage >= MAP_MIN_COVERAGE
        const clues = resolved
          ? countryCluesFor({ code: k.code, country: k.country, countryEn: k.countryEn }, difficulty, en ? 'en' : 'tr', clueCount)
          : []
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Country ${ki + 1}` : `Ülke ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={k.code} answer={name} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="text"
                placeholder={en ? 'CODE (tr, jp…)' : 'KOD (tr, jp…)'}
                style={{ width: 90, textTransform: 'lowercase' }}
                value={k.code}
                onChange={(e) => {
                  const code = e.target.value.trim().toLowerCase().slice(0, 2)
                  const hit = resolveCountry(code)
                  patchItem(k.id, { code, country: hit?.country ?? k.country, countryEn: hit?.countryEn ?? k.countryEn })
                }}
              />
              <input type="text" placeholder={en ? 'Country (TR)' : 'Ülke adı (TR)'} style={{ flex: 1 }} value={k.country} onChange={(e) => patchItem(k.id, { country: e.target.value })} />
              <input type="text" placeholder="Country (EN)" style={{ flex: 1 }} value={k.countryEn} onChange={(e) => patchItem(k.id, { countryEn: e.target.value })} />
            </div>
            <div className="row" style={{ marginTop: 6, alignItems: 'center', gap: 10 }}>
              {playable ? (
                <svg width={72} height={54} viewBox="0 0 72 54" style={{ background: '#fff', border: '1px solid #d9d5c8' }}>
                  <path d={mapShapeSvgPath(k.code, 64, 46, 4)} transform="translate(0 0)" fill="#1E1E1E" fillRule="evenodd" />
                </svg>
              ) : (
                <p className="hint" style={{ color: '#E6392E', margin: 0 }}>
                  {!resolved
                    ? en
                      ? `"${k.code}" is not in the bundled country list.`
                      : `"${k.code}" paket ülke listesinde yok.`
                    : !hasShape
                      ? en
                        ? 'No silhouette data for this country.'
                        : 'Bu ülke için siluet verisi yok.'
                      : en
                        ? 'Silhouette too thin to recognise on screen.'
                        : 'Siluet ekranda tanınmayacak kadar ince.'}
                </p>
              )}
              <span className="key-count">
                {en ? `fill ${(coverage * 100).toFixed(0)}%` : `doluluk %${(coverage * 100).toFixed(0)}`}
              </span>
            </div>
            {clues.length ? (
              <p className="hint" style={{ margin: '6px 0 0' }}>
                {en ? 'Clues (automatic, bundled facts table): ' : 'İpuçları (otomatik, paketteki olgu tablosu): '}
                {clues.map((c) => c.text).join(' · ')}
              </p>
            ) : null}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() => {
          const pick = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)]
          addItem({ id: uid(), code: pick.code, country: pick.country, countryEn: pick.countryEn } as unknown as MapItem)
        }}
      >
        {en ? `+ Add Country (max ${max})` : `+ Ülke Ekle (max ${max})`}
      </button>
    </>
  )
}

const FalseOneEditor: React.FC = () => {
  const { content, max, patchTitle, patchItems, removeItem, addItem } = useItemEditor<never, FalseOneItem>('falseone')
  const items = (content as unknown as { items: FalseOneItem[] }).items
  const en = useStudio((s) => s.settings.language) === 'en'
  const LETTERS = ['A', 'B', 'C']
  /** İfadeler/indeks/düzeltme değişince TÜM denetimleri KODDA çalıştır. */
  const rebuild = (it: FalseOneItem, next: { statements?: string[]; falseIndex?: number; correction?: string }): FalseOneItem => {
    const statements = (next.statements ?? it.statements) as [string, string, string]
    const verdict = verifyFalseOneItem(statements, next.falseIndex ?? it.falseIndex, next.correction ?? it.correction, { id: it.id })
    return verdict.ok && verdict.item ? verdict.item : { ...it, statements, falseIndex: next.falseIndex ?? it.falseIndex, correction: next.correction ?? it.correction }
  }
  return (
    <>
      <IntroFields />
      <label className="label">{en ? 'Title' : 'Başlık'}</label>
      <input type="text" value={(content as unknown as { title: string }).title} onChange={(e) => patchTitle(e.target.value)} />
      <p className="hint">
        {en
          ? `Exactly ${FALSE_ONE_STATEMENT_COUNT} short statements (max ${FALSE_ONE_MAX_WORDS} words each) and a one-sentence correction. Year/date claims and banned topics (politics, religion, medical advice, gambling, war crimes, discrimination) are rejected in code. The correction is on screen only — it is never voiced.`
          : `Tam ${FALSE_ONE_STATEMENT_COUNT} kısa ifade (her biri en çok ${FALSE_ONE_MAX_WORDS} kelime) ve tek cümlelik düzeltme. Yıl/tarih iddiaları ile yasaklı konular (siyaset, din, sağlık tavsiyesi, kumar, savaş suçu, ayrımcılık) kodda reddedilir. Düzeltme yalnızca ekrandadır — seslendirilmez.`}
      </p>
      {items.map((k, ki) => {
        const verdict = verifyFalseOneItem(k.statements, k.falseIndex, k.correction, { id: k.id })
        return (
          <div className="q-item" key={k.id}>
            <div className="head">
              <span className="num">{en ? `Set ${ki + 1}` : `Set ${ki + 1}`}</span>
              <ItemFlags id={k.id} text={k.statements.join(' / ')} answer={k.statements[k.falseIndex] ?? ''} />
              <div style={{ flex: 1 }} />
              <button className="btn small" disabled={items.length <= 1} onClick={() => removeItem(k.id)}>
                {en ? 'Delete' : 'Sil'}
              </button>
            </div>
            {k.statements.map((text, si) => (
              <div className="row" key={si} style={{ gap: 6, marginTop: si === 0 ? 0 : 6, alignItems: 'center' }}>
                <button
                  className={`btn tiny ${k.falseIndex === si ? 'primary' : 'ghost'}`}
                  title={en ? 'Mark this one as FALSE' : 'Bunu YANLIŞ olarak işaretle'}
                  onClick={() => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { falseIndex: si }) : x)))}
                >
                  {LETTERS[si]}
                </button>
                <input
                  type="text"
                  placeholder={en ? `Statement ${LETTERS[si]} (max ${FALSE_ONE_MAX_WORDS} words)` : `${LETTERS[si]} ifadesi (en çok ${FALSE_ONE_MAX_WORDS} kelime)`}
                  style={{ flex: 1 }}
                  value={text}
                  onChange={(e) =>
                    patchItems(
                      items.map((x) =>
                        x.id === k.id ? rebuild(x, { statements: x.statements.map((y, yi) => (yi === si ? e.target.value : y)) }) : x
                      )
                    )
                  }
                />
                <span className="key-count" style={{ minWidth: 34, textAlign: 'right' }}>
                  {String(text).trim().split(/\s+/).filter(Boolean).length}
                </span>
              </div>
            ))}
            <input
              type="text"
              style={{ marginTop: 6 }}
              placeholder={en ? 'Correction (one sentence, on screen only)' : 'Düzeltme (tek cümle, yalnızca ekranda)'}
              value={k.correction}
              onChange={(e) => patchItems(items.map((x) => (x.id === k.id ? rebuild(x, { correction: e.target.value }) : x)))}
            />
            {verdict.ok ? (
              <p className="hint" style={{ margin: '4px 0 0' }}>
                {en ? `False: ${LETTERS[k.falseIndex]} — verified in code.` : `Yanlış: ${LETTERS[k.falseIndex]} — kodda doğrulandı.`}
              </p>
            ) : (
              <p className="hint" style={{ color: '#E6392E', margin: '4px 0 0' }}>
                {verdict.reason || (en ? 'Rejected by the safety checks.' : 'Güvenlik denetiminden geçmedi.')}
              </p>
            )}
          </div>
        )
      })}
      <button
        className="btn block"
        disabled={items.length >= max}
        onClick={() =>
          addItem({
            id: uid(),
            question: '',
            statements: [
              en ? 'Honey never spoils.' : 'Bal bozulmaz.',
              en ? 'Bananas are berries.' : 'Muz bir meyvedir.',
              en ? 'Carrots are fruit.' : 'Havuç bir meyvedir.'
            ],
            falseIndex: 2,
            correction: en ? 'Carrots are a vegetable, not a fruit.' : 'Havuç sebzedir; meyve değildir.'
          } as unknown as FalseOneItem)
        }
      >
        {en ? `+ Add Set (max ${max})` : `+ Set Ekle (max ${max})`}
      </button>
    </>
  )
}
