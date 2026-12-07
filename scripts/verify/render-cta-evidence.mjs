import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bundle } from '@remotion/bundler'
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer'
import chromium from '@sparticuz/chromium'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const M = await import(pathToFileURL(path.join(root, '.verify/builders.mjs')).href)
const out = path.join(root, 'artifacts/v1.6.4/visual-proof')
// The sandbox lacks system NSS/NSPR; Sparticuz supplies compatible libraries in /tmp/al2023/lib.
process.env.LD_LIBRARY_PATH = `/tmp/al2023/lib:${process.env.LD_LIBRARY_PATH ?? ''}`
fs.mkdirSync(out, { recursive: true })
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/video/entry.ts'), outDir: path.join(root, 'resources/remotion-bundle'), publicDir: path.join(root, 'assets'), publicPath: null,
  webpackOverride: (config) => ({ ...config, resolve: { ...config.resolve, alias: { ...(config.resolve?.alias ?? {}), '@shared': path.join(root, 'src/shared') } } }) })
const cases = [
  ['FalseOneReel', 'falseone', M.SAMPLE_FALSE_ONE, M.buildFalseOneTimeline],
  ['MythReel', 'myth', M.SAMPLE_MYTH, M.buildMythTimeline],
  ['FlagReel', 'flag', M.SAMPLE_FLAG, M.buildFlagTimeline]
]
for (const [id, name, sample, build] of cases) {
  const content = { ...sample, audio: {}, ctaMessage: M.defaultCtaText('tr') }
  const render = { ...M.DEFAULT_SETTINGS.render, fps: 30 }
  const timeline = build(content, { render })
  const first = timeline.items[0]
  const props = { content, render, lang: 'tr', channel: 'CluePaperTR', theme: M.DEFAULT_SETTINGS.theme,
    voice: { ...M.DEFAULT_SETTINGS.voice, enabled: false, sfxEnabled: false, sfxVolume: 0 } }
  const browserExecutable = await chromium.executablePath()
  const chromiumOptions = { args: chromium.args }
  const composition = await selectComposition({ serveUrl, id, inputProps: props, browserExecutable, chromiumOptions })
  const outputLocation = path.join(out, `${name}-silent-proof.mp4`)
  await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation, inputProps: props,
    frameRange: [first.ctaStart, first.end - 1], audioCodec: null, browserExecutable, chromiumOptions, logLevel: 'error' })
  const positions = [
    ['cta', first.ctaStart + Math.floor((first.ctaEnd - first.ctaStart) / 2)],
    ['answer', first.revealStart + Math.min(3, Math.max(0, first.end - first.revealStart - 1))],
    ['answer-late', Math.max(first.revealStart, first.end - 2)]
  ]
  for (const [label, absoluteFrame] of positions) {
    const jpeg = path.join(out, `${name}-${label}.jpg`)
    await renderStill({ composition, serveUrl, output: jpeg, frame: absoluteFrame, inputProps: props, browserExecutable, chromiumOptions, imageFormat: 'jpeg', logLevel: 'error' })
    if (!fs.existsSync(jpeg)) throw new Error(`frame extraction failed: ${name}/${label}`)
    console.log(`${name}: CTA ${first.ctaStart}–${first.ctaEnd}, answer ${first.revealStart}–${first.end}, extracted ${label} at absolute frame ${absoluteFrame}`)
  }
  const probe = spawnSync(path.join(root, 'resources/ffmpeg/ffprobe'), ['-v','error','-show_entries','stream=codec_type:format=duration','-of','default=noprint_wrappers=1',outputLocation], { encoding:'utf8' })
  if (probe.status !== 0 || /codec_type=audio/.test(probe.stdout)) throw new Error(`${name} proof must be silent; ffprobe: ${probe.stdout} ${probe.stderr}`)
  const duration = probe.stdout.match(/duration=([0-9.]+)/)?.[1] ?? 'unknown'
  console.log(`${outputLocation}: duration ${duration} s, video-only stream verified`)
  if (name === 'falseone') {
    const partContent = { ...content, partIndex: 2, partCount: 2 }
    const partProps = { ...props, content: partContent }
    const partTimeline = build(partContent, { render })
    const partFirst = partTimeline.items[0]
    if (partFirst.ctaStart !== undefined) throw new Error('part 2 unexpectedly contains CTA')
    const partComposition = await selectComposition({ serveUrl, id, inputProps: partProps, browserExecutable, chromiumOptions })
    const partMp4 = path.join(out, 'falseone-part2-no-cta-proof.mp4')
    await renderMedia({ composition: partComposition, serveUrl, codec: 'h264', outputLocation: partMp4, inputProps: partProps,
      frameRange: [partFirst.countdownStart, partFirst.end - 1], audioCodec: null, browserExecutable, chromiumOptions, logLevel: 'error' })
    await renderStill({ composition: partComposition, serveUrl, output: path.join(out, 'falseone-part2-answer.jpg'), frame: partFirst.revealStart + 8,
      inputProps: partProps, browserExecutable, chromiumOptions, imageFormat: 'jpeg', logLevel: 'error' })
    const p2probe = spawnSync(path.join(root, 'resources/ffmpeg/ffprobe'), ['-v','error','-show_entries','stream=codec_type','-of','default=noprint_wrappers=1',partMp4], { encoding:'utf8' })
    if (p2probe.status !== 0 || /codec_type=audio/.test(p2probe.stdout)) throw new Error('part 2 evidence must be silent')
    console.log(`falseone part 2: CTA absent; first answer ${partFirst.revealStart}–${partFirst.end}; video-only stream verified`)
  }
}
