/**
 * v1.2.0 — şablon içeriğindeki "öğre liste" erişimi (pin / geçmiş / dedup için).
 *
 * Her şablonun üretilen öğe listesini tek bir soyutlamayla okur/yazar:
 * quiz.questions, passaparola.rounds, crossword.clues, arrowword.entries,
 * duel.items, order.items, clue.items, shell.rounds.
 *
 * v1.5.0: yedi yeni şablonun hepsi `items` alanını kullanır
 * (proverb, myth, odd, math, anagram, match, flag).
 *
 * v1.6.0: altı yeni şablon da `items` alanını kullanır
 * (sequence, rank, wordle, sudoku, map, falseone).
 */
import type { AnyProjectContent, TemplateId } from './types'

export interface GenItem {
  id: string
  /** Karşılaştırma/görüntüleme metni (soru veya ipucu) */
  text: string
  /** Varsa cevap / çözüm metni */
  answer?: string
}

type AnyRec = Record<string, unknown> & { title?: string }

function arr(content: AnyProjectContent, key: string): AnyRec[] {
  const v = (content as unknown as Record<string, unknown>)[key]
  return Array.isArray(v) ? (v as AnyRec[]) : []
}

/** Şablonun öğe listesini GenItem olarak çıkarır. */
export function extractItems(template: TemplateId | string, content: AnyProjectContent | undefined | null): GenItem[] {
  if (!content) return []
  switch (template) {
    case 'quiz':
      // v1.2.1: quiz "cevabı" DOĞRU ŞIKTIR (açıklama değil) — Kullanıldı
      // eşleşmesi ve sızıntı denetimi gerçek cevap üzerinden yapılır
      return arr(content, 'questions').map((q) => {
        const options = Array.isArray((q as { options?: unknown }).options) ? ((q as { options?: unknown }).options as Array<{ text?: unknown; correct?: unknown }>) : []
        const correct = options.find((o) => o?.correct === true)
        return { id: String(q.id ?? ''), text: String(q.question ?? ''), answer: String(correct?.text ?? '') }
      })
    case 'passaparola':
      return arr(content, 'rounds').map((r) => ({ id: String(r.id ?? ''), text: String(r.clue ?? ''), answer: String(r.answer ?? '') }))
    case 'crossword':
      return arr(content, 'clues').map((c) => ({ id: String(c.id ?? ''), text: String(c.clue ?? ''), answer: String(c.answer ?? '') }))
    case 'arrowword':
      return arr(content, 'entries').map((c) => ({ id: String(c.id ?? ''), text: String(c.clue ?? ''), answer: String(c.answer ?? '') }))
    case 'duel':
      return arr(content, 'items').map((d) => ({ id: String(d.id ?? ''), text: String(d.question ?? '') }))
    case 'order':
      return arr(content, 'items').map((o) => ({ id: String(o.id ?? ''), text: String(o.prompt ?? '') }))
    case 'clue':
      return arr(content, 'items').map((k) => ({ id: String(k.id ?? ''), text: String(k.hint ?? ''), answer: String(k.name ?? '') }))
    /* -------- v1.5.0: yedi yeni şablon -------- */
    case 'proverb':
      return arr(content, 'items').map((r) => ({ id: String(r.id ?? ''), text: String(r.prompt ?? ''), answer: String(r.answer ?? '') }))
    case 'myth':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        text: String(r.claim ?? ''),
        // Kullanıldı geçmişi "idde + karar" üzerinden tutulur (aynı idde farklı
        // kararla gelirse ayrı içerik sayılır)
        answer: String(r.verdict ?? '') === 'myth' ? 'Mit' : 'Gerçek'
      }))
    case 'odd':
      return arr(content, 'items').map((r) => {
        const words = Array.isArray(r.words) ? r.words.map((w) => String(w)) : []
        const oddIndex = Math.max(0, Math.min(words.length - 1, Number(r.oddIndex ?? 0)))
        return { id: String(r.id ?? ''), text: words.join(' / '), answer: String(words[oddIndex] ?? '') }
      })
    case 'math':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        text: String(r.expression ?? ''),
        answer: String(r.answer ?? '')
      }))
    case 'anagram':
      return arr(content, 'items').map((r) => ({ id: String(r.id ?? ''), text: String(r.category ?? ''), answer: String(r.word ?? '') }))
    case 'match':
      return arr(content, 'items').map((r) => {
        const pairs = Array.isArray(r.pairs) ? (r.pairs as Array<{ left?: unknown; right?: unknown }>) : []
        return {
          id: String(r.id ?? ''),
          text: `${String(r.category ?? '')}: ${pairs.map((pp) => String(pp.left ?? '')).join(' / ')}`,
          answer: pairs.map((pp) => `${String(pp.left ?? '')}-${String(pp.right ?? '')}`).join(' / ')
        }
      })
    case 'flag':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        // ülke adı hem metin hem cevaptır (Kullanıldı = ülke bazlı tekrar önleme)
        text: String(r.country ?? ''),
        answer: String(r.country ?? '')
      }))
    /* -------- v1.6.0: altı yeni şablon (hepsi yerel üretim) -------- */
    case 'sequence':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        text: Array.isArray(r.numbers) ? (r.numbers as unknown[]).map((n) => String(n)).join(', ') : '',
        answer: String(r.answer ?? '')
      }))
    case 'rank':
      return arr(content, 'items').map((r) => {
        const entries = Array.isArray(r.entries) ? (r.entries as Array<{ label?: unknown }>) : []
        return {
          id: String(r.id ?? ''),
          text: String(r.prompt ?? ''),
          // Kullanıldı geçmişi: yönerge + satır adları (sıra KODDA hesaplanır)
          answer: entries.map((e) => String(e?.label ?? '')).sort().join(' / ')
        }
      })
    case 'wordle':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        text: Array.isArray(r.guesses) ? (r.guesses as Array<{ word?: unknown }>).map((g) => String(g?.word ?? '')).join(' / ') : '',
        answer: String(r.answer ?? '')
      }))
    case 'sudoku':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        text: Array.isArray(r.puzzle) ? (r.puzzle as unknown[]).join('') : '',
        answer: Array.isArray(r.solution) ? (r.solution as unknown[]).join('') : ''
      }))
    case 'map':
      return arr(content, 'items').map((r) => ({
        id: String(r.id ?? ''),
        text: String(r.country ?? ''),
        answer: String(r.country ?? '')
      }))
    case 'falseone':
      return arr(content, 'items').map((r) => {
        const statements = Array.isArray(r.statements) ? (r.statements as unknown[]).map((x) => String(x)) : []
        const index = Math.max(0, Math.min(statements.length - 1, Number(r.falseIndex ?? 0)))
        return {
          id: String(r.id ?? ''),
          text: statements.join(' / '),
          answer: String(statements[index] ?? '')
        }
      })
    default:
      return []
  }
}

/** Öğe listesini yenisiyle değiştirilmiş içerik kopyası döndürür. */
export function withItems(template: TemplateId | string, content: AnyProjectContent, items: AnyRec[]): AnyProjectContent {
  const key = listKeyFor(template)
  if (!key) return content
  return { ...(content as unknown as Record<string, unknown>), [key]: items } as unknown as AnyProjectContent
}

/** Şablon → öğe listesi alanı (v1.6.0: 21 şablonun hepsi, TEK kaynak). */
export function listKeyFor(template: TemplateId | string): string | null {
  switch (template) {
    case 'quiz':
      return 'questions'
    case 'passaparola':
      return 'rounds'
    case 'crossword':
      return 'clues'
    case 'arrowword':
      return 'entries'
    case 'clue':
    case 'duel':
    case 'order':
    // v1.5.0
    case 'proverb':
    case 'myth':
    case 'odd':
    case 'math':
    case 'anagram':
    case 'match':
    case 'flag':
    // v1.6.0
    case 'sequence':
    case 'rank':
    case 'wordle':
    case 'sudoku':
    case 'map':
    case 'falseone':
      return 'items'
    default:
      return null
  }
}

/** Öğenin ham liste nesnesi (id eşleşmeli) — compose için gerekli tip geçişi. */
export function rawItems(template: TemplateId | string, content: AnyProjectContent): AnyRec[] {
  const key = listKeyFor(template)
  return key ? arr(content, key) : []
}
