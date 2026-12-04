/**
 * v1.1.1 doğrulama kapısı (tam tuval karartma/doku + kesin "harfle başlar"):
 *   1) sanitizeRounds: 'contains' girdisi bile 'starts' üretir; çark harfi
 *      DAİMA cevabın ilk harfinden türetilir (Türkçe Ç/Ş/İ/Ö/Ü ve Ğ→G dahil),
 *      uyuşmayan atama OTOMATİK düzeltilir, çakışan harfte tur düşer.
 *   2) Kod tabanında 'contains' kuralı KALMADI (tip, sanitizer, prompt
 *      normalizeri, video dalı, editör seçici).
 *   3) CTA karartması ve giriş kartı dokusu TAM TUVAL: STAGE iç ölçeğini
 *      tersine çeviren FULL_CANVAS_TRANSFORM katmanlarda kullanılır —
 *      kart çevresinde açık bant / doku kopması oluşmaz.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v111.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}

const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)

/* ---------- 1) kesin "harfle başlar" + otomatik harf düzeltme ---------- */
{
  // Gemini/editör yanlış harf atamış olsa bile harf cevaptan türetilir
  const fixed = M.sanitizeRounds(
    { rounds: [{ id: 'p1', letter: 'G', rule: 'contains', clue: 'Efsane kaleci Rüştü Reçber soyadı', answer: 'RECEP' }] },
    'tr'
  )
  ok(fixed.length === 1 && fixed[0].letter === 'R' && fixed[0].rule === 'starts', `yanlış harf otomatik düzeltilir (G→R): ${JSON.stringify(fixed)}`)

  // Türkçe harfler: çilek → Ç (tr-TR büyütme), değirmen → D (Ğ değil)
  const tr = M.sanitizeRounds(
    { rounds: [{ id: 'p1', letter: 'C', rule: 'starts', clue: 'Kırmızı meyve', answer: 'çilek' }, { id: 'p2', letter: 'X', rule: 'contains', clue: 'Öğütücü', answer: 'değirmen' }] },
    'tr'
  )
  ok(tr[0]?.letter === 'Ç', `Türkçe Ç korunur: ${tr[0]?.letter}`)
  ok(tr[1]?.letter === 'D', `Ğ harfi çark harfi olmaz (DEĞİRMEN→D): ${tr[1]?.letter}`)
  ok(tr.every((r) => r.rule === 'starts' && r.answer.startsWith(r.letter)), 'her tur starts ve cevap harfiyle başlar')

  // Aynı ilk harf iki kez kullanılmaz → ikinci tur düşer
  const dup = M.sanitizeRounds(
    { rounds: [{ id: 'p1', letter: 'K', rule: 'starts', clue: 'içecek', answer: 'KAHVE' }, { id: 'p2', letter: 'K', rule: 'starts', clue: 'tatlı', answer: 'KEK' }] },
    'tr'
  )
  ok(dup.length === 1, `çakışan harfte tur düşer (${dup.length} tur)`)

  // ruleLabel: eski 'contains' değeri bile starts etiketi üretir
  ok(M.ruleLabel({ letter: 'B', rule: 'contains' }, 'tr') === 'B harfiyle başlar', 'ruleLabel TR tek kural')
  ok(M.ruleLabel({ letter: 'B', rule: 'contains' }, 'en') === 'Starts with B', 'ruleLabel EN tek kural')
}

/* ---------- 2) kod tabanında contains kuralı kalmadı ---------- */
{
  const types = read('src/shared/types.ts')
  ok(/export type LetterRule = 'starts'/.test(types) && !/'starts' \| 'contains'/.test(types), 'LetterRule tek değer')
  ok(!/=== 'contains'/.test(read('src/shared/passaparola.ts')), 'passaparola.ts contains dalı yok')
  const gem = read('src/main/services/gemini.ts')
  ok(!/o\.rule === 'contains'/.test(gem) && !/'contains' as const/.test(gem), 'gemini normalizeri contains üretmez')
  ok(!/rule === 'contains'/.test(read('src/video/PassaparolaVideo.tsx')), 'video contains dalı yok')
  ok(!/value="contains"/.test(read('src/renderer/components/RightPanel.tsx')), 'editörde contains seçeneği yok')
  ok(!/passContains/.test(read('src/shared/i18n.ts')), 'i18n contains etiketleri temiz')
  // promptlar tek kuralı zorlar
  ok(/\\"rule\\": DAİMA \\"starts\\"/.test(gem), 'TR prompt: rule daima starts')
  ok(/cevap MUTLAKA \\"letter\\" harfiyle başlamalı \(Ç Ş İ Ö Ü dahil\)/.test(gem), 'TR prompt: Türkçe harfle başlama zorunlu')
  ok(/MUST BEGIN with its \\"letter\\" \(the ONLY rule is \\"starts\\"\)/.test(gem), 'EN fact-check: starts-only')
}

/* ---------- 3) tam tuval karartma + giriş dokusu ---------- */
{
  const styles = read('src/video/styles.tsx')
  ok(/export const FULL_CANVAS_TRANSFORM = `translateY\(\$\{-STAGE\.offsetY\}px\) scale\(\$\{1 \/ STAGE\.scale\}\)`/.test(styles), 'FULL_CANVAS_TRANSFORM ters dönüşüm tanımı')

  const cta = read('src/video/components/CtaCard.tsx')
  ok(/backgroundColor: 'rgba\(30,30,30,0\.34\)',\s*\n\s*transform: FULL_CANVAS_TRANSFORM/.test(cta), 'CTA karartması tam tuval katmanda')
  ok(!/backgroundColor: 'rgba\(30,30,30,0\.34\)',\s*\n\s*alignItems/.test(cta), 'karartma artık iç sahne dolgusu değil')

  const topic = read('src/video/components/TopicCard.tsx')
  ok(/repeating-linear-gradient\(90deg, rgba\(30,30,30,0\.045\)[\s\S]{0,120}transform: FULL_CANVAS_TRANSFORM/.test(topic), 'giriş kartı dokusu tam tuval')
}

/* ---------- 4) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.4.0' && /APP_VERSION = '1\.4\.0'/.test(ver), 'sürüm 1.4.0')
  ok(/Paper-Reel-Studio-Setup-v1\.4\.0/.test(ver), 'kurulum adı v1.4.0')
}

console.log(fail === 0 ? 'V111 OK — tüm kapılar yeşil' : `V111 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
