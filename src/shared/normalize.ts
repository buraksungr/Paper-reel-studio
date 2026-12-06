/**
 * İçerik normalizasyonu: eski localStorage kayıtları, bozuk IPC yükleri veya
 * eksik Gemini yanıtları bileşenlere ASLA ham halde ulaşmaz. Her şablon için
 * varsayılan şemayla birleştirilmiş, dizileri garantili bir içerik döner.
 */
import { asArray, asNumber, asObject, asRecord, asString, sanitizeRender } from './safe'
import { sfxChoiceFor, type SfxCategory } from './sfx'
import { balanceDuelSides } from './duelBalance'
import { validateDuelItems } from './duelValidation'
import { PROVIDER_IDS } from './providers'
import { normalizeAnagramItem, trUpperWord } from './anagram'
import { normalizeMatchItem, MATCH_PAIRS } from './matching'
import { canonicalExpression, evaluateExpression, isValidMathResult, spokenForExpression } from './mathGen'
import { resolveCountry, COUNTRY_BY_CODE } from './flags'
import { effectLabelKey } from './clueEffects'
import { normalizeSequenceItem } from './sequence'
import { normalizeRankItem } from './rank'
import { normalizeWordleItem } from './wordle'
import { normalizeSudokuItem } from './sudoku'
import { normalizeMapItem } from './mapGame'
import { normalizeFalseOneItem } from './falseOne'
import { TEMPLATE_META } from './templateMeta'
import type { ProviderId, RoutingMode } from './providers'
import type {
  AppSettings,
  Difficulty,
  ArrowDirection,
  ArrowwordProjectContent,
  ClueEffect,
  LetterRule,
  PassaparolaProjectContent,
  ShellSpeed,
  ClueProjectContent,
  CrosswordProjectContent,
  DuelProjectContent,
  IntroMeta,
  OrderProjectContent,
  QuizProjectContent,
  RenderSettings,
  ShellProjectContent,
  SyncedAudio,
  TemplateId,
  MythVerdict,
  ProverbProjectContent,
  MythProjectContent,
  OddProjectContent,
  MathProjectContent,
  AnagramProjectContent,
  MatchProjectContent,
  FlagProjectContent,
  OddItem,
  ProverbItem,
  MathItem,
  MythItem,
  FlagItem,
  SequenceProjectContent,
  SequenceItem,
  RankProjectContent,
  RankItem,
  WordleProjectContent,
  WordleItem,
  SudokuProjectContent,
  SudokuItem,
  MapProjectContent,
  MapItem,
  FalseOneProjectContent,
  FalseOneItem
} from './types'

const audioMap = (raw: unknown): Record<string, SyncedAudio> => {
  const rec = asRecord(raw)
  const out: Record<string, SyncedAudio> = {}
  for (const [k, v] of Object.entries(rec)) {
    const a = asRecord(v)
    out[k] = {
      // v1.0.3: 'outro' (kapanış sunucu anonsu) da geçerli bir klip türüdür
      // v1.5.5: 'concept' (giriş kartındaki kavram şeridi anonsu)
      kind:
        a.kind === 'answer'
          ? 'answer'
          : a.kind === 'cta'
            ? 'cta'
            : a.kind === 'outro'
              ? 'outro'
              : a.kind === 'concept'
                ? 'concept'
                : 'question',
      file: asString(a.file),
      durationSeconds: asNumber(a.durationSeconds, 0)
    }
  }
  return out
}

/**
 * v1.0.5: Giriş kartı (Konu & Zorluk) alanları — normalizasyonda KORUNUR.
 * Boş konu yazılmaz (video başlığa düşer); geçersiz zorluk yok sayılır.
 */
const introMeta = (raw: unknown): IntroMeta => {
  const c = asRecord(raw)
  const out: IntroMeta = {}
  const topic = asString(c.introTopic, '').trim()
  if (topic) out.introTopic = topic.slice(0, 80)
  const d = asString(c.introDifficulty, '')
  if (d === 'easy' || d === 'medium' || d === 'hard' || d === 'ultra') out.introDifficulty = d
  // v1.0.6: AI'nin temizlenmiş konu/başlık alanları — displayTopic introTopic'i besler
  const dt = asString(c.displayTopic, '').trim()
  if (dt) {
    out.displayTopic = dt.slice(0, 80)
    if (!out.introTopic) out.introTopic = out.displayTopic
  }
  const dTitle = asString(c.displayTitle, '').trim()
  if (dTitle) out.displayTitle = dTitle.slice(0, 60)
  // v1.4.0: parça meta alanları normalize'de KORUNUR (splitContent üretir)
  const pIdx = Number(c.partIndex)
  const pCnt = Number(c.partCount)
  if (Number.isFinite(pIdx) && pIdx >= 1 && pIdx <= 10) out.partIndex = Math.round(pIdx)
  if (Number.isFinite(pCnt) && pCnt >= 1 && pCnt <= 10) out.partCount = Math.round(pCnt)
  const pLabel = asString(c.partLabel, '').trim()
  if (pLabel) out.partLabel = pLabel.slice(0, 24)
  if (c.partNext === true) out.partNext = true
  return out
}

/**
 * v1.0.6: yerel/çevrimdışı şablonlar için TEMEL başlık düzeni + boşluk
 * normalizasyonu (AI yokken intro kartı ham girdi yerine temiz halini gösterir).
 */
export function titleCaseTopic(raw: string): string {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  const small = new Set(['ve', 'ile', 'için', 'de', 'da', 'ki', 'mi', 'mı', 'mu', 'mü', 'the', 'of', 'and', 'for', 'in', 'a', 'an', 'to'])
  const words = s.split(' ')
  return words
    .map((w, idx) => {
      const low = w.toLocaleLowerCase('tr')
      if (idx > 0 && small.has(low)) return low
      return w.charAt(0).toLocaleUpperCase('tr') + w.slice(1).toLocaleLowerCase('tr')
    })
    .join(' ')
}

const SFX_CATS: SfxCategory[] = ['intro', 'transition', 'countdown', 'cta', 'reveal', 'outro']

/** v1.0.6: kayıtlı SFX paketi seçimlerini doğrular (katalog dışı değerler düşer). */
function sanitizeSfxChoices(raw: unknown): Partial<Record<SfxCategory, string>> {
  const r = asRecord(raw)
  const out: Partial<Record<SfxCategory, string>> = {}
  for (const cat of SFX_CATS) {
    const f = sfxChoiceFor(cat, { [cat]: asString(r[cat], '') })
    if (f) out[cat] = f
  }
  return out
}

/** Eski/eksik şemalı ayar kayıtlarını varsayılanlarla birleştirir. */
export function sanitizeSettings(raw: unknown, defaults: AppSettings): AppSettings {
  const r = asRecord(raw)
  const theme = asRecord(r.theme)
  const voice = asRecord(r.voice)
  const render = sanitizeRender({ ...asRecord(defaults.render), ...asRecord(r.render) })
  const next: AppSettings = {
    apiKey: asString(r.apiKey, defaults.apiKey),
    geminiModel: asString(r.geminiModel, defaults.geminiModel),
    language: r.language === 'en' ? 'en' : 'tr',
    channelTr: asString(r.channelTr, defaults.channelTr),
    channelEn: asString(r.channelEn, defaults.channelEn),
    lastExportDir: typeof r.lastExportDir === 'string' ? r.lastExportDir : defaults.lastExportDir,
    theme: { ...defaults.theme, ...theme } as AppSettings['theme'],
    render,
    voice: {
      ...defaults.voice,
      ...voice,
      // v1.0.5: "Sadece SFX" modu — bozuk kayıtlarda asla true'ya yapışmaz
      sfxOnly: voice.sfxOnly === true,
      // v1.5.5: kavram şeridi seslendirmesi — bozuk kayıtlarda asla kapanmaz
      conceptVoice: voice.conceptVoice !== false,
      // v1.0.6: SFX ses paketi seçimleri — yalnızca katalogdaki geçerli dosyalar kalır
      sfxChoices: sanitizeSfxChoices(voice.sfxChoices)
    } as AppSettings['voice'],
    // v1.1.0: Nesne Taşıma Modu kaymaları — sayısal olmayan/taşkın değerler atılır
    layoutOffsets: sanitizeLayoutOffsets(r.layoutOffsets),
    layoutSnap: r.layoutSnap !== false,
    // v1.2.0: çoklu sağlayıcı kimlikleri + yönlendirme modu (bozuk kayıtlarda
    // bilinmeyen sağlayıcı/modeller düşer, anahtarlar kırpılır)
    groqKey: asString(r.groqKey, defaults.groqKey ?? ''),
    openrouterKey: asString(r.openrouterKey, defaults.openrouterKey ?? ''),
    cloudflareKey: asString(r.cloudflareKey, defaults.cloudflareKey ?? ''),
    cloudflareAccountId: asString(r.cloudflareAccountId, defaults.cloudflareAccountId ?? ''),
    providerModels: sanitizeProviderModels(r.providerModels),
    routing: sanitizeRouting(r.routing)
  }
  return next
}

/** v1.2.0: yönlendirme modu — geçersiz değerlerde güvenli düşüş. */
export function sanitizeRouting(raw: unknown): RoutingMode | undefined {
  if (raw === 'random' || raw === 'fallback') return raw
  if (raw === 'gemini' || raw === 'groq' || raw === 'openrouter' || raw === 'cloudflare') return raw
  return undefined
}

/** v1.2.0: model ezme haritası — yalnızca bilinen sağlayıcılar, kırpılmış metin. */
export function sanitizeProviderModels(raw: unknown): Partial<Record<ProviderId, string>> | undefined {
  const r = asRecord(raw)
  const out: Partial<Record<ProviderId, string>> = {}
  for (const id of PROVIDER_IDS) {
    const v = r[id]
    if (typeof v === 'string' && v.trim()) out[id] = v.trim().slice(0, 120)
  }
  return Object.keys(out).length ? out : undefined
}

/**
 * v1.1.0: kaydırma haritasını güvenle daraltır — yalnızca sonlu sayısal
 * (x, y) çiftleri kalır; sahne dışına taşabilecek aşırı değerler kırpılır.
 */
export function sanitizeLayoutOffsets(raw: unknown): Record<string, Record<string, { x: number; y: number }>> {
  const out: Record<string, Record<string, { x: number; y: number }>> = {}
  const root = asRecord(raw)
  for (const [tpl, map] of Object.entries(root)) {
    const items = asRecord(map)
    const clean: Record<string, { x: number; y: number }> = {}
    for (const [id, pos] of Object.entries(items)) {
      const p = asRecord(pos)
      const x = Number(p.x)
      const y = Number(p.y)
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue
      clean[id] = { x: Math.max(-540, Math.min(540, Math.round(x))), y: Math.max(-960, Math.min(960, Math.round(y))) }
    }
    if (Object.keys(clean).length) out[tpl] = clean
  }
  return out
}

export function normalizeQuizContent(raw: unknown): QuizProjectContent {
  const c = asRecord(raw)
  return {
    title: asString(c.title, 'YARIŞMA'),
    questions: asArray<Record<string, unknown>>(c.questions)
      .map((qRaw) => {
        const q = asRecord(qRaw)
        const options = asArray<Record<string, unknown>>(q.options).map((o) => ({
          text: asString(asRecord(o).text, 'Şık'),
          correct: Boolean(asRecord(o).correct)
        }))
        return {
          id: asString(q.id, `q-${Math.random().toString(36).slice(2, 8)}`),
          question: asString(q.question, 'Soru?'),
          explanation: typeof q.explanation === 'string' ? q.explanation : undefined,
          options: options.length >= 2 ? options : [{ text: 'Şık 1' }, { text: 'Şık 2', correct: true }]
        }
      })
      .slice(0, 8),
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

export function normalizeCrosswordContent(raw: unknown): CrosswordProjectContent {
  const c = asRecord(raw)
  return {
    title: asString(c.title, 'KARE BULMACA'),
    cols: asNumber(c.cols, 9),
    rows: asNumber(c.rows, 9),
    clues: asArray<Record<string, unknown>>(c.clues)
      .map((k) => ({
        id: asString(k.id, `c-${Math.random().toString(36).slice(2, 8)}`),
        direction: k.direction === 'down' ? ('down' as const) : ('across' as const),
        number: asNumber(k.number, 0),
        clue: asString(k.clue, 'İpucu'),
        answer: asString(k.answer, 'CEVAP').toUpperCase()
      }))
      .slice(0, 12),
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

export function normalizeDuelContent(raw: unknown): DuelProjectContent {
  const c = asRecord(raw)
  const side = (v: unknown, label: string) => {
    const s = asRecord(v)
    return {
      label: asString(s.label, label),
      value: asNumber(s.value, 0),
      display: asString(s.display, String(asNumber(s.value, 0)))
    }
  }
  const base: DuelProjectContent = {
    title: asString(c.title, 'DÜELLO'),
    items: asArray<Record<string, unknown>>(c.items)
      .map((d) => ({
        id: asString(d.id, `d-${Math.random().toString(36).slice(2, 8)}`),
        question: asString(d.question, 'Hangisi büyük?'),
        compare: d.compare === 'lower' ? ('lower' as const) : ('higher' as const),
        a: side(d.a, 'A'),
        b: side(d.b, 'B')
      }))
      .slice(0, 6),
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
  // v1.0.7: soru/kural/değer çapraz doğrulaması — çelişkili kural onarılır,
  // kazananı belirsiz (eşit değer) turlar DÜŞER; sonra v1.0.6 A/B dengesi.
  const validated = validateDuelItems(base.items)
  return { ...base, items: balanceDuelSides(validated.items) }
}

export function normalizeOrderContent(raw: unknown): OrderProjectContent {
  const c = asRecord(raw)
  return {
    title: asString(c.title, 'SIRALAMA'),
    items: asArray<Record<string, unknown>>(c.items)
      .map((o) => ({
        id: asString(o.id, `o-${Math.random().toString(36).slice(2, 8)}`),
        prompt: asString(o.prompt, 'Sırala'),
        entries: asArray<Record<string, unknown>>(o.entries)
          .map((e, ei) => ({
            id: asString(e.id, `e-${Math.random().toString(36).slice(2, 8)}`),
            label: asString(e.label, `Öğe ${ei + 1}`),
            display: asString(e.display, String(ei + 1)),
            rank: Math.max(1, Math.min(4, asNumber(e.rank, ei + 1)))
          }))
          .slice(0, 4)
      }))
      .slice(0, 4),
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

export function normalizeShellContent(raw: unknown): ShellProjectContent {
  const c = asRecord(raw)
  const rounds = asArray<Record<string, unknown>>(c.rounds)
    .map((r, i) => ({
      id: asString(r.id, `r-${Math.random().toString(36).slice(2, 8)}`),
      label: asString(r.label, `${i + 1}. TUR`),
      speed: (r.speed === 'slow' || r.speed === 'fast' ? r.speed : 'medium') as ShellSpeed,
      swaps: Math.max(1, Math.min(12, asNumber(r.swaps, 4))),
      seed: Math.max(1, Math.min(99999, asNumber(r.seed, 1234)))
    }))
    .slice(0, 3)
  return {
    title: asString(c.title, 'TOP HANGİ BARDAKTA?'),
    rounds: rounds.length ? rounds : [{ id: 'r-1', label: '1. TUR', speed: 'medium', swaps: 4, seed: 1234 }],
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

export function normalizeClueContent(raw: unknown): ClueProjectContent {
  const c = asRecord(raw)
  return {
    title: asString(c.title, 'ÜNLÜYÜ TANI'),
    items: asArray<Record<string, unknown>>(c.items)
      .map((k) => ({
        id: asString(k.id, `k-${Math.random().toString(36).slice(2, 8)}`),
        hint: asString(k.hint, 'İpucu'),
        name: asString(k.name, 'AD SOYAD').toUpperCase(),
        effect: (k.effect === 'pixel' || k.effect === 'zoom' ? k.effect : 'halftone') as ClueEffect,
        photo: asString(k.photo)
      }))
      .slice(0, 5),
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

export function normalizeArrowwordContent(raw: unknown): ArrowwordProjectContent {
  const c = asRecord(raw)
  const entries = asArray<Record<string, unknown>>(c.entries)
    .map((e, i) => {
      const dirRaw = asString(e.direction, 'right')
      const direction: ArrowDirection =
        dirRaw === 'down' || dirRaw === 'left' || dirRaw === 'up' ? (dirRaw as ArrowDirection) : 'right'
      return {
        id: asString(e.id, `a${i + 1}`) || `a${i + 1}`,
        clue: asString(e.clue, 'İpucu'),
        answer: asString(e.answer, 'CEVAP').toUpperCase(),
        direction
      }
    })
    .filter((e) => e.answer.length >= 2 && e.clue.length > 0)
    .slice(0, 10)
  return {
    title: asString(c.title, 'ÇENGEL BULMACA'),
    dateline: asString(c.dateline, ''),
    photo: asString(c.photo, ''),
    photoEntryId: asString(c.photoEntryId, ''),
    // v1.0.5: "Fotoğraf Kullan" — varsayılan açık; false ise boş çerçeve YOK
    photoEnabled: c.photoEnabled !== false,
    entries,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

export function normalizePassaparolaContent(raw: unknown): PassaparolaProjectContent {
  const c = asRecord(raw)
  const rounds = asArray<Record<string, unknown>>(c.rounds)
    .map((r, i) => ({
      id: asString(r.id, `p${i + 1}`) || `p${i + 1}`,
      letter: asString(r.letter, 'A').toUpperCase().slice(0, 2),
      // v1.1.1: kural tek seçenek — harfle başlar
      rule: 'starts' as LetterRule,
      clue: asString(r.clue, 'Tanım'),
      answer: asString(r.answer, 'CEVAP').toUpperCase()
    }))
    .filter((r) => r.letter.length > 0 && r.clue.length > 0 && r.answer.length > 0)
    .slice(0, 28)
  const out: PassaparolaProjectContent = {
    title: asString(c.title, 'BİLGİ ÇARKI'),
    // v1.3.1: wheelSize yalnızca BİLGİ alanı — her zaman tur sayısına eşitlenir.
    // Kök neden fixi: eskiden ayrı bir "Tur Sayısı (4–28)" girdisiydi ve üretim
    // adediyle çakışabiliyordu; artık hiçbir hesap bu alandan beslenmez.
    wheelSize: Math.max(1, Math.min(28, rounds.length || 1)),
    rounds,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
  // v1.0.7: PART bölünmüş çıktı alanları (yalnızca geçerli değerler korunur)
  if (c.partLabel === 'PART 1' || c.partLabel === 'PART 2') out.partLabel = c.partLabel
  if (c.partNext === true) out.partNext = true
  return out
}

/* ------------------------------------------------------------------ */
/* v1.5.0 — yedi yeni şablonun normalizasyonu                           */
/* ------------------------------------------------------------------ */

/** Türkçe-duyarsız küçük harf anahtar (boşluk/noktalama korunur) */
const trLower = (v: string): string => String(v || '').toLocaleLowerCase('tr-TR')

/** Atasözü / Deyim Tamamla: eksik kelime tek kelimedir, "___" bir kez geçer */
export function normalizeProverbContent(raw: unknown): ProverbProjectContent {
  const c = asRecord(raw)
  const items: ProverbItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.proverb.maxCount)) {
    let prompt = String(r.prompt ?? r.text ?? '').replace(/\s+/g, ' ').trim()
    let answer = trUpperWord(String(r.answer ?? '').replace(/\s+/g, ''))
    if (!prompt) continue
    // "___" eksikse cevap kelimesinin geçtiği yeri boşluğa çevir
    if (!prompt.includes('___')) {
      if (answer) {
        const lower = trLower(prompt)
        const needle = trLower(answer)
        const at = lower.indexOf(needle)
        if (at >= 0) prompt = `${prompt.slice(0, at)}___${prompt.slice(at + answer.length)}`
      }
      if (!prompt.includes('___')) {
        // cevap metnin sonunda: "... kelime" → "... ___"
        const words = prompt.split(' ')
        answer = answer || trUpperWord(words[words.length - 1] ?? '')
        words[words.length - 1] = '___'
        prompt = words.join(' ')
      }
    }
    if (!answer) continue
    // eksik kelime TEK kelime olmalı ve boşluk YALNIZCA bir kez geçmeli
    if (/\s/.test(answer)) continue
    if (prompt.split('___').length - 1 !== 1) continue
    if (prompt.length > 110) prompt = prompt.slice(0, 110)
    // cevap başka yerde sızdırılmasın: kelime tekrar geçiyorsa öğe geçersizdir
    if (trLower(prompt).includes(trLower(answer))) continue
    items.push({ id: asString(r.id, `pv-${items.length + 1}-${answer.length}`), prompt, answer, note: asString(r.note, '') || undefined })
  }
  return {
    title: asString(c.title, TEMPLATE_META.proverb.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Mit mi Gerçek mi — karar + zorunlu tek cümle açıklama */
export function normalizeMythContent(raw: unknown): MythProjectContent {
  const c = asRecord(raw)
  const items: MythItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.myth.maxCount)) {
    const claim = String(r.claim ?? r.text ?? r.prompt ?? '').replace(/\s+/g, ' ').trim()
    if (!claim) continue
    const verdict = verdictOf(r.verdict ?? r.answer ?? r.result)
    if (!verdict) continue
    let note = String(r.note ?? r.explanation ?? r.aciklama ?? '').replace(/\s+/g, ' ').trim()
    // açıklama ZORUNLU; en fazla bir cümle (ikinci cümle atılır)
    const sentences = note.split(/(?<=[.!?])\s+/).filter(Boolean)
    if (sentences.length > 1) note = sentences[0]
    if (note.length > 150) note = note.slice(0, 150)
    if (!note) continue
    // açıklama kararla çelişmesin (basit tutarlılık denetimi)
    if (contradicts(note, verdict)) continue
    items.push({ id: asString(r.id, `my-${items.length + 1}-${claim.length}`), claim: claim.slice(0, 120), verdict, note })
  }
  return {
    title: asString(c.title, TEMPLATE_META.myth.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

function verdictOf(value: unknown): MythVerdict | null {
  const v = trLower(String(value ?? '').trim())
  if (!v) return null
  if (['gerçek', 'gercek', 'doğru', 'dogru', 'true', 'fact', 'gerçek mi', '1', 'evet'].includes(v)) return 'true'
  if (['mit', 'yanlış', 'yanlis', 'false', 'myth', '0', 'hayır', 'hayir'].includes(v)) return 'myth'
  return null
}

function contradicts(note: string, verdict: MythVerdict): boolean {
  const n = trLower(note)
  const mythWords = ['yanlıştır', 'yanlistir', 'doğru değildir', 'dogru degildir', 'gerçek değildir', 'gercek degildir', 'mit']
  const factWords = ['doğrudur', 'dogrudur', 'gerçektir', 'gercektir', 'kanıtlanmıştır', 'kanitlanmistir']
  const hasMyth = mythWords.some((w) => n.includes(w))
  const hasFact = factWords.some((w) => n.includes(w))
  if (verdict === 'true') return hasMyth && !hasFact
  return hasFact && !hasMyth
}

/** Farklı Olanı Bul — tam 4 kelime, tek doğru cevap, grup adı */
export function normalizeOddContent(raw: unknown): OddProjectContent {
  const c = asRecord(raw)
  const items: OddItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.odd.maxCount)) {
    const rawWords = Array.isArray(r.words)
      ? r.words.map((w) => String(w ?? '').trim()).filter(Boolean)
      : [r.word1, r.word2, r.word3, r.word4, r.kelime1, r.kelime2, r.kelime3, r.kelime4]
          .map((w) => String(w ?? '').trim())
          .filter(Boolean)
    if (rawWords.length !== 4) continue
    const words = rawWords.map((w) => w.replace(/\s+/g, ' ').slice(0, 22))
    // kelimeler birbirinden farklı olmalı (belirsizlik yaratmasın)
    if (new Set(words.map((w) => trLower(w))).size !== 4) continue
    // "Farklı Olan" sütunu kelime ya da 1–4 numarası olabilir
    const oddRaw = r.oddIndex ?? r.odd ?? r.farkli ?? r.farklı ?? r.answer
    let oddIndex = Number(oddRaw)
    if (!Number.isInteger(oddIndex) || oddIndex < 0) {
      const byName = words.findIndex((w) => trLower(w) === trLower(String(oddRaw ?? '')))
      const byOneBased = Number(oddRaw)
      oddIndex = byName >= 0 ? byName : Number.isInteger(byOneBased) && byOneBased >= 1 && byOneBased <= 4 ? byOneBased - 1 : -1
    } else if (oddIndex === 4) {
      oddIndex = 3
    }
    if (oddIndex < 0 || oddIndex > 3) continue
    const group = String(r.group ?? r.grup ?? r.groupName ?? '').trim().slice(0, 24)
    if (!group) continue
    items.push({
      id: asString(r.id, `od-${items.length + 1}-${group.length}`),
      words: words as [string, string, string, string],
      oddIndex,
      group
    })
  }
  return {
    title: asString(c.title, TEMPLATE_META.odd.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Hızlı İşlem — sonuç her zaman kodda YENİDEN hesaplanır ve doğrulanır */
export function normalizeMathContent(raw: unknown): MathProjectContent {
  const c = asRecord(raw)
  const items: MathItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.math.maxCount)) {
    const expression = String(r.expression ?? r.text ?? r.islem ?? r.işlem ?? '')
    const computed = evaluateExpression(expression)
    if (!isValidMathResult(computed)) continue
    const canon = canonicalExpression(expression)
    items.push({
      id: asString(r.id, `mt-${items.length + 1}-${computed}`),
      expression: `${canon} = ?`,
      answer: computed,
      // okunuş her zaman koddan üretilir (TTS doğru Türkçe sayı okur)
      spoken: spokenForExpression(canon)
    })
  }
  return {
    title: asString(c.title, TEMPLATE_META.math.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Karışık Harfler — 4–8 harf, karışık dizilim asla kelimenin kendisi değil */
export function normalizeAnagramContent(raw: unknown): AnagramProjectContent {
  const c = asRecord(raw)
  const items = asArray<Record<string, unknown>>(c.items)
    .slice(0, TEMPLATE_META.anagram.maxCount)
    .map((r, i) => normalizeAnagramItem(r, i))
    .filter((r): r is NonNullable<typeof r> => r !== null)
  return {
    title: asString(c.title, TEMPLATE_META.anagram.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Eşleştir — 4 çift (1 set = 1 soru), sağ sütun sabit noktasız karışık */
export function normalizeMatchContent(raw: unknown): MatchProjectContent {
  const c = asRecord(raw)
  const items = asArray<Record<string, unknown>>(c.items)
    .slice(0, TEMPLATE_META.match.maxCount)
    .map((r, i) => normalizeMatchItem(r, i))
    .filter((r): r is NonNullable<typeof r> => r !== null)
  return {
    title: asString(c.title, TEMPLATE_META.match.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Ülkeyi Bil — ülke adı/kodu katalogdan doğrulanır (resmî ülke bayrakları) */
export function normalizeFlagContent(raw: unknown): FlagProjectContent {
  const c = asRecord(raw)
  const items: FlagItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.flag.maxCount)) {
    const codeRaw = trLower(String(r.code ?? r.kod ?? r.countryCode ?? '').trim()).replace(/[^a-z-]/g, '')
    const nameRaw = String(r.country ?? r.ulke ?? r.ülke ?? r.name ?? '').trim()
    const entry = (codeRaw && COUNTRY_BY_CODE[codeRaw]) || resolveCountry(nameRaw) || resolveCountry(codeRaw)
    if (!entry) continue
    const effect = effectLabelKey(r.effect)
    items.push({
      id: asString(r.id, `fl-${items.length + 1}-${entry.code}`),
      code: entry.code,
      country: entry.country,
      countryEn: entry.countryEn,
      effect
    })
  }
  // aynı ülke bir içerikte iki kez çıkamaz
  const seen = new Set<string>()
  const unique = items.filter((it) => (seen.has(it.code) ? false : (seen.add(it.code), true)))
  return {
    title: asString(c.title, TEMPLATE_META.flag.titleTr).toLocaleUpperCase('tr-TR'),
    items: unique,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/* ------------------------------------------------------------------ */
/* v1.6.0 — altı yeni şablon (hepsi YEREL üretim; doğrulama kodda)      */
/* ------------------------------------------------------------------ */

/**
 * Sıradaki Sayı — dizinin devamı KODDA hesaplanır; birden fazla farklı devam
 * öngören (belirsiz) dizi düşer.
 */
export function normalizeSequenceContent(raw: unknown): SequenceProjectContent {
  const c = asRecord(raw)
  const items: SequenceItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.sequence.maxCount)) {
    const item = normalizeSequenceItem(r, items.length)
    if (!item) continue
    items.push(item)
  }
  return {
    title: asString(c.title, TEMPLATE_META.sequence.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/**
 * Büyükten Küçüğe Sırala — sıra KODDA hesaplanır (dosyadaki `rank` yok
 * sayılır); yakın beraberlikler düşer.
 */
export function normalizeRankContent(raw: unknown): RankProjectContent {
  const c = asRecord(raw)
  const items: RankItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.rank.maxCount)) {
    const item = normalizeRankItem(r, items.length)
    if (!item) continue
    items.push(item)
  }
  return {
    title: asString(c.title, TEMPLATE_META.rank.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/**
 * Kelime Tahmini — kutu renkleri KODDA hesaplanır ve tahminler cevabı gömülü
 * hazne içinde TEK ANLAMLI belirlemiyorsa öğe düşer.
 */
export function normalizeWordleContent(raw: unknown): WordleProjectContent {
  const c = asRecord(raw)
  const items: WordleItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.wordle.maxCount)) {
    const item = normalizeWordleItem(r, items.length)
    if (!item) continue
    items.push(item)
  }
  return {
    title: asString(c.title, TEMPLATE_META.wordle.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/**
 * Mini Sudoku — çözümün TEK olduğu kanıtlanmayan bulmaca düşer; çözüm her
 * zaman kodda hesaplanır (dosyadaki çözüme güvenilmez).
 */
export function normalizeSudokuContent(raw: unknown): SudokuProjectContent {
  const c = asRecord(raw)
  const items: SudokuItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.sudoku.maxCount)) {
    const item = normalizeSudokuItem(r, items.length)
    if (!item) continue
    items.push(item)
  }
  return {
    title: asString(c.title, TEMPLATE_META.sudoku.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Harita Tanı — silueti olmayan/çok ince ülke düşer; aynı ülke tekrar etmez. */
export function normalizeMapContent(raw: unknown): MapProjectContent {
  const c = asRecord(raw)
  const items: MapItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.map.maxCount)) {
    const item = normalizeMapItem(r, items.length)
    if (!item) continue
    items.push(item)
  }
  const seen = new Set<string>()
  const unique = items.filter((it) => (seen.has(it.code) ? false : (seen.add(it.code), true)))
  return {
    title: asString(c.title, TEMPLATE_META.map.titleTr).toLocaleUpperCase('tr-TR'),
    items: unique,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/**
 * Yanlış Hangisi? — tam 3 ifade, ≤10 kelime, yasaklı konu yok; yanlışın
 * indeksi doğrulanır, uymayan öğe düşer.
 */
export function normalizeFalseOneContent(raw: unknown): FalseOneProjectContent {
  const c = asRecord(raw)
  const items: FalseOneItem[] = []
  for (const r of asArray<Record<string, unknown>>(c.items).slice(0, TEMPLATE_META.falseone.maxCount)) {
    const item = normalizeFalseOneItem(r, items.length)
    if (!item) continue
    items.push(item)
  }
  return {
    title: asString(c.title, TEMPLATE_META.falseone.titleTr).toLocaleUpperCase('tr-TR'),
    items,
    ...introMeta(c),
    audio: audioMap(c.audio)
  }
}

/** Şablona göre içerik normalizasyonu — tüm giriş noktalarında kullanılır. */
export function normalizeContent(template: TemplateId, raw: unknown): never {
  switch (template) {
    case 'quiz':
      return normalizeQuizContent(raw) as never
    case 'crossword':
      return normalizeCrosswordContent(raw) as never
    case 'duel':
      return normalizeDuelContent(raw) as never
    case 'order':
      return normalizeOrderContent(raw) as never
    case 'shell':
      return normalizeShellContent(raw) as never
    case 'arrowword':
      return normalizeArrowwordContent(raw) as never
    case 'passaparola':
      return normalizePassaparolaContent(raw) as never
    case 'clue':
      return normalizeClueContent(raw) as never
    // v1.5.0: yedi yeni şablon
    case 'proverb':
      return normalizeProverbContent(raw) as never
    case 'myth':
      return normalizeMythContent(raw) as never
    case 'odd':
      return normalizeOddContent(raw) as never
    case 'math':
      return normalizeMathContent(raw) as never
    case 'anagram':
      return normalizeAnagramContent(raw) as never
    case 'match':
      return normalizeMatchContent(raw) as never
    case 'flag':
      return normalizeFlagContent(raw) as never
    // v1.6.0: altı yeni şablon
    case 'sequence':
      return normalizeSequenceContent(raw) as never
    case 'rank':
      return normalizeRankContent(raw) as never
    case 'wordle':
      return normalizeWordleContent(raw) as never
    case 'sudoku':
      return normalizeSudokuContent(raw) as never
    case 'map':
      return normalizeMapContent(raw) as never
    case 'falseone':
      return normalizeFalseOneContent(raw) as never
    default:
      return normalizeClueContent(raw) as never
  }
}

/** Nesne doğrulama yardımcısı (editörler için) */
export { asObject }
