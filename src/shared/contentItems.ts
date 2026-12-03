/**
 * v1.2.0 — şablon içeriğindeki "öğre liste" erişimi (pin / geçmiş / dedup için).
 *
 * Her şablonun üretilen öğe listesini tek bir soyutlamayla okur/yazar:
 * quiz.questions, passaparola.rounds, crossword.clues, arrowword.entries,
 * duel.items, order.items, clue.items. Shell yereldir (öğre listesi yok).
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
    default:
      return []
  }
}

/** Öğe listesini yenisiyle değiştirilmiş içerik kopyası döndürür. */
export function withItems(template: TemplateId | string, content: AnyProjectContent, items: AnyRec[]): AnyProjectContent {
  const key =
    template === 'quiz'
      ? 'questions'
      : template === 'passaparola'
        ? 'rounds'
        : template === 'crossword'
          ? 'clues'
          : template === 'arrowword'
            ? 'entries'
            : template === 'clue' || template === 'duel' || template === 'order'
              ? 'items'
              : null
  if (!key) return content
  return { ...(content as unknown as Record<string, unknown>), [key]: items } as unknown as AnyProjectContent
}

/** Öğenin ham liste nesnesi (id eşleşmeli) — compose için gerekli tip geçişi. */
export function rawItems(template: TemplateId | string, content: AnyProjectContent): AnyRec[] {
  const key =
    template === 'quiz'
      ? 'questions'
      : template === 'passaparola'
        ? 'rounds'
        : template === 'crossword'
          ? 'clues'
          : template === 'arrowword'
            ? 'entries'
            : template === 'clue' || template === 'duel' || template === 'order'
              ? 'items'
              : null
  return key ? arr(content, key) : []
}
