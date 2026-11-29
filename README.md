# Paper Reel Studio

9:16 (1080×1920) yarışma & bulmaca Instagram Reels videoları üreten Windows masaüstü uygulaması.
Electron + Vite + TypeScript + React + Remotion + FFmpeg.

- **Video tasarımı:** retro-editoryal gazete/bulmaca baskısı — krem zemin `#F5F3E8`, saf beyaz kutular,
  keskin ince `#1E1E1E` çerçeveler, sıfır gölge, eğimli kırmızı `#E6392E` rozet; doğru cevaplar canlı
  **yeşil** (`#22C55E` / `#16A34A`) vurguyla açılır. Kullanıcının videoda değiştirebileceği tek görsel
  değişken **arka plan rengidir** (palet + özel HEX).
- **Uygulama arayüzü:** Apple HIG estetiğinde minimalist stüdyo; **Açık/Koyu mod** (tercih yerel saklanır),
  sistem fontu hissi (SF Pro/Inter stack), yumuşak yuvarlatılmış yüzeyler.

## Şablonlar (6 × Remotion 1080×1920, 24/30/60 fps)

1. **Çoktan Seçmeli Yarışma** — soru kartı, sıralı şıklar, kırmızı rozette geri sayım, doğru şık yeşil yanar.
2. **Kare Bulmaca** — numaralı dinamik ızgara, ipuçları, harfler tek tek yazılır, kelime yeşil vurgulanır.
3. **İkili Düello** — iki beyaz kart + retro `VS` rozeti; değerler açılır, kazanan kart yeşil.
4. **Kronolojik Sıralama** — 4 şerit `?` ile gelir; reveal'de doğru sıraya akar, rakam + değer açılır, yeşil onay.
5. **Bardakta Top** — 3 kademeli (yavaş/orta/çok hızlı) deterministik karıştırma; finalde doğru bardak kalkar, yeşil.
6. **Gazete Kupürü: Ünlüyü Tanı** — yüklenen fotoğraf halftone/pixel/zoom efektiyle kupüre girer;
   süre bitince netleşir, isim yeşil etiketle açılır.

## Ses (altyazısız)

- Gemini API anahtarıyla konu → Türkçe JSON içerik; editörde elle düzenlenebilir.
- Ücretsiz TR TTS: Gemini TTS, fallback `edge-tts`. **Videolarda altyazı yoktur.**
- Gömülü/deterministik SFX: kalem çizmesi (yazı), tik-tak (geri sayım), gong (süre bitti),
  çan (doğru cevap), kayma/sürtünme (bardak), kağıt hışırtısı + deklanşör (kupür).

## Render & Paket

- Export: Electron main process → gerçek **1080×1920 H.264 MP4** (ses + SFX miksli),
  canlı yüzde çubuğu, bitince klasörü aç. FFmpeg/FFprobe + headless Chromium pakete gömülü
  (`extraResources`); kullanıcıda Node/FFmpeg gerekmez.
- Özel ikon: `build/icon.ico` (16–256px katmanlı) + `build/icon.png` — pencere, görev çubuğu,
  masaüstü kısayolu ve NSIS kurulumu bu ikonu kullanır.

## Geliştirme

```bash
npm install
npm run build:video     # Remotion bundle → resources/remotion-bundle
npm run dev             # Electron
npm run dev:web         # Tarayıcı UI önizlemesi (mock IPC, light/dark)
npm run typecheck
node scripts/build-icon.mjs   # icon.png → icon.ico
npm run dist:win        # yalnızca Windows: NSIS Setup.exe
```

## CI (Windows Setup.exe)

`.github/workflows/release-windows.yml` **windows-latest** üzerinde:
`npm ci → typecheck → ensureBrowser → prepare-chromium → dist:win → artifact → GitHub Releases`.
Linux çapraz derleme yapılmaz.

İndirme:
<https://github.com/buraksungr/Paper-reel-studio/releases/download/win-build/Paper-Reel-Studio-Setup.exe>
