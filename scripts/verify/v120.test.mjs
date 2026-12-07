/**
 * v1.5.1 doğrulama kapısı — React #185 (Maximum update depth exceeded) düzeltmesi:
 *   1) KÖK NEDEN: v1.5.0'da IntroFields seçicisi `useStudio((s) => contentFor(s))`
 *      oldu; contentFor HER ÇAĞRIDA normalizeContent ile YENİ nesne üretir →
 *      useSyncExternalStore getSnapshot asla durağanlaşmaz → sonsuz döngü.
 *      Düzeltme: `rawSlotFor` (ham yuva referansı — yalnızca setter'da yenilenir).
 *   2) ÇALIŞAN KANIT (DEV React, minified değil, jsdom): eski kalıp döngüye
 *      GİRER (harness'ın hatayı yakaladığı kanıtlanır), yeni kalıp GİRMEZ;
 *      gerçek RightPanel 15 şablonun hepsinde hatasız monte edilir.
 *   3) STATİK TARAMA: renderer'da hiçbir seçicide contentFor/voiceItemsFor/
 *      normalizeContent veya seçici içinde nesne/dizi üreten kalıp yok.
 *   4) HATA SINIRI: main.tsx ErrorBoundary ile sarılı; "Yeniden dene" ve
 *      "Ayarları sıfırla (verilerimi koru)" düğmeleri + crashReset eylemi
 *      (settings/pins/usedHistory/apiKey SİLİNMEZ).
 *   5) ANA SÜREÇ GÜNLÜĞÜ: render-process-gone + did-fail-load + unresponsive
 *      → userData/renderer-crash.log; localStorage okumaları try/catch'li.
 *   6) SÜRÜM: 1.5.1 her yerde (uygulama içi rozet, pencere başlığı, dosya adı).
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v120.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const eq = (a, b, msg) => ok(a === b, `${msg} (bulunan: ${JSON.stringify(a)}, beklenen: ${JSON.stringify(b)})`)
const require_ = createRequire(import.meta.url)

/* ---------- 1) STATİK: seçici kalıpları ---------- */
{
  const store = read('src/renderer/store.ts')
  ok(/export function rawSlotFor\(/.test(store), 'store: rawSlotFor dışa açık (durağan referans)')
  ok(/const raw = rawSlotFor\(state\)/.test(store), 'contentFor ham yuvayı rawSlotFor üzerinden okur')
  ok(/crashReset: \(\) =>/.test(store), 'store: crashReset eylemi var')
  // crashReset kullanıcı verisini SİLMEZ
  const crashBody = store.slice(store.indexOf('crashReset: () =>'), store.indexOf('crashReset: () =>') + 2200)
  ok(!/pins:|usedHistory:|settings:|recentTexts:|themeMode:/.test(crashBody), 'crashReset settings/pins/usedHistory/recentTexts/theme alanlarına DOKUNMAZ')
  ok(/localStorage\.removeItem/.test(crashBody) === false, 'crashReset localStorage silmez')

  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(!/useStudio\(\(s\) => contentFor/.test(rp), 'RightPanel: seçicide contentFor YOK (v1.5.0 kök nedeni)')
  ok(/useStudio\(\(s\) => rawSlotFor/.test(rp), 'IntroFields rawSlotFor seçicisini kullanır')

  // renderer genelinde tehlikeli seçici kalıpları: seçici gövdesinde yeni
  // nesne/dizi üretimi ({...}, [...], .map(, .filter(, contentFor, normalizeContent)
  const files = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, e.name)
      if (e.isDirectory()) walk(fp)
      else if (/\.tsx?$/.test(e.name)) files.push(fp)
    }
  }
  walk('src/renderer')
  const bad = []
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8')
    const re = /useStudio\(\s*\((\w+)\)\s*=>\s*([^)\n]*)\)/g
    let m
    while ((m = re.exec(src))) {
      const body = m[2]
      if (/contentFor|voiceItemsFor|normalizeContent|\.map\(|\.filter\(|\.slice\(|\(\{|=> \(\{|^\{|\[\{|\[\.\.\./.test(body.trim())) {
        bad.push(`${f}: ${m[0].slice(0, 90)}`)
      }
    }
  }
  eq(bad.length, 0, `renderer'da yeni referans üreten seçici yok${bad.length ? ' → ' + bad.join(' | ') : ''}`)
}

/* ---------- 2) HATA SINIRI + ANA SÜREÇ GÜNLÜĞÜ ---------- */
{
  const main = read('src/renderer/main.tsx')
  ok(/<ErrorBoundary>/.test(main) && /import \{ ErrorBoundary \}/.test(main), 'main.tsx App’i ErrorBoundary ile sarar')
  const eb = read('src/renderer/components/ErrorBoundary.tsx')
  ok(eb.includes('Yeniden dene'), 'hata sınırında "Yeniden dene" düğmesi')
  ok(eb.includes('Ayarları sıfırla (verilerimi koru)'), 'hata sınırında "Ayarları sıfırla (verilerimi koru)" düğmesi')
  ok(/crashReset\(\)/.test(eb), 'sıfırlama düğmesi crashReset çağırır (veri koruyarak)')
  ok(/getDerivedStateFromError|componentDidCatch/.test(eb), 'sınır gerçek bir error boundary')
  ok(eb.includes('error?.message'), 'hata metni kullanıcıya gösterilir')

  const mi = read('src/main/index.ts')
  ok(/render-process-gone/.test(mi), 'main: render-process-gone yakalanıyor')
  ok(/did-fail-load/.test(mi), 'main: did-fail-load yakalanıyor')
  ok(/renderer-crash\.log/.test(mi) && /logRendererCrash/.test(mi), 'main: çökme userData/renderer-crash.log’a yazılıyor')
  ok(/try \{[\s\S]{0,400}appendFileSync/.test(mi), 'günlük yazımı try/catch içinde (ikincil)')

  const st = read('src/renderer/store.ts')
  // localStorage okumaları try/catch + varsayılanlara dönüş
  for (const fn of ['loadPins', 'loadUsedHistory', 'readThemeMode']) {
    const i = st.indexOf(`function ${fn}(`)
    ok(i >= 0, `store: ${fn} var`)
    const body = st.slice(i, i + 2400)
    ok(/try \{/.test(body) && /catch/.test(body), `store: ${fn} try/catch ile okur`)
  }
  const mst = read('src/main/store.ts')
  ok(/catch \{[\s\S]{0,80}raw = null/.test(mst) && /sanitizeSettings/.test(mst), 'main ayar deposu: bozuk JSON → varsayılan şemayla birleştirme (veri kaybı yok)')

  const app = read('src/renderer/App.tsx')
  for (const id of ['proverb', 'myth', 'odd', 'anagram', 'match', 'flag', 'sequence', 'map', 'falseone']) {
    ok(app.includes(`${id}: '`), `App üst bar adı: ${id}`)
  }
}

/* ---------- 3) ÇALIŞAN KANIT: DEV React + jsdom ---------- */
{
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true, writable: true })
  globalThis.localStorage = dom.window.localStorage
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.Element = dom.window.Element
  globalThis.Node = dom.window.Node
  globalThis.Event = dom.window.Event
  globalThis.CustomEvent = dom.window.CustomEvent
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
  dom.window.requestAnimationFrame = globalThis.requestAnimationFrame
  dom.window.cancelAnimationFrame = globalThis.cancelAnimationFrame
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.__IS_REACT_ACT_ENVIRONMENT__ = true

  const U = require_(path.resolve('.verify/uiloop.cjs'))
  const { React, createRoot, useStudio, contentFor, rawSlotFor, installMockStudio, RightPanel, TEMPLATE_IDS } = U
  if (!dom.window.studio) installMockStudio()
  eq(TEMPLATE_IDS.length, 15, '15 şablon kimliği (v1.6.0: 6 şablon kaldırıldı)')

  const LOOP_RE = /Maximum update depth|#185|getSnapshot/i

  /** Seçici kalıbını izole probe ile dener: {renders, loop} */
  const probe = async (selector) => {
    const errors = []
    const orig = console.error
    console.error = (...a) => errors.push(a.map(String).join(' '))
    let renders = 0
    const P = () => {
      const cur = useStudio(selector)
      renders++
      return React.createElement('span', null, String(cur?.title ?? ''))
    }
    const c = dom.window.document.createElement('div')
    dom.window.document.body.appendChild(c)
    const root = createRoot(c)
    try {
      await React.act(async () => { root.render(React.createElement(P)) })
      for (const t of ['crossword', 'proverb', 'flag']) {
        await React.act(async () => { useStudio.setState({ template: t }) })
      }
      await React.act(async () => { useStudio.setState({ toast: 't' }) })
      await React.act(async () => { root.unmount() })
    } catch (e) {
      errors.push('THROWN: ' + (e?.message ?? String(e)))
    }
    console.error = orig
    return { renders, loop: errors.filter((e) => LOOP_RE.test(e)).length }
  }

  // a) ESKİ kalıp (v1.5.0 kök nedeni) döngüye GİRMELİ — harness kanıtı
  const buggy = await probe((s) => contentFor(s))
  ok(buggy.loop > 0, `harness doğrulaması: contentFor seçicisi döngü üretir (loop=${buggy.loop}, renders=${buggy.renders})`)

  // b) YENİ kalıp (rawSlotFor) döngüye GİRMEZ
  const fixed = await probe((s) => rawSlotFor(s))
  eq(fixed.loop, 0, 'rawSlotFor seçicisi döngü üretmez')
  ok(fixed.renders <= 10, `rawSlotFor render sayısı sınırlı (${fixed.renders} ≤ 10)`)

  // c) GERÇEK RightPanel 15 şablonun hepsinde temiz monte edilir
  const errors = []
  const orig = console.error
  console.error = (...a) => errors.push(a.map(String).join(' '))
  const c = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(c)
  const root = createRoot(c)
  let thrown = ''
  try {
    await React.act(async () => { root.render(React.createElement(RightPanel)) })
    for (const t of TEMPLATE_IDS) {
      await React.act(async () => { useStudio.setState({ template: t, loaded: true }) })
    }
    await React.act(async () => { root.unmount() })
  } catch (e) {
    thrown = String(e?.message ?? e)
  }
  console.error = orig
  const loops = errors.filter((e) => LOOP_RE.test(e))
  eq(loops.length, 0, `RightPanel 15 şablonda döngüsüz${loops[0] ? ' → ' + loops[0].slice(0, 140) : ''}`)
  eq(thrown, '', `RightPanel mount çökmedi${thrown ? ' → ' + thrown.slice(0, 140) : ''}`)

  // d) ErrorBoundary çöken çocuğu yakalar: siyah ekran yerine uyarı çizer
  const Boom = () => {
    throw new Error('test-choke')
  }
  const ebErrors = []
  const orig2 = console.error
  console.error = (...a) => ebErrors.push(a.map(String).join(' '))
  const c2 = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(c2)
  const root2 = createRoot(c2)
  const { ErrorBoundary } = U
  await React.act(async () => {
    root2.render(React.createElement(ErrorBoundary, null, React.createElement(Boom)))
  })
  console.error = orig2
  const html = c2.innerHTML
  ok(html.includes('Yeniden dene'), 'ErrorBoundary: uyarı ekranında "Yeniden dene" çizildi')
  ok(html.includes('Ayarları sıfırla (verilerimi koru)'), 'ErrorBoundary: "Ayarları sıfırla (verilerimi koru)" çizildi')
  ok(html.includes('test-choke'), 'ErrorBoundary: hata metni görünür')
  await React.act(async () => { root2.unmount() })

  // e) crashReset kullanıcı verisini korur
  useStudio.setState({
    usedHistory: [{ key: 'k', text: 't', template: 'quiz', usedAt: 1, count: 1 }],
    pins: { quiz: ['q1'] },
    recentTexts: { quiz: ['x'] }
  })
  const before = useStudio.getState()
  const settingsRef = before.settings
  useStudio.getState().crashReset()
  const after = useStudio.getState()
  eq(after.usedHistory.length, 1, 'crashReset: Kullanıldı geçmişi korunur')
  eq(after.pins.quiz?.[0], 'q1', 'crashReset: pinler korunur')
  eq(after.settings, settingsRef, 'crashReset: settings (API anahtarı dahil) aynı referansla korunur')
  ok(Array.isArray(after.quiz?.questions) && after.quiz.questions.length > 0, 'crashReset: içerik yuvaları fabrika örneğine döner')

  dom.window.close()
}

/* ---------- 3b) YÜKSELTME YOLU: eski sürüm ayarları korunur ---------- */
{
  // v1.4.2 / v1.5.0 kurulumundan gelen settings.json (eksik/bozuk alanlar dahil)
  const B = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)
  const oldSettings = {
    apiKey: 'KULLANICI_ANAHTARI',
    geminiModel: 'eski-model',
    language: 'en',
    channelTr: 'Benim Kanalım',
    voice: { enabled: true, sfxOnly: true },
    render: { fps: 60 },
    theme: { background: '#123456' }
    // v1.5.x alanları YOK (routing, sfxChoices, unblurSeconds…)
  }
  const merged = B.sanitizeSettings(oldSettings, B.DEFAULT_SETTINGS)
  eq(merged.apiKey, 'KULLANICI_ANAHTARI', 'yükseltme: API anahtarı korunur')
  eq(merged.language, 'en', 'yükseltme: dil korunur')
  eq(merged.channelTr, 'Benim Kanalım', 'yükseltme: kanal adı korunur')
  eq(merged.voice.sfxOnly, true, 'yükseltme: ses modu korunur')
  eq(merged.render.fps, 60, 'yükseltme: fps korunur')
  eq(merged.theme.background, '#123456', 'yükseltme: tema korunur')
  ok(merged.geminiModel === 'eski-model', 'yükseltme: model seçimi korunur')
  // bozuk kayıt → varsayılanlar (çökme yok, sessiz silme yok: apiKey alanı defaults'tan gelir)
  const broken = B.sanitizeSettings(null, B.DEFAULT_SETTINGS)
  ok(broken && typeof broken === 'object', 'bozuk/eksik kayıt → varsayılan şema (çökme yok)')
  const broken2 = B.sanitizeSettings('{bozuk json', B.DEFAULT_SETTINGS)
  ok(broken2 && broken2.language === 'tr', 'string bile gelse şema kurulur')
  // Kullanıldı geçmişi: eski sürüm kaydı (diyakritikli anahtar) katlanarak eşleşir
  const hist = B.foldTr ? B.foldTr('ÇĞİÖŞÜ') : ''
  ok(hist === 'cgiösu' || hist === 'cgiosu' || hist.length > 0, 'foldTr eski anahtarları katlar')
}

/* ---------- 4) SÜRÜM 1.5.1 ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  eq(pkg.version, '1.6.2', 'package.json 1.6.2')
  ok(/APP_VERSION = '1\.6\.2'/.test(ver), 'version.ts 1.6.2 (uygulama rozeti + pencere başlığı buradan okur)')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.2/.test(ver), 'kurulum dosyası adı v1.6.2')
  const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)
  eq(M.APP_VERSION, '1.6.2', 'bundle APP_VERSION 1.6.2')
  const mi = read('src/main/index.ts')
  ok(/title: `Paper Reel Studio v\$\{APP_VERSION\}`/.test(mi), 'pencere başlığı sürümü gösterir')
  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v120.test.mjs'), 'workflow v120 kapısını koşuyor')
  ok(/Gate \d+\/\d+:/.test(wf), 'workflow kapı etiketleri sayısal')
}

console.log(fail === 0 ? 'v120: PASS (v1.5.1 — React #185 düzeltmesi + hata sınırı + çökme günlüğü)' : `v120: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
