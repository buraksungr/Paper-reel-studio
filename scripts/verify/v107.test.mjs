/**
 * v1.0.7 doğrulama kapısı:
 *   1) Düello otomatik doğrulama: soru yönü ↔ compare kuralı ↔ değerler
 *      çapraz denetimi; çelişkili kural ONARILIR, eşit/geçersiz değer DÜŞER,
 *      belirsiz yönde kurala dokunulmaz (TR + EN kalıpları).
 *   2) Passaparola Part 1/2 bölme: tek sayıda turda ilk yarı fazla alır,
 *      audio anahtarları remap edilir, Part 1 köprü kapanışı (outro VO yok,
 *      partNext), Part 2 tam kapanış; iki parça da bağımsız timeline kurar.
 *   3) Güvenli alan/sahne geometrisi: SAFE_ZONE genişletildi, PaperBackground
 *      STAGE ölçeği uygular, düello alt bandı SOLA hizalı ve yüksekte,
 *      kare bulmaca başlık/ızgara korumaları yerinde.
 *   4) Tam ad (Ad Soyad) desteği: ızgara kabul sınırı 12, prompt kuralları.
 *   5) Kapak fotoğrafı (PNG): cover:export handler + renderStill + UI düğmesi.
 *   6) Durdur/İptal: synth:cancel + AbortController zinciri + ffmpeg SIGKILL
 *      + yarım MP4 temizliği + UI düğmeleri.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v107.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const M = await import(pathToFileURL(path.join(VERIFY_DIR, 'builders.mjs')).href)
const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8').replace(/\r\n/g, '\n')

let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}

/* ---------- 1) Düello soru/kural/değer doğrulaması ---------- */
{
  ok(M.impliedDirection('Hangisinde daha fazla kafein var?') === 'higher', 'TR "daha fazla" → higher')
  ok(M.impliedDirection('Hangisi daha eski bir içecek?') === 'lower', 'TR "daha eski" → lower')
  ok(M.impliedDirection('Hangisi daha büyük göle sahip?') === 'higher', 'TR "daha büyük" → higher')
  ok(M.impliedDirection('Hangisinde daha az kalori var?') === 'lower', 'TR "daha az" → lower')
  ok(M.impliedDirection('Which country has more population?') === 'higher', 'EN "more" → higher')
  ok(M.impliedDirection('Which one is smaller?') === 'lower', 'EN "smaller" → lower')
  ok(M.impliedDirection('Hangisi daha büyük ve daha küçük?') === null, 'çelişkili ifade → belirsiz (null)')
  ok(M.impliedDirection('Hangisi kazanır?') === null, 'yön içermeyen soru → null')

  const mk = (q, compare, av, bv) => ({
    id: 'dx',
    question: q,
    compare,
    a: { label: 'A', value: av, display: String(av) },
    b: { label: 'B', value: bv, display: String(bv) }
  })
  // ÇELİŞKİ: "daha fazla" soruluyor ama kural lower → kural higher'a onarılır
  const fixed = M.validateDuelItems([mk('Hangisinde daha fazla kafein var?', 'lower', 63, 95)])
  ok(fixed.items.length === 1 && fixed.items[0].compare === 'higher', 'çelişkili kural higher olarak onarılır')
  ok(fixed.issues.some((i) => i.kind === 'direction-conflict'), 'direction-conflict raporu')
  // onarım sonrası kazanan BÜYÜK değer (95) olur
  ok(M.duelWinner(fixed.items[0]) === 'B', 'onarım sonrası kazanan büyük değer')
  // EŞİT değer → öğe düşer (kazananı belirsiz tur asla preview/export'a gitmez)
  const dropped = M.validateDuelItems([mk('Hangisinde daha fazla?', 'higher', 50, 50)])
  ok(dropped.items.length === 0 && dropped.issues[0].kind === 'equal-values', 'eşit değerli tur düşer')
  // GEÇERSİZ değer → düşer
  const invalid = M.validateDuelItems([mk('Hangisinde daha fazla?', 'higher', NaN, 5)])
  ok(invalid.items.length === 0 && invalid.issues[0].kind === 'invalid-values', 'geçersiz değerli tur düşer')
  // BELİRSİZ yön → kural aynen korunur
  const kept = M.validateDuelItems([mk('Hangisi kazanır?', 'lower', 3, 9)])
  ok(kept.items.length === 1 && kept.items[0].compare === 'lower' && kept.issues.length === 0, 'belirsiz yönde kural korunur')
  // uçtan uca: normalizeDuelContent doğrulama+dengeyi birlikte uygular
  const norm = M.normalizeDuelContent({
    title: 'DÜELLO',
    items: [
      mk('Hangisinde daha fazla kafein var?', 'lower', 63, 95),
      mk('Hangisinde daha fazla şeker var?', 'lower', 10, 20),
      mk('Hangisi daha eski?', 'higher', -2700, 850)
    ]
  })
  ok(norm.items.length === 3, 'geçerli turlar korunur')
  const winners = norm.items.map(M.duelWinner)
  // 1: 95 (B) kazanmalı; 2: 20 (B); 3: "daha eski" → lower → -2700 (A)
  ok(M.duelWinner({ ...norm.items.find((it) => it.question.includes('kafein')), compare: norm.items[0].compare }) !== undefined, 'kazanan türetilebilir')
  const caf = norm.items.find((it) => it.question.includes('kafein'))
  const cafWinnerSide = M.duelWinner(caf) === 'A' ? caf.a : caf.b
  ok(cafWinnerSide.value === 95, 'kafein turunda kazanan 95 (kural onarıldı)')
  const eski = norm.items.find((it) => it.question.includes('eski'))
  const eskiWinner = M.duelWinner(eski) === 'A' ? eski.a : eski.b
  ok(eskiWinner.value === -2700, '"daha eski" turunda kazanan MÖ 2700')
  ok(new Set(winners).size > 1 || winners.length < 3, 'dengeleyici doğrulama sonrası da çalışır')
}

/* ---------- 2) Passaparola Part 1 / Part 2 ---------- */
{
  const rounds = Array.from({ length: 7 }, (_, i) => ({
    id: `p${i + 1}`,
    letter: 'ABCDECFGH'[i] ?? 'X',
    rule: 'starts',
    clue: `İpucu ${i + 1}`,
    answer: `CEVAP${i + 1}`
  }))
  const audio = {}
  for (let i = 1; i <= 7; i++) {
    audio[`p${i}-question`] = { kind: 'question', file: `audio/q${i}.wav`, durationSeconds: 1.5 }
    audio[`p${i}-answer`] = { kind: 'answer', file: `audio/a${i}.wav`, durationSeconds: 1.2 }
  }
  audio['p1-cta'] = { kind: 'cta', file: 'audio/cta.wav', durationSeconds: 2.4 }
  audio['outro'] = { kind: 'outro', file: 'audio/outro.wav', durationSeconds: 2.8 }
  const content = M.normalizePassaparolaContent({ title: 'BİLGİ ÇARKI', wheelSize: 7, rounds, audio })

  ok(M.canSplitPassaparola(content), '7 tur bölünebilir')
  ok(M.part1RoundCount(7) === 4, 'tek sayıda tur → Part 1 bir fazla alır (4+3)')
  ok(M.part1RoundCount(6) === 3, 'çift sayıda tur → 3+3')

  const p1 = M.splitPassaparola(content, 1)
  const p2 = M.splitPassaparola(content, 2)
  ok(p1.rounds.length === 4 && p2.rounds.length === 3, '4+3 bölünme')
  ok(p1.partLabel === 'PART 1' && p1.partNext === true, 'Part 1 rozeti + köprü kapanışı')
  ok(p2.partLabel === 'PART 2' && p2.partNext !== true, 'Part 2 rozeti + tam kapanış')
  ok(p1.audio['outro'] === undefined, 'Part 1: outro sunucu klibi TAŞINMAZ (köprü)')
  ok(!!p2.audio['outro'], 'Part 2: outro klibi korunur')
  ok(!!p1.audio['p4-question'] && p1.audio['p5-question'] === undefined, 'Part 1: yalnızca kendi turlarının klipleri')
  ok(!!p2.audio['p1-question'] && p2.audio['p1-question'].file === 'audio/q5.wav', 'Part 2: p5-question → p1-question remap')
  ok(!!p2.audio['p3-answer'] && p2.audio['p3-answer'].file === 'audio/a7.wav', 'Part 2: p7-answer → p3-answer remap')
  ok(!!p1.audio['p1-cta'] && !!p2.audio['p1-cta'], 'CTA klibi her iki parçada ilk turda')

  // iki parça BAĞIMSIZ zaman çizelgesi kurar
  const opt = { render: M.DEFAULT_RENDER }
  const t1 = M.buildPassaparolaTimeline(p1, opt)
  const t2 = M.buildPassaparolaTimeline(p2, opt)
  ok(t1.totalFrames > 0 && t1.items.length === 4, 'Part 1 timeline: 4 öğe')
  ok(t2.totalFrames > 0 && t2.items.length === 3, 'Part 2 timeline: 3 öğe')
  const full = M.buildPassaparolaTimeline(content, opt)
  ok(t1.totalFrames + t2.totalFrames < full.totalFrames * 1.6, 'parçaların toplamı makul (intro/outro çift ama şişmez)')

  // bölünemeyecek kadar kısa içerik → tek video, çökme yok
  const tiny = M.normalizePassaparolaContent({ title: 'T', rounds: rounds.slice(0, 1) })
  ok(!M.canSplitPassaparola(tiny), 'tek tur bölünemez')
  const tp = M.splitPassaparola(tiny, 2)
  ok(tp.rounds.length === 1, 'bölünemez içerik aynen döner')
}

/* ---------- 3) Güvenli alan + sahne geometrisi ---------- */
{
  ok(M.SZ.top === 284 && M.SZ.bottom === 470 && M.SZ.left === 84 && M.SZ.right === 84, 'SAFE_ZONE v1.0.7 değerleri (284/470/84/84)')
  const styles = read('src/video/styles.tsx')
  ok(/export const STAGE = \{/.test(styles) && /scale: 0\.95/.test(styles) && /offsetY: 18/.test(styles), 'STAGE ölçeği tanımlı (0.95 + 18px)')
  ok(/scale\(\$\{STAGE\.scale\}\) translateY\(\$\{STAGE\.offsetY\}px\)/.test(styles), 'PaperBackground çocukları STAGE ile ölçeklenir')
  const preview = read('src/renderer/components/PreviewPanel.tsx')
  ok(/SAFE_ZONE\.top/.test(preview) && /SAFE_ZONE\.bottom/.test(preview), 'önizleme GÜVENLİ ALAN rehberi aynı sabiti kullanır')

  const duel = read('src/video/DuelVideo.tsx')
  ok(/bottom: SAFE_ZONE\.bottom \+ 36/.test(duel), 'düello alt bandı yükseltildi (bottom + 36)')
  ok(/justifyContent: 'flex-start', alignItems: 'center', gap: 26/.test(duel), 'alt bant etiketleri SOLA hizalı (sağ alt tehlike bölgesi boş)')
  ok(!/bottom: SAFE_ZONE\.bottom - 30/.test(duel), 'eski alçak sağ-hizalı bant kaldırıldı')
  ok(/const PAD_X = 84/.test(duel), 'düello kenar boşluğu 84')

  const cross = read('src/video/CrosswordVideo.tsx')
  ok(/BADGE_CLEARANCE = 170/.test(cross) && /maxBoardW = 1080 - PAD_X \* 2 - BADGE_CLEARANCE/.test(cross), 'ızgara SÜRE rozetinin altına giremez (170px koruma)')
  ok(/flex: 1,\n\s*minWidth: 0,\n\s*overflowWrap: 'anywhere'/.test(cross), 'başlık daralır/kırılır (minWidth 0)')
  ok(/flexShrink: 0, whiteSpace: 'nowrap'/.test(cross), 'KARE BULMACA etiketi sabit ve tek satır')
}

/* ---------- 4) Tam ad (Ad Soyad) desteği ---------- */
{
  const puzzle = read('src/shared/puzzle.ts')
  ok(/h <= 12 && w <= 12/.test(puzzle), 'ızgara kabul sınırı 12 (tam adlar sığar)')
  // normalizeAnswer boşlukları atar: "FATIH TERIM" → FATIHTERIM
  ok(M.normalizeAnswer('FATIH TERIM') === 'FATIHTERIM', 'normalizeAnswer tam adı bitişik büyük harfe çevirir (boşluk atılır)')
  ok(M.normalizeAnswer('şenol güneş') === 'ŞENOLGÜNEŞ', 'normalizeAnswer Türkçe karakterli tam adı korur')
  const gem = read('src/main/services/gemini.ts')
  ok(/TAM AD kullan ve BOŞLUKSUZ BİTİŞİK yaz/.test(gem), 'crossword TR prompt: tam ad kuralı')
  ok(/FATIHTERIM/.test(gem), 'prompt örneği FATIHTERIM')
  ok(/CROSSWORD ONLY \(v1\.0\.7\).*FULL NAME/s.test(gem), 'EN blok: tam ad kuralı')
  ok(/HER ZAMAN tanınabilir TAM AD/.test(gem), 'clue prompt: tam ad zorunlu')
  // 12 harfli tam ad ızgaraya yerleşir
  const built = M.buildCrossword([
    { id: 'c1', direction: 'across', number: 1, clue: 'Euro 2008 yarı final hocası', answer: 'FATIHTERIM' },
    { id: 'c2', direction: 'down', number: 2, clue: 'Kaleci efsanesi', answer: 'ILKERAYHAN' },
    { id: 'c3', direction: 'across', number: 3, clue: 'Bir renk', answer: 'TURUNCU' }
  ])
  const placed = built.entries ?? built.placements ?? []
  ok(built.ok || placed.length >= 1, `tam adlı cevap ızgaraya yerleşebilir (ok=${built.ok}, yerleşen=${placed.length})`)
  if (built.ok) ok(built.cols <= 12 && built.rows <= 12, `ızgara 12x12 içinde (${built.cols}x${built.rows})`)
}

/* ---------- 5) Kapak fotoğrafı (PNG) ---------- */
{
  const render = read('src/main/services/render.ts')
  ok(/ipcMain\.handle\('cover:export'/.test(render), 'cover:export IPC handler kayıtlı')
  ok(/renderStill\(\{/.test(render) && /imageFormat: 'png'/.test(render), 'kapak gerçek Remotion karesi (renderStill PNG)')
  ok(/frame = Math\.max\(1, Math\.min\(Math\.max\(1, timeline\.introFrames - 1\)/.test(render), 'kapak karesi giriş kartının OTURMUŞ anı (animasyon başı değil)')
  const preload = read('src/preload/index.ts')
  ok(/cover: \{/.test(preload) && /'cover:export'/.test(preload), 'preload cover API')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/Kapak Fotoğrafı İndir \(PNG\)/.test(rp), 'sağ panelde Kapak Fotoğrafı İndir (PNG) düğmesi')
  ok(/exportCover/.test(rp) && /cover\.busy/.test(rp), 'kapak durumu (busy/error/outputPath) panele bağlı')
}

/* ---------- 6) Durdur / İptal ---------- */
{
  const audio = read('src/main/services/audio.ts')
  ok(/export function cancelSynthPack\(\)/.test(audio), 'cancelSynthPack mevcut')
  ok(/ipcMain\.handle\('synth:cancel'/.test(audio), 'synth:cancel IPC kayıtlı')
  ok(/new AbortController\(\)/.test(audio) && /abort\.signal\.aborted/.test(audio), 'ses paketi AbortController ile durdurulur')
  ok(/signal: abort\.signal/.test(audio), 'sinyal TTS çağrısına iletilir (uçuş halindeki fetch iptal)')
  ok(/cancelled/.test(audio) && /activeSynthAbort = null/.test(audio), 'iptal sonrası token temizlenir + cancelled paketi')
  const ttsCore = read('src/main/services/ttsCore.ts')
  ok(/params\.signal\.addEventListener\('abort'/.test(ttsCore), 'geminiTtsOnce dış iptali fetch istemine bağlar')
  const media = read('src/main/services/mediaTools.ts')
  ok(/export function killActiveFfmpeg\(\)/.test(media) && /SIGKILL/.test(media), 'ffmpeg çocuk süreci SIGKILL ile sonlandırılır')
  const render = read('src/main/services/render.ts')
  ok(/cancelFns: Array<\(\) => void> = \[killActiveFfmpeg\]/.test(render), 'render iptali ffmpeg kill ile başlar')
  ok(/cancelSignal: \(cb: \(\) => void\) => \{[\s\S]{0,220}cancelFns\.push\(cb\)/.test(render), 'Remotion iptali zincire eklenir')
  ok(/if \(job_\.aborted\) throw new Error\('Render iptal edildi\.'\)/.test(render), 'her ffmpeg fazından sonra iptal denetimi')
  ok(/rmSync\(outputPath, \{ force: true \}\)/.test(render), 'iptal edilmiş render YARIM MP4 bırakmaz')
  const store = read('src/renderer/store.ts')
  ok(/cancelSynth: async \(\)/.test(store) && /pack\.cancelled/.test(store), 'store: Durdur aksiyonu + kısmi sonuç korunur')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/Seslendirmeyi Durdur/.test(rp), 'sağ panelde Seslendirmeyi Durdur düğmesi')
  ok(/Durdur \/ İptal/.test(rp), 'render sırasında Durdur / İptal düğmesi')
  const types = read('src/shared/types.ts')
  ok(/cancelled\?: boolean/.test(types), 'SynthPack.cancelled tipi')
}

/* ---------- 7) Part rozetleri + köprü kapanışı (video tarafı) ---------- */
{
  const tc = read('src/video/components/TopicCard.tsx')
  ok(/partLabel\?: string/.test(tc) && /backgroundColor: COLORS\.red/.test(tc), 'TopicCard PART rozeti (kırmızı damga)')
  const pv = read('src/video/PassaparolaVideo.tsx')
  ok(/partLabel=\{content\.partLabel\}/.test(pv), 'PassaparolaVideo rozeti TopicCard bileşenine geçirir')
  // v1.4.0: köprü rozeti genelleştirildi — "DEVAMI BÖLÜM i/N'DE" (2 parçada birebir eski anlam)
  ok(/partNext \? T\.partBridgeTop : T\.outroBadgeTop/.test(pv) && /partBridgeText\(partIndex/.test(pv), 'Part 1 kapanışı: DEVAMI-BÖLÜM rozetine geçer')
  ok(/finish=\{content\.partNext !== true\}/.test(pv), 'Part 1: finish mührü çalmaz')
  const i18n = read('src/shared/i18n.ts')
  ok(/partContinueTop: 'DEVAMI'/.test(i18n) && /partContinueTop: 'CONTINUES'/.test(i18n), 'TR+EN köprü kapanış etiketleri')
  const ea = read('src/main/services/exportAudio.ts')
  ok(/bridgeOutro/.test(ea), 'exportAudio: Part 1 köprü kapanışında outro efekti yok (önizleme=miks)')
  const norm = read('src/shared/normalize.ts')
  ok(/out\.partLabel = pLabel\.slice\(0, 24\)/.test(norm), 'normalize part alanlarını korur (introMeta)')
  const st = read('src/renderer/store.ts')
  // v1.4.0: contentFor genel splitContent üzerinden çalışır; Bilgi Çarkı 2 parça
  // splitPassaparola'ya BİREBİR yönlendirilir (shared/parts.ts)
  ok(/splitContent\(state\.template, normalized/.test(st), 'contentFor: bölünmüş modda seçili parça (genel)')
  const pts = read('src/shared/parts.ts')
  ok(/template === 'passaparola' && parts === 2/.test(pts) && /splitPassaparola\(content as never, idx === 2 \? 2 : 1\)/.test(pts), 'Bilgi Çarkı 2 parça → v1.0.7 splitPassaparola birebir')
  ok(/-Part\$\{part\}of\$\{wantParts\}/.test(st), 'startExport: sıralı parça dosya adları (Part1ofN)')
}

console.log(fail === 0 ? 'V107 OK — tüm kapılar yeşil' : `V107 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
