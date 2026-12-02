/**
 * v1.2.0: ham model yanıtından JSON çıkarma — TÜM sağlayıcılar aynı kapıdan
 * geçer (fenced block, ham metin, ilk-{…son} dilimi adayları).
 */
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
