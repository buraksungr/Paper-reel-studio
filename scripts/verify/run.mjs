/**
 * Çevrimdışı doğrulama kapıları (regression gates).
 *
 * `npm run verify` tüm kapıları sırayla çalıştırır:
 *   1) builders.test.mjs      — 6 zaman çizelgesi + düşmanca girdiler (çökme yok)
 *   2) tts.test.mjs           — Edge ses eşlemesi (TR/EN), retry, klip doğrulama
 *   3) keypool.test.mjs       — v1.0.4: çoklu ücretsiz anahtar havuzu + rotasyon
 *   4) vo-cta.test.mjs        — sunucu ağzı metinler, TEK seferlik CTA, dinamik fazlar
 *   5) v105.test.mjs        — SFX-only, giriş kartı, TTS saflığı, şeffaf PNG/ICO
 *                              (v1.0.5 kapıları; tur zinciri + fotoğraf çapası
 *                              v1.6.0'da kaldırılan şablonlarla birlikte çıktı)
 *   6) v106.test.mjs        — v1.0.6: sıkı tempo pencereleri, tempo sıralaması,
 *                              SFX paketleri, displayTopic, Zorluk kutusu, düello dengesi
 *   7) v107.test.mjs        — v1.0.7: düello yön doğrulama, Passaparola Part 1/2,
 *                              güvenli alan/sahne, tam ad ızgarası, kapak PNG, Durdur/İptal
 *   8) v108.test.mjs        — v1.0.8: SÜRE rozeti, çark geometrisi, başlık boşlukları,
 *                              Bilgi Çarkı fact-check geçişi
 *   9) v110.test.mjs        — v1.1.0: taşıma modu, kademeli netleşme, çark yığını,
 *                              tam ipucu listesi
 *  10) v111.test.mjs        — v1.1.1: tam tuval karartma/doku, kesin harfle
 *                              başlar (contains yok), otomatik harf düzeltme
 *  11) v112.test.mjs        — v1.2.0: sağlayıcı yönlendirme/failover, pin
 *                              birleştirme, kullanım geçmişi, çeşitlilik, pipeline
 *  12) v113.test.mjs        — v1.2.1: cevap sızıntısı doğrulayıcısı +
 *                              Kullanıldı qKey/aKey kalıcılığı ve sert filtre
 *  13) v114.test.mjs        — v1.3.0: spreadsheet inşaası + katlamalı
 *                              Kullanıldı anahtarları + compose-sonrası filtre
 *  14) v115.test.mjs        — v1.3.1: Bilgi Çarkı tam tur sayısı (targetCount
 *                              compose, parçalı tamamlama, ikinci sayaç=1)
 *  15) v116.test.mjs        — v1.4.0: Ünlü Tanı seslendirme akışı + genel
 *                              parça bölme (1..10, "Tümünü dışa aktar")
 *  16) v117.test.mjs        — v1.4.1: Bilgi Çarkı sade seslendirme + parça
 *                              geçiş konuşmaları + Template konu sütunu + React #300
 *  17) v118.test.mjs        — v1.4.2: Ünlü Tanı portre efektleri (gerçek
 *                              nokta baskı/keskin piksel/yakın kesit) + MP4 kalitesi
 *  18) v119.test.mjs        — v1.5.0: yeni şablonlar (kayıt defteri, yerel
 *                              üretici, zaman çizelgeleri, ses anahtarları,
 *                              Template Yükle, UI kablolaması)
 *  19) v120.test.mjs        — v1.5.1: React #185 düzeltmesi (durağan
 *                              getSnapshot), hata sınırı, çökme günlüğü,
 *                              DEV React + jsdom çalışma kanıtı
 *  20) v121.test.mjs        — v1.5.2: Template Yükle başlık tanıma
 *                              (A-D şıkları, Doğru Şık, Şablon sütunu),
 *                              ayrıntılı hata raporu, örnek CSV, çok
 *                              sayfalı xlsx, BOM/ayraç dayanıklılığı
 *  21) v122.test.mjs        — v1.5.3: ses kilidi (tek ses+model tüm
 *                              projede), kalıcı TTS önbelleği, kota
 *                              durdurması, tr-TR dil kilidi + konuşma
 *                              hazırlığı, sahne-merkezli geri sayım,
 *                              seslendirilen parça köprüleri
 *  22) v123.test.mjs        — v1.5.4: Ülkeyi Bil (eski Bayrak Tanı) —
 *                              paketteki çevrimdışı ülke olguları (GeoNames
 *                              CC BY 4.0 + Dünya Bankası 2025 + flag-icons
 *                              renkleri), genelden özele ipucu motoru,
 *                              cevap sızıntısı denetimi, damga kareleri,
 *                              ipucu seslendirmesi, efektsiz keskin açılış
 *  23) render-phases.test.mjs — MP4 export'un 2. ve 3. fazı (gerçek ffmpeg varsa)
 *  24) v124.test.mjs        — v1.5.5: giriş kartında KAVRAM ŞERİDİ (ayar/metin/
 *                              15 zaman çizelgesi/ses satırı/bölme/miks) +
 *                              Mit mi Gerçek mi? KARAR MÜHRÜ sesleri
 *  25) v125.test.mjs        — v1.6.0: ÜÇ YEREL ŞABLON (Sıradaki Sayı, Harita
 *                              Tanı, Yanlış Hangisi?) + KALDIRILAN ALTI ŞABLONUN
 *                              BEKÇİSİ (Bardakta Top, Çengel Bulmaca, Hızlı İşlem,
 *                              Büyükten Küçüğe, Kelime Tahmini, Mini Sudoku) —
 *                              kayıt defteri, deterministik üreticiler, kodda
 *                              kanıtlanan doğruluk (tek devam/tanınabilir siluet/
 *                              güvenli ifade), veri paketleri + atıf, 3 zaman
 *                              çizelgesi, ses önekleri, Template Yükle, eski
 *                              dosya/kayıt uyarısı + göç, UI kablolaması
 *  26) v126.test.mjs        — v1.6.0 BÖLÜM 2: BİLDİRİLEN SORUNLARIN DÜZELTMESİ
 *                              2.1 İkili Düello (Template Yükle alanları, yön
 *                              ayrıştırması, şablonun KENDİ varsayılan başlığı,
 *                              SABİT kart boyutu + otomatik punto, Template ≡ AI
 *                              görünümü) ve 2.2 Ülkeyi Bil (giriş kartı + kavram
 *                              ≤ 3 sn, ilk ipucu ≤ 1 sn, ipucu aralığı 2–2,5 sn,
 *                              ülke sorusu ≤ 14 sn, ipucu TEKRARI yasağı)
 *
 * Testler kaynak kodu esbuild ile paketleyip düz Node altında çalıştırır;
 * Electron veya internet gerekmez (4. test ffmpeg bulamazsa ATLANIR).
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..')
const outDir = process.env.VERIFY_DIR ?? path.join(root, '.verify')

// Paketleri üret (ayrı çalıştırılabilir: node scripts/verify/build.mjs)
await import('./build.mjs')
fs.mkdirSync(outDir, { recursive: true })

const tests = ['builders.test.mjs', 'tts.test.mjs', 'keypool.test.mjs', 'vo-cta.test.mjs', 'answer-window.test.mjs', 'timeline-cta-gate.test.mjs', 'visual-evidence.test.mjs', 'cta-audio-parity.test.mjs', 'turkish-short-answer-tts.test.mjs', 'answer-carrier.test.mjs', 'v105.test.mjs', 'v106.test.mjs', 'v107.test.mjs', 'v108.test.mjs', 'v110.test.mjs', 'v111.test.mjs', 'v112.test.mjs', 'v113.test.mjs', 'v114.test.mjs', 'v115.test.mjs', 'v116.test.mjs', 'v117.test.mjs', 'v118.test.mjs', 'v119.test.mjs', 'v120.test.mjs', 'v121.test.mjs', 'v122.test.mjs', 'v123.test.mjs', 'v124.test.mjs', 'v125.test.mjs', 'v126.test.mjs', 'render-phases.test.mjs']
let failed = 0
for (const t of tests) {
  const code = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(here, t)], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, VERIFY_DIR: outDir }
    })
    child.on('error', () => resolve(1))
    child.on('close', (c) => resolve(c ?? 1))
  })
  if (code !== 0) {
    failed++
    console.log(`✗ ${t} (exit ${code})`)
  } else console.log(`✓ ${t}`)
}
console.log(failed === 0 ? 'VERIFY OK — tüm kapılar yeşil' : `VERIFY FAIL (${failed} test)`)
process.exit(failed === 0 ? 0 : 1)
