/**
 * v1.0.8 doğrulama kapısı (görsel yerleşim + içerik doğruluğu düzeltmeleri):
 *   1) SÜRE rozeti başlık şeridini kapatmaz (çizginin ALTINA indi).
 *   2) Bilgi Çarkı: çark üst künye çizgisine DEĞMEZ (geometri denklemi),
 *      tanım/kapanış blokları güvenli alanda kalır.
 *   3) Başlık→kutu nefes payı: 8 şablonda ilk içerik bloğu başlık çizgisinden
 *      belirgin biçimde aşağıda; alt durum şeritleri sağ-alt tehlike
 *      bölgesinden uzak ve sola hizalı.
 *   4) Bilgi Çarkı içerik doğruluğu: üretim sonrası ikinci Gemini denetim
 *      geçişi (fact-check) kayıtlı; prompt'ta soyadı/tek-anlam/gerçeklik
 *      kuralları zorunlu.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v108.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const num = (src, re) => {
  const m = src.match(re)
  return m ? Number(m[1]) : NaN
}

/* ---------- 1) Kare Bulmaca: SÜRE rozeti başlığın altında ---------- */
{
  const cross = read('src/video/CrosswordVideo.tsx')
  const badgeTop = num(cross, /right: PAD_X - 14, top: SAFE_ZONE\.top \+ (-?\d+)/)
  ok(badgeTop >= 40, `SÜRE rozeti çizginin altında (SAFE_ZONE.top + ${badgeTop})`)
  ok(!/top: SAFE_ZONE\.top - 96/.test(cross), 'eski üstteki rozet konumu kaldırıldı')
  const boardTop = num(cross, /const BOARD_TOP = SAFE_ZONE\.top \+ (\d+)/)
  ok(boardTop >= 90, `ızgara başlıktan uzak (BOARD_TOP +${boardTop})`)
  const maxH = num(cross, /const maxBoardH = (\d+)/)
  ok(maxH <= 600, `ızgara yüksekliği alt listeyle dengeli (maxBoardH ${maxH})`)
  // rozet dikey olarak ızgara bandına inse de yatay koruma sürüyor
  ok(/BADGE_CLEARANCE = 170/.test(cross), 'ızgara↔rozet yatay koruması korunuyor')
}

/* ---------- 2) Bilgi Çarkı geometrisi ---------- */
{
  const pass = read('src/video/PassaparolaVideo.tsx')
  const cy = num(pass, /const CY = (\d+)/)
  const r = num(pass, /const R = (\d+)/)
  const box = num(pass, /const LETTER_BOX = (\d+)/)
  const wheelTop = cy - r - box / 2
  // İki satırlık başlıkta künye alt çizgisi ≈ 346; çark en az ~24px altında kalmalı
  ok(wheelTop >= 370, `çark üst kenarı çizgiye değmez (wheelTop ${wheelTop} ≥ 370)`)
  const defTop = cy + r + box / 2 + 30
  const second = num(pass, /top: CY \+ R \+ LETTER_BOX \/ 2 \+ (\d+)/)
  ok(defTop <= 1260, `tanım kutusu güvenli bölgede (top ${defTop})`)
  ok(!Number.isNaN(second) && second <= 260, `ikinci blok ofseti dengeli (+${second})`)
  ok(cy + r + box / 2 + second <= 1460, `alt blok güvenli alan tabanının üstünde (${cy + r + box / 2 + second} ≤ 1460)`)
}

/* ---------- 3) Başlık→kutu nefes payı (8 şablon) ---------- */
{
  const quiz = read('src/video/QuizVideo.tsx')
  ok(/const COLUMN_TOP = 398/.test(quiz), 'quiz: soru sütunu başlıktan uzak (398)')
  ok(/bottom: SAFE_ZONE\.bottom \+ 36,\n\s*display: 'flex',\n\s*alignItems: 'center',\n\s*gap: 18/.test(quiz), 'quiz: durum şeridi yükseltildi')

  const duel = read('src/video/DuelVideo.tsx')
  ok(/top: SAFE_ZONE\.top \+ 84 \}\}>/.test(duel), 'düello: soru plakası +84')

  const order = read('src/video/OrderVideo.tsx')
  ok(/top: SAFE_ZONE\.top \+ 84 \}\}>/.test(order), 'sıralama: komut plakası +84')
  ok(/bottom: SAFE_ZONE\.bottom \+ 36.*justifyContent: 'flex-start'/.test(order), 'sıralama: alt şerit yukarı + sola hizalı')

  const clue = read('src/video/ClueVideo.tsx')
  ok(/top: SAFE_ZONE\.top \+ 84 \}\}>/.test(clue), 'kupür: foto bloğu +84')
  ok(/top: SAFE_ZONE\.top \+ 84 \+ PHOTO_H \+ 118/.test(clue), 'kupür: isim plakası ipucun eski yerinde')

  const shell = read('src/video/ShellVideo.tsx')
  ok(/top: SAFE_ZONE\.top \+ 90 \}\}>/.test(shell) && /top: SAFE_ZONE\.top \+ 162/.test(shell), 'bardakta top: içerik blokları aşağı')

  const cross = read('src/video/CrosswordVideo.tsx')
  ok(/const BOARD_TOP = SAFE_ZONE\.top \+ 92/.test(cross), 'kare bulmaca: ızgara +92')

  const arrow = read('src/video/ArrowwordVideo.tsx')
  ok(/const BOARD_TOP = 430/.test(arrow), 'çengel: ızgara konumu korunuyor (başlık zaten uzak)')
}

/* ---------- 4) Bilgi Çarkı içerik doğruluğu ---------- */
{
  const gem = read('src/main/services/gemini.ts')
  ok(/function passFactCheckPrompt\(/.test(gem), 'fact-check prompt fonksiyonu mevcut (TR+EN)')
  ok(/req\.template === 'passaparola'[\s\S]{0,900}passFactCheckPrompt\(lang, JSON\.stringify\(roundsRaw\)\)/.test(gem), 'üretim sonrası ikinci doğrulama geçişi kayıtlı')
  ok(/effectiveParsed = \{ \.\.\.\(parsed as Record<string, unknown>\), rounds: fixed\.rounds \}/.test(gem), 'düzeltilmiş turlar içeriğe birleştirilir')
  ok(/const normalized = \(normalizers\[req\.template\] \?\? normalizeQuiz\)\(effectiveParsed\)/.test(gem) && /runValidationLayer\(/.test(gem), 'normalizer doğrulanmış veriyi kullanır')
  ok(/catch \{\n\s*\/\* denetim opsiyoneldir \*\//.test(gem), 'denetim hatası üretimi BLOKLAMAZ')
  ok(/cevabı SOYADI yap/.test(gem), 'prompt: kişi turlarında soyadı zorunlu')
  ok(/YALNIZCA kesin, doğrulanabilir ve yaygın bilinen gerçekler/.test(gem), 'prompt: gerçeklik kuralı')
  ok(/ipucu cevap kelimesini İÇERMEMELİ ve TEK anlama gelmeli/.test(gem), 'prompt: tek-anlam + cevabı sızdırma yasağı')
  ok(/"İmparator" = Fatih Terim/.test(gem), 'prompt: doğru lakap örnekleri')
}

/* ---------- 5) Sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.5.4' && /APP_VERSION = '1\.5\.4'/.test(ver), 'sürüm 1.5.4')
  ok(/Paper-Reel-Studio-Setup-v1\.5\.4/.test(ver), 'kurulum adı v1.5.4')
}

/* ---------- 6) v1.0.9: alt şerit / güvenli taban açıklıkları ---------- */
{
  // Şerit tavanı: 1920 - (SAFE_ZONE.bottom + 36) - ~46 ≈ 1368
  const STRIP_TOP = 1920 - (470 + 36) - 46
  const SAFE_FLOOR = 1920 - 470 // 1450: Reels alt arayüzü sınırı

  const order = read('src/video/OrderVideo.tsx')
  const rowH = num(order, /const ROW_H = (\d+)/)
  const rowGap = num(order, /const ROW_GAP = (\d+)/)
  const listTop = num(order, /const LIST_TOP = (\d+)/)
  const listBottom = listTop + rowH * 4 + rowGap * 3
  ok(listBottom <= STRIP_TOP - 24, `sıralama: liste şeridin üstünde biter (${listBottom} ≤ ${STRIP_TOP - 24})`)

  const quiz = read('src/video/QuizVideo.tsx')
  ok(/const COLUMN_BOTTOM = VIDEO\.height - SAFE_ZONE\.bottom - 110/.test(quiz), 'quiz: sütun tabanı şeridin üstünde (1340)')

  const pass = read('src/video/PassaparolaVideo.tsx')
  const cy = num(pass, /const CY = (\d+)/)
  const r = num(pass, /const R = (\d+)/)
  const box = num(pass, /const LETTER_BOX = (\d+)/)
  const barOff = num(pass, /top: CY \+ R \+ LETTER_BOX \/ 2 \+ (\d+),/)
  ok(cy + r + box / 2 + barOff + 34 <= SAFE_FLOOR, `çark: geri sayım çubuğu güvenli tabanda (${cy + r + box / 2 + barOff + 34} ≤ ${SAFE_FLOOR})`)

  const clue = read('src/video/ClueVideo.tsx')
  // v1.4.2: kupür ölçüleri shared/clueEffects'te TEK KAYNAK (1:1 canvas paritesi)
  const fx = read('src/shared/clueEffects.ts')
  ok(/const PHOTO_H = CLUE_PHOTO_H/.test(clue), 'kupür yüksekliği shared sabitinden (önizleme=MP4 paritesi)')
  const ph = num(fx, /export const CLUE_PHOTO_H = (\d+)/)
  ok(284 + 84 + ph + 118 + 140 <= SAFE_FLOOR, `kupür: isim plakası güvenli tabanda (${284 + 84 + ph + 118 + 140} ≤ ${SAFE_FLOOR})`)
  ok(!/HintLine/.test(clue), 'kupür: yazılı ipucu kutusu kaldırıldı (ipuçsuz mod)')

  const duel = read('src/video/DuelVideo.tsx')
  ok(/top: 640, height: 700/.test(duel), 'düello: kart bölgesi şeritle çakışmaz (1340 < 1368)')
}

console.log(fail === 0 ? 'V108 OK — tüm kapılar yeşil' : `V108 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
