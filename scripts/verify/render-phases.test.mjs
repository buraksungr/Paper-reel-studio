/**
 * MP4 export hattını GERÇEK ffmpeg/ffprobe ile doğrular (v1.0.1 zero-pipe hat):
 *
 *   FAZ 1  kareler DISKE yazılır (frame-0001.jpeg …) → libx264 -crf 18
 *   FAZ 2  TTS + SFX klipleri adelay/amix ile temp_audio.wav (44.1 kHz stereo)
 *   FAZ 3  mux: -c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest
 *
 * Ayrıca kaynak seviyesinde regresyon kapısı: render.ts içinde ham pipe
 * (`stdin.write`, `pipe:0`) veya `renderMedia` KULLANILMAMALI; kare dizisi
 * (`renderFrames` + `imageSequencePattern`) zorunludur.
 *
 * ffmpeg hiç çalışmıyorsa test KIRMIZI YAKMAZ, atlanır (CI'da Windows
 * ikilileri mevcut olduğunda tam olarak koşar).
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..')
const VERIFY_DIR = path.resolve(process.env.VERIFY_DIR ?? '.verify')
const {
  binariesInfo,
  ffmpegStderrTail,
  muxFaststart,
  probeMediaRetry,
  runFfmpeg,
  timelineFor,
  collectExportClips,
  buildExportAudio,
  AUDIO_PREFIX,
  SAMPLE_QUIZ,
  DEFAULT_RENDER,
  DEFAULT_SETTINGS
} = require(path.join(VERIFY_DIR, 'media.cjs'))

let fail = 0
const ok = (cond, label, extra = '') => {
  if (!cond) {
    console.log('FAIL', label, extra)
    fail++
  } else console.log('✓', label, extra ? `→ ${extra}` : '')
}
const eq = (a, b, label, extra = '') => ok(a === b, label, extra || `${a}`)

/* ------------------------------------------------------------------ */
/* 0) Kaynak seviyesi kapı: ham pipe / renderMedia KALMAMALI            */
/* ------------------------------------------------------------------ */
const renderSrc = fs.readFileSync(path.join(root, 'src/main/services/render.ts'), 'utf8')
ok(!/renderMedia\s*\(/.test(renderSrc), 'render.ts: renderMedia (Remotion içi pipe) kullanılmıyor')
ok(!/stdin\s*\.\s*write/.test(renderSrc), 'render.ts: stdin.write yok')
ok(!/['"]?pipe:\s*0/.test(renderSrc), 'render.ts: pipe:0 yok')
ok(/renderFrames\s*\(/.test(renderSrc), 'render.ts: kareler renderFrames ile diske yazılıyor')
ok(/imageSequencePattern/.test(renderSrc), 'render.ts: kare dizisi deseni açıkça veriliyor')
ok(/-crf/.test(renderSrc) && /libx264/.test(renderSrc) && /yuv420p/.test(renderSrc), 'render.ts: libx264 + yuv420p + crf kodlaması')
ok(/collectExportClips/.test(renderSrc) && /buildExportAudio/.test(renderSrc), 'render.ts: ses miksi dosya tabanlı kuruluyor')
ok(/rmSync\(workDir/.test(renderSrc), 'render.ts: geçici klasör her durumda temizleniyor')

const exportSrc = fs.readFileSync(path.join(root, 'src/main/services/exportAudio.ts'), 'utf8')
ok(/44100/.test(exportSrc) && /stereo/.test(exportSrc), 'exportAudio: 44.1 kHz stereo PCM')
ok(/amix=inputs=/.test(exportSrc) && /normalize=0/.test(exportSrc), 'exportAudio: amix (normalize=0) ile zaman eksenli miks')
ok(/anullsrc/.test(exportSrc), 'exportAudio: sessiz temel ray (ses rayı her zaman var)')

// TTS: Edge otomatik yedeği KALKTI
const ttsSrc = fs.readFileSync(path.join(root, 'src/main/services/tts.ts'), 'utf8')
ok(!/attemptGemini,\s*attemptEdge/.test(ttsSrc), 'tts.ts: Gemini → Edge otomatik zinciri yok')
ok(!/attemptSapi/.test(ttsSrc), 'tts.ts: SAPI otomatik yedeği yok')
ok(/opts\.engine === 'edge' \? attemptEdge : attemptGemini/.test(ttsSrc), 'tts.ts: motor seçimi kullanıcıya ait (izole)')
eq(DEFAULT_SETTINGS.voice.engine, 'gemini', 'varsayılan seslendirme motoru Gemini (Edge yalnızca elle)')

let bins = {}
try {
  bins = binariesInfo() ?? {}
} catch (e) {
  console.log('SKIP render-phases: ffmpeg/ffprobe ikilileri çözülemedi →', e.message)
  process.exit(0)
}
console.log('binaries:', JSON.stringify(bins))
if (!bins.ffmpegFound || !bins.ffprobeFound) {
  console.log('SKIP render-phases: ffmpeg veya ffprobe bu ortamda yok (Windows kurulumunda mevcut)')
  process.exit(0)
}

const run = (bin, args) =>
  new Promise((resolve) => {
    const child = spawn(bin, ['-hide_banner', '-y', ...args], { windowsHide: true })
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', (e) => resolve({ code: -1, stderr: `${stderr}\n${e.message}` }))
    child.on('close', (code) => resolve({ code: code ?? -1, stderr }))
  })

const tmpDir = path.join(process.env.VERIFY_TMP ?? os.tmpdir(), `prs-verify-phases-${process.pid}`)
const framesDir = path.join(tmpDir, 'frames')
fs.mkdirSync(framesDir, { recursive: true })

/* ------------------------------------------------------------------ */
/* 1) FAZ 1 — kare dizisi → H.264 (render.ts ile AYNI komut biçimi)     */
/* ------------------------------------------------------------------ */
const fps = DEFAULT_RENDER.fps || 30
const frames = 45
const gen = await run(bins.ffmpeg, [
  '-f', 'lavfi', '-i', `testsrc2=size=1080x1920:rate=${fps}:duration=${(frames / fps).toFixed(3)}`,
  '-frames:v', String(frames), '-start_number', '0', '-q:v', '3',
  path.join(framesDir, 'frame-%04d.jpeg')
])
if (gen.code !== 0) {
  console.log('SKIP render-phases: ffmpeg kare üretemedi (bu ortamda ikili yok) →', gen.stderr.split('\n').slice(-2).join(' | '))
  process.exit(0)
}
const written = fs.readdirSync(framesDir).filter((f) => f.endsWith('.jpeg'))
eq(written.length, frames, 'faz 1: kareler diske yazıldı', `${written.length} dosya`)
ok(written.every((f) => /^frame-\d{4}\.jpeg$/.test(f)), 'faz 1: dosya adları desenle uyumlu (frame-%04d.jpeg)')

const tempVideo = path.join(tmpDir, 'temp_video.mp4')
const pattern = path.join(framesDir, 'frame-%04d.jpeg')
const encodeArgs = [
  '-framerate', String(fps),
  '-start_number', '0',
  '-i', pattern,
  '-c:v', 'libx264',
  '-pix_fmt', 'yuv420p',
  '-preset', 'medium',
  '-crf', '18',
  '-movflags', '+faststart',
  tempVideo
]
const enc = await runFfmpeg(encodeArgs)
eq(enc.code, 0, 'faz 1: kare dizisi H.264’e kodlandı (ham pipe yok)', enc.code === 0 ? '' : ffmpegStderrTail(4))
const videoProbe = await probeMediaRetry(tempVideo)
ok(videoProbe.ok, 'faz 1: geçici video ffprobe’dan geçer', `${videoProbe.width}x${videoProbe.height} ${videoProbe.videoCodec} ${videoProbe.duration.toFixed(2)}s`)
eq(videoProbe.videoCodec, 'h264', 'faz 1: codec H.264')
eq(videoProbe.width, 1080, 'faz 1: genişlik 1080')
eq(videoProbe.height, 1920, 'faz 1: yükseklik 1920')
ok(Math.abs(videoProbe.duration - frames / fps) < 0.4, 'faz 1: süre kare sayısıyla uyumlu', `${videoProbe.duration.toFixed(2)}s ≈ ${(frames / fps).toFixed(2)}s`)
ok(!videoProbe.audioCodec, 'faz 1: videoda ses rayı yok (ses 2. fazda dosyadan eklenir)')

/* ------------------------------------------------------------------ */
/* 2) FAZ 2 — TTS + SFX miksi (sahte bundle ağacı ile gerçek komut)      */
/* ------------------------------------------------------------------ */
const bundleDir = path.join(tmpDir, 'bundle')
const audioDir = path.join(bundleDir, 'public', 'audio')
const sfxDir = path.join(bundleDir, 'public', 'sfx')
fs.mkdirSync(audioDir, { recursive: true })
fs.mkdirSync(sfxDir, { recursive: true })

const makeWav = async (file, seconds, freq) => {
  const r = await run(bins.ffmpeg, [
    '-f', 'lavfi', '-i', `sine=frequency=${freq}:sample_rate=44100:duration=${seconds.toFixed(2)}`,
    '-ac', '2', '-c:a', 'pcm_s16le', file
  ])
  return r.code === 0 && fs.existsSync(file)
}

// Sunucu klipleri (3 soru + CTA) ve SFX dosyaları
const timeline0 = timelineFor('quiz', SAMPLE_QUIZ, DEFAULT_RENDER)
const items = timeline0.items
const audioMap = {}
let made = 0
for (let i = 0; i < items.length; i++) {
  for (const kind of ['question', 'answer']) {
    const key = `${AUDIO_PREFIX.quiz}${i + 1}-${kind}`
    const file = path.join(audioDir, `${key}.wav`)
    if (await makeWav(file, kind === 'question' ? 1.4 : 1.1, kind === 'question' ? 320 : 440)) {
      audioMap[key] = { kind, file: `audio/${key}.wav`, durationSeconds: kind === 'question' ? 1.4 : 1.1 }
      made++
    }
  }
}
const ctaFile = path.join(audioDir, 'q1-cta.wav')
if (await makeWav(ctaFile, 1.6, 260)) {
  audioMap['q1-cta'] = { kind: 'cta', file: 'audio/q1-cta.wav', durationSeconds: 1.6 }
  made++
}
// v1.0.3: kapanış (outro) sunucu anonsu da pakete girer
const OUTRO_SECONDS = 2.4
const outroFile = path.join(audioDir, 'outro.wav')
if (await makeWav(outroFile, OUTRO_SECONDS, 520)) {
  audioMap.outro = { kind: 'outro', file: 'audio/outro.wav', durationSeconds: OUTRO_SECONDS }
  made++
}
for (const sfx of ['tick.wav', 'tick-final.wav', 'gong.wav', 'correct.wav', 'pencil.wav', 'finish.wav']) {
  await makeWav(path.join(sfxDir, sfx), 0.25, 900)
}
eq(made, items.length * 2 + 2, 'faz 2: sunucu klipleri hazır (soru + cevap + tek CTA + kapanış)')

const content = { ...SAMPLE_QUIZ, audio: audioMap }
const timeline = timelineFor('quiz', content, DEFAULT_RENDER)
const clips = collectExportClips({
  template: 'quiz',
  content,
  timeline,
  voice: { ...DEFAULT_SETTINGS.voice, enabled: true, sfxEnabled: true, volume: 1, sfxVolume: 0.8 },
  render: DEFAULT_RENDER,
  bundleDir,
  durationSeconds: timeline.totalFrames / timeline.fps
})
ok(clips.length > 0, 'faz 2: miks girdileri toplandı', `${clips.length} klip`)
const ctaClips = clips.filter((c) => c.file.endsWith('q1-cta.wav'))
eq(ctaClips.length, 1, 'faz 2: CTA mikste TEK kez')
eq(
  clips.filter((c) => c.file.includes('-answer.wav')).length,
  items.length,
  'faz 2: her sorunun cevap sesi mikste'
)
ok(
  clips.every((c) => Number.isFinite(c.startSeconds) && c.startSeconds >= 0),
  'faz 2: tüm kliplerin başlangıcı geçerli'
)
ok(
  clips.filter((c) => c.priority === 2).length >= items.length * 2,
  'faz 2: sunucu sesleri yüksek öncelikli (efekt kırpımında korunur)'
)

// v1.0.3: kapanış ekranı SESLİ — outro anonsu + tamamlama efekti mikste
const outroClips = clips.filter((c) => c.file.endsWith('outro.wav'))
eq(outroClips.length, 1, 'faz 2: kapanış (outro) anonsu mikste TEK kez')
ok(
  Math.abs(outroClips[0].startSeconds - timeline.outroStart / timeline.fps) < 0.02,
  'faz 2: outro anonsu kapanış ekranıyla aynı anda başlıyor',
  `${outroClips[0].startSeconds.toFixed(2)}s ≈ ${(timeline.outroStart / timeline.fps).toFixed(2)}s`
)
eq(outroClips[0].priority, 2, 'faz 2: outro sunucu sesi yüksek öncelikli (kırpılmaz)')
ok(
  clips.some((c) => c.file.endsWith('finish.wav') && Math.abs(c.startSeconds - timeline.outroStart / timeline.fps) < 0.02),
  'faz 2: kapanış efekti (finish.wav) outro açılışında'
)
ok(
  timeline.outroEnd - timeline.outroStart >= Math.round(OUTRO_SECONDS * timeline.fps),
  'faz 2: kapanış ekranı outro klibini kesecek kadar kısa değil',
  `${((timeline.outroEnd - timeline.outroStart) / timeline.fps).toFixed(2)}s ekran ≥ ${OUTRO_SECONDS}s klip`
)
ok(
  outroClips[0].startSeconds + OUTRO_SECONDS <= timeline.totalFrames / timeline.fps + 0.05,
  'faz 2: outro anonsu video süresi içinde bitiyor'
)

const tempAudio = path.join(tmpDir, 'temp_audio.wav')
const mix = await buildExportAudio(clips, tempAudio, timeline.totalFrames / timeline.fps)
ok(mix.ok, 'faz 2: temp_audio.wav üretildi', `${mix.clips} klip`)
ok(fs.existsSync(tempAudio) && fs.statSync(tempAudio).size > 1024, 'faz 2: WAV > 1 KB', `${fs.statSync(tempAudio).size} B`)
const head = fs.readFileSync(tempAudio).subarray(0, 12)
ok(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WAVE', 'faz 2: geçerli RIFF/WAV başlığı')
const wavProbe = await probeMediaRetry(tempAudio)
eq(wavProbe.sampleRate, 44100, 'faz 2: 44.1 kHz')
eq(wavProbe.channels, 2, 'faz 2: stereo')
ok(
  Math.abs(wavProbe.duration - timeline.totalFrames / timeline.fps) < 1.0,
  'faz 2: ses süresi video süresiyle eşleşiyor',
  `${wavProbe.duration.toFixed(2)}s vs ${(timeline.totalFrames / timeline.fps).toFixed(2)}s`
)

// hiç klip yoksa sessiz stereo ray (seslendirme kapalı senaryosu)
const silentWav = path.join(tmpDir, 'silent.wav')
const silentMix = await buildExportAudio([], silentWav, 2)
ok(silentMix.ok && fs.existsSync(silentWav), 'faz 2: klip yoksa sessiz stereo ray üretilir')

/* ------------------------------------------------------------------ */
/* 3) FAZ 3 — mux + doğrulama                                            */
/* ------------------------------------------------------------------ */
const finalMp4 = path.join(tmpDir, 'final.mp4')
const mux = await muxFaststart(tempVideo, finalMp4, tempAudio)
ok(mux.ok, 'faz 3: hedef MP4 paketlendi', mux.ok ? '' : ffmpegStderrTail(4))
const finalProbe = await probeMediaRetry(finalMp4)
ok(finalProbe.ok, 'faz 3: çıktı ffprobe’dan geçer', `${finalProbe.width}x${finalProbe.height}`)
eq(finalProbe.videoCodec, 'h264', 'faz 3: video H.264 (yeniden kodlanmadı)')
ok(Boolean(finalProbe.audioCodec), 'faz 3: ses rayı var', `${finalProbe.audioCodec} ${finalProbe.sampleRate}Hz/${finalProbe.channels}ch`)
eq(finalProbe.sampleRate, 44100, 'faz 3: ses 44.1 kHz')
eq(finalProbe.channels, 2, 'faz 3: ses stereo')
ok(fs.statSync(finalMp4).size > 10240, 'faz 3: dosya boyutu anlamlı', `${(fs.statSync(finalMp4).size / 1024).toFixed(0)} KB`)

// faststart: moov kutusu mdat’ten ÖNCE gelmeli (Reels/web akışı)
const buf = fs.readFileSync(finalMp4)
const moov = buf.indexOf('moov')
const mdat = buf.indexOf('mdat')
ok(moov > 0 && mdat > 0 && moov < mdat, 'faz 3: +faststart (moov < mdat)', `moov@${moov} mdat@${mdat}`)

// --- hata yolu: gerçek FFmpeg stderr kuyruğu kullanıcıya gösterilir
const bad = await muxFaststart(path.join(tmpDir, 'does-not-exist.mp4'), path.join(tmpDir, 'bad.mp4'), tempAudio)
ok(!bad.ok, 'olmayan girdi → mux başarısız')
ok(ffmpegStderrTail(15).length > 10, 'hata mesajı gerçek FFmpeg stderr (son 15 satır)', ffmpegStderrTail(2).split('\n')[0]?.slice(0, 70))

// --- temizlik
try {
  fs.rmSync(tmpDir, { recursive: true, force: true })
} catch {
  /* yoksay */
}

console.log(fail === 0 ? 'RENDER PHASES OK' : `RENDER PHASES FAIL (${fail})`)
process.exit(fail ? 1 : 0)
