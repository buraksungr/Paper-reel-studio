/**
 * v1.4.2 doğrulama kapısı:
 *   1) Ünlü Tanı seslendirme akışı: ipucu KONUŞULMAZ (k*-question yok),
 *      başta kısa takip/beğen çağrısı (yalnızca 1. satır), cevapta TAM AD
 *      SOYAD, sonda "Sen kaç tanesini bildin?" + yorum yönlendirmesi (TR/EN).
 *   2) Genel parça bölme (1..10): eşit dağılım (10/3 → 4+3+3, 28/4 → 7×4),
 *      kayıp/tekrar yok, Bilgi Çarkı harf sırası korunur, audio remap,
 *      CTA her parçanın ilk öğesinde (Ünlü Tanı'da YALNIZCA 1. parça),
 *      outro yalnızca SON parçada, köprü rozetleri "BÖLÜM i/N".
 *   3) Bilgi Çarkı 2 parça → v1.0.7 splitPassaparola birebir (geriye uyum).
 *   4) Kaynak bağları: store genel parçalı export + uyarı/indirme, UI seçici
 *      (1–10, mobil dokunmatik), video bileşenlerinde köprü kapanışı.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v116.test.mjs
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

/* ---------- 1) Ünlü Tanı seslendirme akışı ---------- */
for (const lang of ['tr', 'en']) {
  const H = M.hostLines(lang)
  const st = {
    template: 'clue',
    settings: { language: lang },
    quiz: M.SAMPLE_QUIZ, crossword: M.SAMPLE_CROSSWORD, duel: M.SAMPLE_DUEL, order: M.SAMPLE_ORDER,
    shell: M.SAMPLE_SHELL, clue: { ...M.SAMPLE_CLUE, audio: {} }, arrowword: M.SAMPLE_ARROWWORD,
    passaparola: M.SAMPLE_PASSAPAROLA
  }
  const items = M.voiceItemsFor(st)
  ok(items.every((i) => !/-question$/.test(i.key)), `${lang}/clue: ipucu konuşulmaz (question klibi yok)`)
  const ctas = items.filter((i) => i.kind === 'cta')
  ok(ctas.length === 1 && ctas[0].key === 'k1-cta', `${lang}/clue: tek çağrı, video başında (k1-cta)`)
  // v1.6.4: Ünlü Tanı's former short template-specific CTA is replaced by the common localized message.
  ok(ctas[0].text === M.defaultCtaText(lang) && /follow|takip/i.test(ctas[0].text), `${lang}/clue: shared follow/like CTA`, ctas[0].text)
  const ans = items.filter((i) => i.kind === 'answer')
  ok(ans.length === M.SAMPLE_CLUE.items.length, `${lang}/clue: her cevap için bir satır`)
  ok(ans[0].text === `${M.SAMPLE_CLUE.items[0].name}.`, `${lang}/clue: TAM AD SOYAD okunur (giriş cümlesi yok)`, ans[0].text)
  const outro = items[items.length - 1]
  ok(outro.key === 'outro' && outro.text === H.clueOutro, `${lang}/clue: kapanış cümlesi`, outro?.text)
  ok(/kaç tanesini bildin|how many of them did you guess/i.test(H.clueOutro) && /yorum|comment/i.test(H.clueOutro), `${lang}/clue: "Sen kaç tanesini bildin?" + yorum yönlendirmesi`)
  // Sadece SFX: hiçbir konuşma satırı üretilmez
  const sfxOnly = M.voiceItemsFor({ ...st, settings: { language: lang, voice: { sfxOnly: true } } })
  ok(sfxOnly.length === 0, `${lang}/clue: Sadece SFX modunda 0 TTS satırı`)
}

/* ---------- 2) genel parça bölme ---------- */
{
  ok(M.MAX_PARTS === 10, 'MAX_PARTS = 10')
  ok(JSON.stringify(M.chunkSizes(10, 3)) === '[4,3,3]', '10 öğe / 3 parça → 4+3+3')
  ok(JSON.stringify(M.chunkSizes(28, 4)) === '[7,7,7,7]', '28 harf / 4 parça → 7+7+7+7')
  ok(JSON.stringify(M.chunkSizes(7, 2)) === '[4,3]', '7/2 → 4+3 (v1.0.7 ile aynı)')
  ok(M.chunkSizes(3, 10).filter((n) => n > 0).length === 3, 'parça > öğe → boş parça üretilmez (canSplit engeller)')

  // 28 turlu Bilgi Çarkı, 4 parça: harf sırası + kayıp/tekrar yok
  const letters = 'ABCDEFGHIJKLMNOPRSTUVYZÇŞİÖÜ'.split('')
  const rounds = letters.map((l, i) => ({ id: `p${i + 1}`, letter: l, rule: 'starts', clue: `${l} tanımı`, answer: `${l}CEVAP` }))
  const audio = {}
  rounds.forEach((r, i) => {
    audio[`p${i + 1}-question`] = { kind: 'question', file: `q${i + 1}.wav`, durationSeconds: 1.4 }
    audio[`p${i + 1}-answer`] = { kind: 'answer', file: `a${i + 1}.wav`, durationSeconds: 1.1 }
  })
  audio['p1-cta'] = { kind: 'cta', file: 'cta.wav', durationSeconds: 2.2 }
  audio['outro'] = { kind: 'outro', file: 'outro.wav', durationSeconds: 2.6 }
  const pass = { title: 'BİLGİ ÇARKI', wheelSize: 28, rounds, audio }
  const parts4 = M.splitAllParts('passaparola', pass, 4, 'tr')
  ok(Array.isArray(parts4) && parts4.length === 4, '28 tur → 4 parça üretildi')
  const allLetters = parts4.flatMap((p) => p.content.rounds.map((r) => r.letter))
  ok(allLetters.length === 28 && allLetters.join('') === letters.join(''), 'harfler SIRAYLA, kayıpsız, tekrarsız')
  ok(parts4.every((p) => p.content.rounds.length === 7), 'her parça 7 tur')
  ok(parts4[0].content.partLabel === 'BÖLÜM 1/4' && parts4[3].content.partLabel === 'BÖLÜM 4/4', 'rozetler BÖLÜM i/N', parts4[0].content.partLabel)
  ok(parts4.slice(0, 3).every((p) => p.content.partNext === true && p.content.audio['outro'] === undefined), 'ara parçalar köprü: outro yok')
  ok(parts4[3].content.partNext === false && !!parts4[3].content.audio['outro'], 'son parça: outro var')
  ok(parts4.every((p) => !!p.content.audio['p1-cta']), 'CTA her parçanın ilk turuna remap edilir (v1.0.7 kuralı)')
  // audio remap: 3. parçanın p1-answer'ı orijinal p15-answer
  ok(parts4[2].content.audio['p1-answer']?.file === 'a15.wav', 'audio remap p15 → parça3 p1', parts4[2].content.audio['p1-answer']?.file)
  ok(parts4[2].content.rounds[0].letter === 'O', 'parça 3 ilk harf O (14 sonrası)')

  // 10 sorulu quiz, 3 parça → 4+3+3
  const questions = Array.from({ length: 10 }, (_, i) => ({ id: `q${i + 1}`, question: `Soru ${i + 1}`, options: [{ text: 'a', correct: true }, { text: 'b', correct: false }] }))
  const quizAudio = { 'q1-cta': { kind: 'cta', file: 'cta.wav', durationSeconds: 2 }, outro: { kind: 'outro', file: 'o.wav', durationSeconds: 2.4 } }
  questions.forEach((q, i) => {
    quizAudio[`q${i + 1}-question`] = { kind: 'question', file: `qq${i + 1}.wav`, durationSeconds: 1.5 }
    quizAudio[`q${i + 1}-answer`] = { kind: 'answer', file: `qa${i + 1}.wav`, durationSeconds: 1.2 }
  })
  const quiz = { title: 'QUIZ', questions, audio: quizAudio }
  const parts3 = M.splitAllParts('quiz', quiz, 3, 'tr')
  ok(parts3.map((p) => p.itemCount).join('+') === '4+3+3', '10 soru / 3 parça → 4+3+3')
  const allQ = parts3.flatMap((p) => p.content.questions.map((q) => q.question))
  ok(allQ.length === 10 && new Set(allQ).size === 10, 'quiz: kayıp/tekrar yok')
  ok(parts3[1].content.audio['q1-question'].file === 'qq5.wav', 'quiz audio remap q5 → parça2 q1')
  ok(parts3.every((p) => !!p.content.audio['q1-cta']), 'quiz: CTA her parçada (mevcut davranış korunur)')
  ok(parts3[0].content.audio['outro'] === undefined && !!parts3[2].content.audio['outro'], 'quiz: outro yalnız son parçada')
  ok(parts3[0].content.partLabel === 'BÖLÜM 1/3', 'quiz rozet BÖLÜM 1/3')
  const parts3en = M.splitAllParts('quiz', quiz, 3, 'en')
  ok(parts3en[0].content.partLabel === 'PART 1/3', 'EN rozet PART 1/3')

  // Ünlü Tanı: CTA yalnızca 1. parçada
  const clueItems = Array.from({ length: 6 }, (_, i) => ({ id: `k${i + 1}`, hint: `ipucu ${i}`, name: `Ad Soyad ${i}`, effect: 'halftone', photo: '' }))
  const clueAudio = { 'k1-cta': { kind: 'cta', file: 'cta.wav', durationSeconds: 1.8 }, outro: { kind: 'outro', file: 'o.wav', durationSeconds: 2.2 } }
  clueItems.forEach((k, i) => { clueAudio[`k${i + 1}-answer`] = { kind: 'answer', file: `ka${i + 1}.wav`, durationSeconds: 1.3 } })
  const clue = { title: 'ÜNLÜYÜ TANI', items: clueItems, audio: clueAudio }
  const partsC = M.splitAllParts('clue', clue, 3, 'tr')
  ok(!!partsC[0].content.audio['k1-cta'], 'clue: çağrı 1. parçada')
  ok(partsC.slice(1).every((p) => p.content.audio['k1-cta'] === undefined), 'clue: çağrı DİĞER parçalarda YOK')
  ok(!!partsC[2].content.audio['outro'] && partsC[0].content.audio['outro'] === undefined, 'clue: "kaç tanesini bildin" yalnız son parçada')
  ok(partsC.map((p) => p.itemCount).join('+') === '2+2+2', '6 ünlü / 3 parça → 2+2+2')

  // Parça sayısı öğe sayısından büyükse bölme anlamsız + makul değer önerisi
  ok(!M.canSplitContent('clue', clue, 10), '6 öğe / 10 parça → canSplit false')
  ok(M.recommendedPartCount('clue', clue, 10) === 6, 'önerilen parça sayısı 6 (öğe kadar)')
  ok(M.recommendedPartCount('clue', clue, 3) === 3, '3 istenir → 3 kalır')
  ok(M.splitAllParts('clue', clue, 10) === null, 'splitAllParts 10 → null (kayıp olmaz)')
  // partCount = 1 → bölme yok
  const one = M.splitContent('quiz', quiz, 1, 1)
  ok(one.partCount === 1 && one.itemCount === 10 && one.content === quiz, 'parça 1 → içerik birebir (bölünmez)')
}

/* ---------- 3) Bilgi Çarkı 2 parça → v1.0.7 birebir ---------- */
{
  const rounds = Array.from({ length: 7 }, (_, i) => ({ id: `p${i + 1}`, letter: 'ABCDEFG'[i], rule: 'starts', clue: `tanım ${i}`, answer: `CEVAP${i}` }))
  const audio = { 'p1-cta': { kind: 'cta', file: 'cta.wav', durationSeconds: 2 }, outro: { kind: 'outro', file: 'o.wav', durationSeconds: 2.5 } }
  rounds.forEach((r, i) => {
    audio[`p${i + 1}-question`] = { kind: 'question', file: `q${i + 1}.wav`, durationSeconds: 1.4 }
    audio[`p${i + 1}-answer`] = { kind: 'answer', file: `a${i + 1}.wav`, durationSeconds: 1.1 }
  })
  const content = { title: 'BİLGİ ÇARKI', wheelSize: 7, rounds, audio }
  const legacy1 = M.splitPassaparola(content, 1)
  const legacy2 = M.splitPassaparola(content, 2)
  const gen1 = M.splitContent('passaparola', content, 1, 2, 'tr').content
  const gen2 = M.splitContent('passaparola', content, 2, 2, 'tr').content
  ok(JSON.stringify(gen1) === JSON.stringify(legacy1), 'genel parça 1 ≡ splitPassaparola(1)')
  ok(JSON.stringify(gen2) === JSON.stringify(legacy2), 'genel parça 2 ≡ splitPassaparola(2)')
  ok(gen1.partLabel === 'PART 1' && gen2.partLabel === 'PART 2', '2 parçada eski PART 1/PART 2 rozetleri')
  ok(gen1.partNext === true && gen1.audio['outro'] === undefined, 'Part 1 köprü kapanışı korunur')
  ok(gen2.rounds.length === 3 && gen1.rounds.length === 4, '7 tur → 4+3 (tek sayıda ilk yarı fazla)')
}

/* ---------- 4) kaynak bağları (store/UI/video) ---------- */
{
  const st = read('src/renderer/store.ts')
  ok(/partCount: number/.test(st) && /previewPart: number/.test(st), 'store: partCount + previewPart alanları')
  ok(/setPartCount: \(parts\)/.test(st) && /recommendedPartCount/.test(st), 'store: parça sayısı > öğe → uyarı + indirgeme')
  ok(/canSplitContent\(state\.template, whole, wantParts\)/.test(st), 'startExport: genel parçalı "Tümünü dışa aktar" döngüsü')
  ok(/Part\$\{part\}of\$\{wantParts\}/.test(st.replace(/`/g, '')) || /-Part\$\{part\}of\$\{wantParts\}/.test(st), 'dosya adları sıralı: -Part{i}of{N}')
  ok(/Bölüm \$\{part\}\/\$\{wantParts\} hazırlanıyor/.test(st.replace(/`/g, '')) || /hazırlanıyor/.test(st), 'her parça için ilerleme mesajı')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/Parça Sayısı \(1–10\)/.test(rp) && /max=\{10\}/.test(rp), 'UI: Parça Sayısı (1–10) girişi')
  ok(/Tümünü Dışa Aktar/.test(rp), 'UI: Tümünü dışa aktar etiketi')
  const pp = read('src/renderer/components/PreviewPanel.tsx')
  ok(/partCount > 1 \?/.test(pp) && /BÖLÜM \$\{p\}/.test(pp.replace(/`/g, '')), 'önizlemede BÖLÜM sekmeleri (1..N)')
  const css = read('src/renderer/styles.css')
  ok(/@media \(max-width: 430px\)/.test(css) && /part-count-input/.test(css) && /min-height: 44px/.test(css), 'mobil 360–430px: seçici görünür + dokunmatik (44px)')
  const cv = read('src/video/ClueVideo.tsx')
  ok(/partLabel=\{content\.partLabel\}/.test(cv), 'ClueVideo: BÖLÜM rozeti TopicCard üzerinde')
  ok(/finish=\{content\.partNext !== true\}/.test(cv) && /partBridgeText/.test(cv), 'ClueVideo: köprü kapanışı (mühür yok, DEVAMI BÖLÜM i/N rozeti)')
  for (const f of ['QuizVideo', 'CrosswordVideo', 'DuelVideo', 'OrderVideo', 'PassaparolaVideo']) {
    const v = read(`src/video/${f}.tsx`)
    ok(/finish=\{content\.partNext !== true\}/.test(v), `${f}: köprü parçada outro mührü çalmaz`)
    ok(/partBridgeText/.test(v) || /partBridgeTop/.test(v), `${f}: DEVAMI BÖLÜM i/N rozeti`)
  }
  const i18n = read('src/shared/i18n.ts')
  ok(/clueCta: defaultCtaText/.test(i18n) && /clueOutro: en/.test(i18n), 'i18n: shared CTA + clueOutro (TR/EN)')
  ok(/partBridgeTop: 'DEVAMI'/.test(i18n) && /partBridgeTop: 'CONTINUES'/.test(i18n) && /partContinueTop: 'DEVAMI'/.test(i18n), 'köprü etiketleri TR+EN (eski partContinue alanı korundu)')
}

/* ---------- 5) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.6.4' && /APP_VERSION = '1\.6\.4'/.test(ver), 'sürüm 1.6.4')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.4/.test(ver), 'kurulum adı v1.6.4')
  ok(M.APP_VERSION === '1.6.4', 'bundle APP_VERSION 1.6.4')
}

console.log(fail === 0 ? 'V116 OK' : `V116 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
