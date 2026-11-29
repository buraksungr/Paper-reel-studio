import { ipcMain } from 'electron'
import type { SettingsStore } from '../store'
import type { AnyProjectContent, GenerateContentResult, GenerateContentRequest } from '@shared/types'
import { normalizeAnswer } from '@shared/puzzle'

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta'

/* ------------------------------------------------------------------ */
/* Promptlar                                                           */
/* ------------------------------------------------------------------ */

function quizPrompt(topic: string, count: number): string {
  return `Sen bir Türkçe içerik yazarısın. Instagram Reels için ÇOKTAN SEÇMELİ bilgi yarışması hazırlıyorsun.

Konu/kategori: "${topic}"
Soru sayısı: ${count}

Kurallar:
- Sorular ve şıklar TÜRKÇE olmalı, Türkçe karakterler (ç, ğ, ı, İ, ö, ş, ü) doğru kullanılmalı.
- Her sorunun tam olarak 4 şıkkı olmalı ve yalnızca 1 tanesi doğru olmalı.
- Sorular kısa (en fazla 90 karakter), şıklar çok kısa (en fazla 22 karakter) olmalı. Reels ekranına sığmalı.
- Zorluk: genel kültür, eğlenceli, merak uyandırıcı. Kesin ve doğrulanabilir bilgiler.
- "title": BAŞLIK olarak büyük harfle, en fazla 20 karakter (örn. "KAHVE BİLGİSİ").
- Şıklar birbirinden farklı olmalı, doğru şık rastgele konumda olmalı.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "questions": [
    { "question": "Soru metni?", "options": [{"text":"Şık A","correct":true},{"text":"Şık B","correct":false},{"text":"Şık C","correct":false},{"text":"Şık D","correct":false}], "explanation": "Cevap: Şık A" }
  ]
}`
}

function crosswordPrompt(topic: string, count: number): string {
  return `Sen bir Türkçe bulmaca editörüsün. Instagram Reels için KARE BULMACA (crossword) hazırlıyorsun.

Konu/kategori: "${topic}"
Kelime sayısı: ${count} (yaklaşık yarısı yatay, yarısı dikey)

Kurallar:
- Cevaplar TÜRKÇE, TEK KELİME, büyük harf ve yalnızca harflerden oluşmalı (boşluk, tire yok). Türkçe karakterler kullanılabilir (ç, ğ, ı, İ, ö, ş, ü).
- Her cevap 4 ile 8 harf arasında olmalı.
- İpucu metinleri Türkçe, kısa (en fazla 70 karakter), cevabı doğrudan söylemeden tanımlamalı.
- Kelimeler birbiriyle KESİŞMELİ olacak şekilde aynı temadan seçilmeli (ortak harfler çok olsun).
- "title": BÜYÜK HARF, en fazla 18 karakter (örn. "KAHVE KÖŞESİ").
- direction alanı "across" (yatay) veya "down" (dikey) olmalı.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "cols": 9,
  "rows": 9,
  "clues": [
    { "id": "c1", "direction": "across", "clue": "İpucu metni", "answer": "CEVAP" }
  ]
}`
}

function duelPrompt(topic: string, count: number): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için "HANGİSİ DAHA?" ikili düello yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Düello sayısı: ${count}

Kurallar:
- Her düelloda iki seçenek ve sayısal bir karşılaştırma olur (miktar, yıl, süre, uzunluk vb.).
- "compare": "higher" ise BÜYÜK değer kazanır, "lower" ise KÜÇÜK değer kazanır.
- "value" alanı kesin sayı (yıl için negatif kullanılabilir, örn. MÖ 2700 => -2700).
- "display" alanında videoda görünecek kısa gösterim: "95 mg", "12 kg", "MS 850", "MÖ 2700" gibi (en fazla 12 karakter).
- Etiketler en fazla 26 karakter, soru en fazla 70 karakter, Türkçe.
- "title": BÜYÜK HARF, en fazla 20 karakter.
- Bilgiler doğrulanabilir ve genel kültür düzeyinde olmalı.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "question": "Hangisinde daha fazla ...?", "compare": "higher",
      "a": { "label": "Seçenek A", "value": 63, "display": "63 mg" },
      "b": { "label": "Seçenek B", "value": 95, "display": "95 mg" } }
  ]
}`
}

function orderPrompt(topic: string, count: number): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için KRONOLOJİK / BÜYÜKLÜK SIRALAMA yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Sıralama turu sayısı: ${count}

Kurallar:
- Her turda TAM 4 öğe olur; kullanıcı karışık görür, video doğru sırayı açar.
- "rank": 1..4 doğru sıra (1 = en eski / en küçük, bağlama göre prompt'ta belirt).
- "display": sağda açılacak kısa değer: yıl ("1938"), miktar ("12 kg") vb. (en fazla 12 karakter).
- "label" en fazla 30 karakter, "prompt" en fazla 70 karakter, Türkçe.
- "entries" dizisini KARIŞIK sırada ver (rank sırasıyla verme!).
- "title": BÜYÜK HARF, en fazla 20 karakter.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "prompt": "Eskiden yeniye sırala", "entries": [
        { "label": "Öğe", "display": "1908", "rank": 2 } ] }
  ]
}`
}

function shellPrompt(topic: string, _count: number): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için "BARDAKTA TOP" dikkat yarışı hazırlıyorsun.

Konu/kategori: "${topic}"

Kurallar:
- TAM 3 tur üret: 1. tur yavaş (speed "slow", swaps 3), 2. tur orta (speed "medium", swaps 5), final hızlı (speed "fast", swaps 8).
- "label": tur etiketi, BÜYÜK HARF (örn. "1. TUR — YAVAŞ").
- "seed": her tur için 1..999 arasında farklı bir tam sayı (karıştırma koreografisini belirler).
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "TOP HANGİ BARDAKTA?").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "rounds": [
    { "label": "1. TUR — YAVAŞ", "speed": "slow", "swaps": 3, "seed": 7 }
  ]
}`
}

function cluePrompt(topic: string, count: number): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için "GAZETE KUPÜRÜ: ÜNLÜYÜ TANI" yarışı hazırlıyorsun.

Konu/kategori: "${topic}" (örn. "Türk sineması", "dünya müzik ikonları")
Kişi sayısı: ${count}

Kurallar:
- Her öğe iyi bilinen bir ünlü (Türk veya dünya) olmalı; konu ile uyumlu.
- "hint": TEK SATIR, en fazla 80 karakter, adı söylemeden tanıtan ipucu.
- "name": AD SOYAD büyük harfle (en fazla 30 karakter).
- "effect": "halftone" | "pixel" | "zoom" — öğeler arasında çeşitlendir.
- "photo" alanını BOŞ string bırak (fotoğrafı kullanıcı yükleyecek).
- "title": BÜYÜK HARF, en fazla 18 karakter (örn. "ÜNLÜYÜ TANI").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "hint": "Tek satırlık ipucu", "name": "AD SOYAD", "effect": "halftone", "photo": "" }
  ]
}`
}

/* ------------------------------------------------------------------ */
/* Gemini çağrısı                                                      */
/* ------------------------------------------------------------------ */

interface GeminiPart {
  text?: string
}
interface GeminiCandidate {
  content?: { parts?: GeminiPart[] }
  finishReason?: string
}

async function callGemini(apiKey: string, model: string, prompt: string): Promise<string> {
  const url = `${API_ROOT}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.85,
      topP: 0.95,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json'
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' }
    ]
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const json = (await res.json().catch(() => null)) as
    | { candidates?: GeminiCandidate[]; error?: { message?: string; status?: string } }
    | null
  if (!res.ok) {
    const message = json?.error?.message ?? `HTTP ${res.status}`
    if (res.status === 400 && /API key not valid/i.test(message)) {
      throw new Error('API anahtarı geçersiz. Ayarlar panelinden Google AI Studio anahtarınızı kontrol edin.')
    }
    if (res.status === 403) {
      throw new Error(`Erişim reddedildi (403). ${message}`)
    }
    if (res.status === 429) {
      throw new Error('Kota aşıldı (429). Bir süre bekleyip tekrar deneyin.')
    }
    throw new Error(`Gemini hatası: ${message}`)
  }
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text.trim()) {
    throw new Error('Gemini boş yanıt döndü. Konuyu değiştirip tekrar deneyin.')
  }
  return text
}

/* ------------------------------------------------------------------ */
/* JSON ayıklama & doğrulama                                           */
/* ------------------------------------------------------------------ */

export function extractJson(raw: string): unknown {
  const trimmed = raw.trim()
  const candidates: string[] = []
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) candidates.push(fenced[1])
  candidates.push(trimmed)
  const firstBrace = trimmed.indexOf('{')
  const lastBrace = trimmed.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace) candidates.push(trimmed.slice(firstBrace, lastBrace + 1))
  for (const c of candidates) {
    try {
      return JSON.parse(c)
    } catch {
      /* sıradaki adaya geç */
    }
  }
  throw new Error('Yanıt geçerli JSON değil. Tekrar deneyin.')
}

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

function normalizeQuiz(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; questions?: unknown }
  const questions = Array.isArray(src.questions) ? src.questions : []
  const normalized = questions
    .map((q, i) => {
      const item = q as { question?: unknown; options?: unknown; explanation?: unknown }
      const rawOptions = Array.isArray(item.options) ? item.options : []
      const options = rawOptions
        .map((o) => {
          if (typeof o === 'string') return { text: o.trim(), correct: false }
          const obj2 = o as { text?: unknown; correct?: unknown }
          return { text: asString(obj2.text).trim(), correct: Boolean(obj2.correct) }
        })
        .filter((o) => o.text.length > 0)
      // Tam olarak bir doğru cevap garantile
      let correctIdx = options.findIndex((o) => o.correct)
      if (correctIdx < 0) correctIdx = 0
      options.forEach((o, idx) => (o.correct = idx === correctIdx))
      return {
        id: `q${i + 1}`,
        question: asString(item.question).trim(),
        options,
        explanation: asString(item.explanation).trim()
      }
    })
    .filter((q) => q.question.length > 0 && q.options.length >= 2)

  return {
    title: asString(src.title, 'BİLGİ YARIŞMASI').trim().toUpperCase(),
    questions: normalized
  }
}

function normalizeCrossword(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; cols?: unknown; rows?: unknown; clues?: unknown }
  const clues = Array.isArray(src.clues) ? src.clues : []
  const normalized = clues
    .map((c, i) => {
      const item = c as { id?: unknown; direction?: unknown; clue?: unknown; answer?: unknown }
      const direction = item.direction === 'down' ? 'down' : 'across'
      return {
        id: asString(item.id, `c${i + 1}`).trim() || `c${i + 1}`,
        direction: direction as 'across' | 'down',
        number: 0,
        clue: asString(item.clue).trim(),
        answer: normalizeAnswer(asString(item.answer))
      }
    })
    .filter((c) => c.answer.length >= 2 && c.clue.length > 0)

  return {
    title: asString(src.title, 'KARE BULMACA').trim().toUpperCase(),
    cols: Number(src.cols) || 9,
    rows: Number(src.rows) || 9,
    clues: normalized
  }
}

function normalizeDuel(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; items?: unknown }
  const items = (Array.isArray(src.items) ? src.items : [])
    .map((it, i) => {
      const item = it as { question?: unknown; compare?: unknown; a?: unknown; b?: unknown }
      const side = (v: unknown, fallback: string) => {
        const o = (v ?? {}) as { label?: unknown; value?: unknown; display?: unknown }
        return {
          label: asString(o.label, fallback).trim(),
          value: Number(o.value) || 0,
          display: asString(o.display, String(Number(o.value) || 0)).trim()
        }
      }
      return {
        id: `d${i + 1}`,
        question: asString(item.question).trim(),
        compare: item.compare === 'lower' ? ('lower' as const) : ('higher' as const),
        a: side(item.a, 'A'),
        b: side(item.b, 'B')
      }
    })
    .filter((it) => it.question.length > 0 && it.a.label.length > 0 && it.b.label.length > 0)
  return { title: asString(src.title, 'HANGİSİ DAHA?').trim().toUpperCase(), items }
}

function normalizeOrder(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; items?: unknown }
  const items = (Array.isArray(src.items) ? src.items : [])
    .map((it, i) => {
      const item = it as { prompt?: unknown; entries?: unknown }
      const entries = (Array.isArray(item.entries) ? item.entries : [])
        .map((e, j) => {
          const o = e as { label?: unknown; display?: unknown; rank?: unknown }
          return {
            id: `e${i + 1}-${j + 1}`,
            label: asString(o.label).trim(),
            display: asString(o.display).trim(),
            rank: Math.max(1, Math.min(4, Math.round(Number(o.rank) || j + 1)))
          }
        })
        .filter((e) => e.label.length > 0)
      // rank tekilliği garantile
      const seen = new Set<number>()
      for (const e of entries) {
        while (seen.has(e.rank)) e.rank = (e.rank % 4) + 1
        seen.add(e.rank)
      }
      return { id: `o${i + 1}`, prompt: asString(item.prompt).trim(), entries }
    })
    .filter((it) => it.prompt.length > 0 && it.entries.length === 4)
  return { title: asString(src.title, 'KRONOLOJİK SIRALA').trim().toUpperCase(), items }
}

function normalizeShell(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; rounds?: unknown }
  const speeds: Array<'slow' | 'medium' | 'fast'> = ['slow', 'medium', 'fast']
  const rounds = (Array.isArray(src.rounds) ? src.rounds : [])
    .slice(0, 3)
    .map((r, i) => {
      const o = r as { label?: unknown; speed?: unknown; swaps?: unknown; seed?: unknown }
      const speed = speeds.includes(o.speed as 'slow') ? (o.speed as 'slow' | 'medium' | 'fast') : speeds[i] ?? 'medium'
      return {
        id: `r${i + 1}`,
        label: asString(o.label, `${i + 1}. TUR`).trim().toUpperCase(),
        speed,
        swaps: Math.max(1, Math.min(12, Math.round(Number(o.swaps) || 3 + i * 2))),
        seed: Math.max(1, Math.min(99999, Math.round(Number(o.seed) || (i + 1) * 17)))
      }
    })
  const fallback = [
    { id: 'r1', label: '1. TUR — YAVAŞ', speed: 'slow' as const, swaps: 3, seed: 7 },
    { id: 'r2', label: '2. TUR — ORTA', speed: 'medium' as const, swaps: 5, seed: 21 },
    { id: 'r3', label: 'FİNAL — ÇOK HIZLI', speed: 'fast' as const, swaps: 8, seed: 42 }
  ]
  return { title: asString(src.title, 'TOP HANGİ BARDAKTA?').trim().toUpperCase(), rounds: rounds.length ? rounds : fallback }
}

function normalizeClue(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; items?: unknown }
  const effects: Array<'halftone' | 'pixel' | 'zoom'> = ['halftone', 'pixel', 'zoom']
  const items = (Array.isArray(src.items) ? src.items : [])
    .map((it, i) => {
      const o = it as { hint?: unknown; name?: unknown; effect?: unknown; photo?: unknown }
      return {
        id: `k${i + 1}`,
        hint: asString(o.hint).trim(),
        name: asString(o.name).trim().toUpperCase(),
        effect: effects.includes(o.effect as 'halftone') ? (o.effect as 'halftone' | 'pixel' | 'zoom') : effects[i % 3],
        photo: asString(o.photo, '')
      }
    })
    .filter((it) => it.hint.length > 0 && it.name.length > 0)
  return { title: asString(src.title, 'ÜNLÜYÜ TANI').trim().toUpperCase(), items }
}

export function registerContentHandlers(store: SettingsStore) {
  ipcMain.handle('content:generate', async (_e, req: GenerateContentRequest): Promise<GenerateContentResult> => {
    const settings = store.get()
    if (!settings.apiKey) {
      return { ok: false, error: 'Google AI Studio API anahtarı kayıtlı değil. Ayarlar → API Anahtarı bölümünden ekleyin.' }
    }
    const count = Math.max(1, Math.min(12, Math.round(req.count || 5)))
    const topic = (req.topic || '').trim() || 'genel kültür'
    const prompts: Record<string, (t: string, c: number) => string> = {
      quiz: quizPrompt,
      crossword: crosswordPrompt,
      duel: duelPrompt,
      order: orderPrompt,
      shell: shellPrompt,
      clue: cluePrompt
    }
    const prompt = (prompts[req.template] ?? quizPrompt)(topic, count)
    try {
      const raw = await callGemini(settings.apiKey, settings.geminiModel || 'gemini-2.5-flash', prompt)
      const parsed = extractJson(raw)
      const normalizers: Record<string, (o: unknown) => AnyProjectContent> = {
        quiz: normalizeQuiz,
        crossword: normalizeCrossword,
        duel: normalizeDuel,
        order: normalizeOrder,
        shell: normalizeShell,
        clue: normalizeClue
      }
      const content = (normalizers[req.template] ?? normalizeQuiz)(parsed)
      const asRec = content as unknown as Record<string, unknown>
      const len = (key: string) => (Array.isArray(asRec[key]) ? (asRec[key] as unknown[]).length : 0)
      const minLen: Record<string, [string, number]> = {
        quiz: ['questions', 1],
        crossword: ['clues', 3],
        duel: ['items', 1],
        order: ['items', 1],
        shell: ['rounds', 1],
        clue: ['items', 1]
      }
      const [key, min] = minLen[req.template] ?? ['questions', 1]
      if (len(key) < min) {
        return { ok: false, error: 'Model yeterli içerik üretemedi. Konuyu değiştirip tekrar deneyin.', raw }
      }
      return { ok: true, content, raw }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('content:hasKey', () => Boolean(store.get().apiKey))
}
