/**
 * v1.1.0 doğrulama kapısı — 5 yükseltmenin yapısal denetimi:
 *   1) Bilgi Çarkı: harf düğümleri çakışmaz (R/LETTER_BOX/ölçek denklemi),
 *      sayaç-yeşil harf-✓ aynı karede döner, alt yığın TEK flow kolonunda
 *      (çubuk kartın altında, altında hiçbir metin yok).
 *   2) Kare Bulmaca: YATAY/DİKEY TAM liste (slice/line-clamp yok), otomatik
 *      punto seçimi (CLUE_FONTS), ayrı aktif ipucu kartı/cevap şeridi yok.
 *   3) Çengel Bulmaca: FOTOĞRAF kutusu + yön oku + editör anahtarı yok.
 *   4) Ünlüyü Tanı: yazılı ipucu kutusu yok; kademeli netleşme kare
 *      matematiği (unblurSeconds × fps) + gauss blur katmanı.
 *   5) Nesne Taşıma Modu: Movable/data-stage-root/store aksiyonları/
 *      PreviewPanel UI/render inputProps — önizleme ve FFmpeg aynı offsets.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v110.test.mjs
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

/* ---------- 1) Bilgi Çarkı ---------- */
{
  const pass = read('src/video/PassaparolaVideo.tsx')
  const cy = num(pass, /const CY = (\d+)/)
  const r = num(pass, /const R = (\d+)/)
  const box = num(pass, /const LETTER_BOX = (\d+)/)
  // 28 harf (TR) için ardışık düğüm merkezleri arası yay > aktif çap olmalı
  const spacing = (2 * Math.PI * r) / 28
  const activeDia = box * 1.14
  ok(spacing - activeDia >= 4, `harf düğümleri çakışmaz (boşluk ${ (spacing - activeDia).toFixed(1) }px ≥ 4)`)
  ok(cy - r - box / 2 >= 370, 'çark üst kenarı künye çizgisine değmez')
  ok(/const scale = active \? interpolate\(s, \[0, 1\], \[0\.7, 1\.14\]/.test(pass), 'aktif düğüm ölçeği 1.14')
  // sayaç senkronu: done = tur tamamlandığında
  ok(/if \(it && frame >= it\.end - 1\) out\.add\(r\.letter\)/.test(pass), 'sayaç/yeşil/✓ aynı karede (tur bitimi)')
  // alt yığın: tek flow kolonu + çubuk in-flow
  ok(/id="stack"[\s\S]{0,420}flexDirection: 'column'/.test(pass), 'alt yığın tek flow kolonu')
  ok(/height: 22,\n\s*border: `4px solid \$\{COLORS\.ink\}`,\n\s*backgroundColor: COLORS\.white,\n\s*overflow: 'hidden',\n\s*flexShrink: 0/.test(pass), 'geri sayım çubuğu yığın içinde (in-flow)')
  const stackOff = num(pass, /top: CY \+ R \+ LETTER_BOX \/ 2 \+ (\d+),/)
  ok(cy + r + box / 2 + stackOff + 274 <= 1450, `yığın tabanı güvenli alanda (${cy + r + box / 2 + stackOff + 274} ≤ 1450)`)
  ok(!/position: 'absolute',\s*right: 22,\s*bottom: 8/.test(pass), 'çubuk altında sarkan mutlak metin yok')
  ok(!/minHeight: 210/.test(pass), 'tanım kartı sabit yükseklik dayatmaz')
}

/* ---------- 2) Kare Bulmaca tam liste ---------- */
{
  const cross = read('src/video/CrosswordVideo.tsx')
  ok(!/MAX_CLUE_ROWS/.test(cross), 'satır sınırı kaldırıldı (tam liste)')
  ok(!/slice\(0, MAX_CLUE_ROWS\)/.test(cross) && !/WebkitLineClamp/.test(cross), 'kırpma/ellipsis yok')
  ok(/const CLUE_FONTS = \[24, 22, 20, 18, 16, 15\]/.test(cross), 'otomatik punto merdiveni')
  ok(/\{items\.map\(\(c\) => \{/.test(cross), 'tüm maddeler render edilir')
  ok(!/const ClueCard/.test(cross), 'ayrı aktif ipucu kartı kaldırıldı')
  ok(/top=\{BOARD_TOP \+ boardH \+ 24\}/.test(cross), 'dizin ızgaranın hemen altında')
  ok(/isSolved && c\.answer/.test(cross), 'çözülen satır cevabını listede gösterir')
}

/* ---------- 3) Çengel Bulmaca fotoğrafsız ---------- */
{
  const aw = read('src/shared/arrowword.ts')
  ok(/const withPhoto = false/.test(aw), 'yerleşim motoru fotoğraf bloğu ayırmaz')
  const video = read('src/video/ArrowwordVideo.tsx')
  ok(!/PhotoBox|ArrowLink/.test(video), 'PhotoBox/ArrowLink bileşenleri kaldırıldı')
  ok(!/layout\.photo \? \(/.test(video), 'ızgarada foto koşulu yok')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(!/Fotoğraf Kullan/.test(rp), 'editörde fotoğraf anahtarı yok')
}

/* ---------- 4) Ünlüyü Tanı ipuçsuz + kademeli netleşme ---------- */
{
  const clue = read('src/video/ClueVideo.tsx')
  ok(!/HintLine/.test(clue), 'yazılı ipucu kutusu tamamen kaldırıldı')
  ok(/const unblurSeconds = Math\.max\(2, Math\.min\(10, render\.unblurSeconds \?\? 5\)\)/.test(clue), 'süre ayarı 2..10 sn')
  ok(/\(frame - unblurStart\) \/ Math\.max\(1, Math\.round\(unblurSeconds \* fps\)\)/.test(clue), 'netleşme kare matematiği (önizleme = render)')
  // v1.4.2: blur ORTA seviye (≤9 px) + overscan ile kenar hâlesi kırpılır
  ok(/blur\(\$\{blurPx\}px\)/.test(clue), 'gauss blur katmanı')
  ok(/const blurPx = blurPxFor\(clear\)/.test(clue) && /const overscan = blurOverscanFor\(blurPx\)/.test(clue), 'blur + overscan shared matematikten')
  ok(/transform: `scale\(\$\{overscan\}\)`/.test(clue), 'blur katmanı büyütülür → soluk kenar hâlesi çerçeve dışında kırpılır')
  ok(/const photoClear = Math\.max\(unblur, revealEase\)/.test(clue), 'reveal ease ile birleşim')
  const safe = read('src/shared/safe.ts')
  ok(/unblurSeconds: Math\.max\(2, Math\.min\(10, asNumber\(r\.unblurSeconds, 5\)\)\)/.test(safe), 'sanitize 2..10 kıskacı')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/Netleşme süresi \(sn\)/.test(rp) && /patchSettings\(\{ render: \{ unblurSeconds: v \} \}\)/.test(rp), 'RightPanel süre seçici')
}

/* ---------- 5) Nesne Taşıma Modu ---------- */
{
  const mv = read('src/video/movable.tsx')
  ok(/export const Movable/.test(mv) && /export interface LayoutProps/.test(mv), 'Movable + LayoutProps modülü')
  ok(/closest\('\[data-stage-root\]'\)/.test(mv), 'sahne kökünden ölçek hesabı')
  ok(/setPointerCapture/.test(mv) && /layout\.onOffset\(id, nx, ny\)/.test(mv), 'pointer sürükleme + onOffset')
  ok(/const step = layout\.snap && layout\.snap > 0 \? layout\.snap : 1/.test(mv), 'ızgaraya yapışma')
  ok(/if \(!edit \|\| e\.button !== 0\) return/.test(mv), 'mod kapalıyken handler pasif')
  const styles = read('src/video/styles.tsx')
  ok(/data-stage-root="1080"/.test(styles), 'sahne kökü işareti')
  const store = read('src/renderer/store.ts')
  ok(/layoutEdit: boolean/.test(store) && /setElementOffset: \(id, x, y\)/.test(store) && /resetLayoutOffsets: \(\) =>/.test(store), 'store aksiyonları')
  ok(/scheduleLayoutPersist/.test(store) && /settings\.patch\(\{ layoutOffsets: pending \}\)/.test(store), 'konumlar ayarlarda kalıcı (debounce)')
  const pp = read('src/renderer/components/PreviewPanel.tsx')
  ok(/✥ Nesne Taşıma/.test(pp) && /Konumları Sıfırla/.test(pp) && /Izgara 10px/.test(pp), 'PreviewPanel mod UI')
  ok(/layout: \{ offsets: layoutOffsets, edit: layoutEdit, snap: layoutSnapStep, onOffset: setElementOffset \}/.test(pp), 'önizleme inputProps')
  const render = read('src/main/services/render.ts')
  const n = (render.match(/layout: \{ offsets: job\.layout \?\? \{\} \}/g) ?? []).length
  ok(n === 2, `render + kapak PNG inputProps offsets alır (${n}/2)`)
  ok(/layout\?: ElementOffsets/.test(render), 'RenderJob.layout tipi')
  const types = read('src/shared/types.ts')
  ok(/export type ElementOffsets = Record<string, \{ x: number; y: number \}>/.test(types), 'ElementOffsets tipi')
  ok(/layoutOffsets\?: Record<string, ElementOffsets>/.test(types), 'AppSettings kalıcılığı')
  // 8 şablonun hepsi layout prop'u alır ve Movable kullanır
  for (const f of ['QuizVideo', 'CrosswordVideo', 'DuelVideo', 'OrderVideo', 'ShellVideo', 'ClueVideo', 'ArrowwordVideo', 'PassaparolaVideo']) {
    const t = read(`src/video/${f}.tsx`)
    ok(/layout\?: LayoutProps/.test(t), `${f}: layout prop`)
    ok((t.match(/<Movable/g) ?? []).length >= 3, `${f}: en az 3 taşınabilir öğe`)
  }
}

/* ---------- 6) Sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.6.0' && /APP_VERSION = '1\.6\.0'/.test(ver), 'sürüm 1.6.0')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.0/.test(ver), 'kurulum adı v1.6.0')
}

console.log(fail === 0 ? 'V110 OK — tüm kapılar yeşil' : `V110 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
