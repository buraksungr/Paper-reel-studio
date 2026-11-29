/**
 * MP4 export hattının 2. ve 3. fazını GERÇEK ffmpeg/ffprobe ile doğrular:
 *
 *   temp_video.mp4 → temp_audio.wav (44.1 kHz stereo PCM) → hedef MP4
 *   (-c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest)
 *
 * Kaynak video verilmezse (SRC_VIDEO) ffmpeg ile 1080x1920 test videosu
 * üretilir; ffmpeg hiç çalışmıyorsa test KIRMIZI YAKMAZ, atlanır (CI'da
 * Windows ikilileri mevcut olduğunda tam olarak koşar).
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const { binariesInfo, extractAudioWav, ffmpegStderrTail, muxFaststart, probeMediaRetry } = require(
  path.join(VERIFY_DIR, 'media.cjs')
)

let fail = 0
const ok = (cond, label, extra = '') => {
  if (!cond) {
    console.log('FAIL', label, extra)
    fail++
  } else console.log('✓', label, extra ? `→ ${extra}` : '')
}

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

const tmpDir = path.join(process.env.VERIFY_TMP ?? os.tmpdir(), 'prs-verify-phases')
fs.mkdirSync(tmpDir, { recursive: true })

// --- faz 1 girdisi: gerçek bir 1080x1920 H.264 + AAC video (varsa render çıktısı)
let src = process.env.SRC_VIDEO || ''
if (!src || !fs.existsSync(src)) {
  src = path.join(tmpDir, 'temp_video.mp4')
  const gen = await run(bins.ffmpeg, [
    '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=4',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=4',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', src
  ])
  if (gen.code !== 0) {
    console.log('SKIP render-phases: ffmpeg çalıştırılamadı (bu ortamda ikili yok) →', gen.stderr.split('\n').slice(-2).join(' | '))
    process.exit(0)
  }
}
ok(fs.existsSync(src), 'faz 1 girdisi (geçici video) hazır', src)

const tempAudio = path.join(tmpDir, 'temp_audio.wav')
const finalMp4 = path.join(tmpDir, 'final.mp4')
for (const f of [tempAudio, finalMp4]) if (fs.existsSync(f)) fs.unlinkSync(f)

const probe = await probeMediaRetry(src)
ok(probe.ok, 'faz 1: geçici video ffprobe’dan geçer', `${probe.width}x${probe.height} ${probe.videoCodec} ${probe.duration.toFixed(2)}s`)

// --- faz 2: ses rayı 44.1 kHz stereo PCM WAV’a çıkarılır
const audio = await extractAudioWav(src, tempAudio, probe.duration)
ok(audio.ok, 'faz 2: temp_audio.wav üretildi', audio.silent ? '(sessiz yedek)' : '(gerçek miks)')
ok(fs.existsSync(tempAudio) && fs.statSync(tempAudio).size > 1024, 'faz 2: WAV > 1 KB', `${fs.statSync(tempAudio).size} B`)
const head = fs.readFileSync(tempAudio).subarray(0, 12)
ok(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WAVE', 'faz 2: geçerli RIFF/WAV başlığı')
const wavProbe = await probeMediaRetry(tempAudio)
ok(wavProbe.sampleRate === 44100 && wavProbe.channels === 2, 'faz 2: 44.1 kHz stereo', `${wavProbe.sampleRate}Hz/${wavProbe.channels}ch`)
ok(Math.abs(wavProbe.duration - probe.duration) < 1.0, 'faz 2: süre videoyla eşleşiyor', `${wavProbe.duration.toFixed(2)}s vs ${probe.duration.toFixed(2)}s`)

// --- faz 3: mux (video kopyalanır, ses AAC 192k, +faststart)
const mux = await muxFaststart(src, finalMp4, tempAudio)
ok(mux.ok, 'faz 3: hedef MP4 paketlendi', mux.ok ? '' : ffmpegStderrTail(4))
const finalProbe = await probeMediaRetry(finalMp4)
ok(finalProbe.ok, 'faz 3: çıktı ffprobe’dan geçer', `${finalProbe.width}x${finalProbe.height}`)
ok(finalProbe.videoCodec === 'h264', 'faz 3: video H.264 (yeniden kodlanmadı)', finalProbe.videoCodec)
ok(Boolean(finalProbe.audioCodec), 'faz 3: ses rayı var', `${finalProbe.audioCodec} ${finalProbe.sampleRate}Hz/${finalProbe.channels}ch`)
ok(finalProbe.sampleRate === 44100 && finalProbe.channels === 2, 'faz 3: ses 44.1 kHz stereo')
ok(fs.statSync(finalMp4).size > 10240, 'faz 3: dosya boyutu anlamlı', `${(fs.statSync(finalMp4).size / 1024).toFixed(0)} KB`)

// faststart: moov kutusu mdat’ten ÖNCE gelmeli (Reels/web akışı)
const buf = fs.readFileSync(finalMp4)
const moov = buf.indexOf('moov')
const mdat = buf.indexOf('mdat')
ok(moov > 0 && mdat > 0 && moov < mdat, 'faz 3: +faststart (moov < mdat)', `moov@${moov} mdat@${mdat}`)

// --- ses rayı olmayan video: sessiz stereo yedek devreye girmeli
const silentSrc = path.join(tmpDir, 'video-only.mp4')
const noAudioGen = await run(bins.ffmpeg, [
  '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', silentSrc
])
if (noAudioGen.code === 0) {
  const silentWav = path.join(tmpDir, 'silent.wav')
  const silent = await extractAudioWav(silentSrc, silentWav, 2)
  ok(silent.ok && silent.silent, 'sessiz video → sessiz stereo WAV yedeği (SFX-only durum da geçerli)')
  const silentMux = path.join(tmpDir, 'silent-final.mp4')
  const mux2 = await muxFaststart(silentSrc, silentMux, silentWav)
  const probe2 = await probeMediaRetry(silentMux)
  ok(mux2.ok && probe2.ok && Boolean(probe2.audioCodec), 'sessiz rayla da MP4 ses rayı içerir', probe2.audioCodec ?? '')
} else {
  console.log('✓ sessiz-video senaryosu atlandı (test videosu üretilemedi)')
}

// --- hata yolu: gerçek FFmpeg stderr kuyruğu kullanıcıya gösterilir
const bad = await muxFaststart(path.join(tmpDir, 'does-not-exist.mp4'), path.join(tmpDir, 'bad.mp4'), tempAudio)
ok(!bad.ok, 'olmayan girdi → mux başarısız')
ok(ffmpegStderrTail(15).length > 10, 'hata mesajı gerçek FFmpeg stderr (son 15 satır)', ffmpegStderrTail(2).split('\n')[0]?.slice(0, 70))

console.log(fail === 0 ? 'RENDER PHASES OK' : `RENDER PHASES FAIL (${fail})`)
process.exit(fail ? 1 : 0)
