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

export function registerContentHandlers(store: SettingsStore) {
  ipcMain.handle('content:generate', async (_e, req: GenerateContentRequest): Promise<GenerateContentResult> => {
    const settings = store.get()
    if (!settings.apiKey) {
      return { ok: false, error: 'Google AI Studio API anahtarı kayıtlı değil. Ayarlar → API Anahtarı bölümünden ekleyin.' }
    }
    const count = Math.max(1, Math.min(12, Math.round(req.count || 5)))
    const topic = (req.topic || '').trim() || 'genel kültür'
    const prompt = req.template === 'quiz' ? quizPrompt(topic, count) : crosswordPrompt(topic, count)
    try {
      const raw = await callGemini(settings.apiKey, settings.geminiModel || 'gemini-2.5-flash', prompt)
      const parsed = extractJson(raw)
      const content = req.template === 'quiz' ? normalizeQuiz(parsed) : normalizeCrossword(parsed)
      if (req.template === 'quiz' && (content as { questions: unknown[] }).questions.length === 0) {
        return { ok: false, error: 'Model geçerli soru üretemedi. Konuyu değiştirip tekrar deneyin.', raw }
      }
      if (req.template === 'crossword' && (content as { clues: unknown[] }).clues.length < 3) {
        return { ok: false, error: 'Model yeterli kelime üretemedi. Konuyu değiştirip tekrar deneyin.', raw }
      }
      return { ok: true, content, raw }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('content:hasKey', () => Boolean(store.get().apiKey))
}
