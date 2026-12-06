/**
 * v1.0.7 — BİLGİ ÇARKI (Passaparola) PART 1 / PART 2 BÖLME.
 *
 * Uzun çark videoları (~3 dk) tek Short/Reel için fazladır. Tur (harf) dizisi
 * iki DENGELİ yarıya bölünür:
 *   - Tek sayıda tur → ilk yarı bir fazla alır (örn. 7 → 4 + 3).
 *   - Her parça BAĞIMSIZ bir videodur: kendi intro/outro zamanlaması, kendi
 *     ses/SFX hizası (audio anahtarları yeni indekslere birebir remap edilir).
 *   - Part 1'in kapanışı "tam son" değil, Part 2'ye köprüdür: outro sunucu
 *     klibi taşınmaz ve kapanış rozeti "DEVAMI PART 2'DE" moduna geçer.
 *   - Part 2'nin kapanışı tam kapanıştır (outro sesi + NE KADAR BİLDİN?).
 *
 * Deterministik ve saftır: girdi içeriği değiştirmez, yeni nesne döndürür.
 */
import type { PassaparolaProjectContent, SyncedAudio } from './types'
import { CONCEPT_AUDIO_KEY } from './concept'

/** Bölme anlamlı mı? (en az 2 tur gerekir) */
export function canSplitPassaparola(content: PassaparolaProjectContent | null | undefined): boolean {
  return Array.isArray(content?.rounds) && (content?.rounds?.length ?? 0) >= 2
}

/** Part 1'in tur sayısı (tek sayıda turda ilk yarı bir fazla alır). */
export function part1RoundCount(total: number): number {
  return Math.ceil(total / 2)
}

/**
 * İçeriğin `part` (1|2) parçasını döndürür. Audio haritası yeni tur
 * indekslerine remap edilir:
 *   - Part 1: p1..pk aynen kalır; 'p1-cta' kalır; 'outro' DÜŞER (köprü kapanış).
 *   - Part 2: p{k+1}..p{n} → p1..p{n-k}; orijinal 'p1-cta' yeni 'p1-cta' olur
 *     (beğen&takip anonsu her iki parçada da ilk turda çalar); 'outro' kalır.
 */
export function splitPassaparola(content: PassaparolaProjectContent, part: 1 | 2): PassaparolaProjectContent {
  const rounds = Array.isArray(content?.rounds) ? content.rounds : []
  const base: PassaparolaProjectContent = { ...content, rounds }
  if (!canSplitPassaparola(base)) {
    // Bölünecek kadar tur yok → tek video (rozet yine de işaretlenebilir)
    return { ...base, partLabel: part === 2 ? 'PART 2' : 'PART 1', partNext: false }
  }
  const n = rounds.length
  const k = part1RoundCount(n)
  const audio: Record<string, SyncedAudio> = { ...(content.audio ?? {}) }

  if (part === 1) {
    const partAudio: Record<string, SyncedAudio> = {}
    for (let i = 0; i < k; i++) {
      const q = audio[`p${i + 1}-question`]
      const a = audio[`p${i + 1}-answer`]
      if (q) partAudio[`p${i + 1}-question`] = q
      if (a) partAudio[`p${i + 1}-answer`] = a
    }
    if (audio['p1-cta']) partAudio['p1-cta'] = audio['p1-cta']
    // v1.5.5: KAVRAM ŞERİDİ klibi — her parçanın KENDİ giriş kartı vardır, bu
    // yüzden klip her iki parçaya da aynen taşınır (giriş süresi parçada da uzar).
    if (audio[CONCEPT_AUDIO_KEY]) partAudio[CONCEPT_AUDIO_KEY] = audio[CONCEPT_AUDIO_KEY]
    // 'outro' BİLEREK taşınmaz: Part 1 kapanışı Part 2'ye köprüdür.
    // v1.5.3: köprü KONUŞMASI artık seslendiriliyor — 'outro-part2' klibi
    // parçanın 'outro' anahtarına eşlenir (genel splitContent ile aynı kural).
    // Ekrandaki "Devamı Part 2'de! …" yazısıyla BİREBİR aynı metin okunur,
    // kapanış kartının süresi konuşma bitene kadar (+0.4 sn) uzar.
    if (audio['outro-part2']) partAudio['outro'] = audio['outro-part2']
    return {
      ...base,
      rounds: rounds.slice(0, k),
      partLabel: 'PART 1',
      partNext: true,
      audio: partAudio
    }
  }

  const partAudio: Record<string, SyncedAudio> = {}
  for (let i = k; i < n; i++) {
    const j = i - k + 1
    const q = audio[`p${i + 1}-question`]
    const a = audio[`p${i + 1}-answer`]
    if (q) partAudio[`p${j}-question`] = q
    if (a) partAudio[`p${j}-answer`] = a
  }
  if (audio['p1-cta']) partAudio['p1-cta'] = audio['p1-cta']
  // v1.5.5: kavram şeridi klibi Part 2'nin giriş kartında da çalar
  if (audio[CONCEPT_AUDIO_KEY]) partAudio[CONCEPT_AUDIO_KEY] = audio[CONCEPT_AUDIO_KEY]
  if (audio['outro']) partAudio['outro'] = audio['outro']
  return {
    ...base,
    rounds: rounds.slice(k),
    partLabel: 'PART 2',
    partNext: false,
    audio: partAudio
  }
}
