# Paper Reel Studio

9:16 (1080×1920) yarışma ve bulmaca Reels videoları üreten Windows masaüstü uygulaması.
Electron + Vite + TypeScript + React + Remotion + FFmpeg.

Görsel dil: retro-editoryal baskı estetiği — krem zemin `#F5F3E8`, saf beyaz kutular,
keskin ince siyah `#1E1E1E` çerçeveler, sıfır gölge ve eğimli kırmızı `#E6392E` rozet.
Kullanıcının değiştirebileceği tek görsel değişken **arka plan rengidir**
(hazır palet veya özel HEX); hem önizlemeye hem dışa aktarılan videoya uygulanır.

## Şablonlar

1. **Çoktan Seçmeli Yarışma** — soru kartı, sırayla gelen beyaz şık kutuları,
   sağ üstte kırmızı dairesel rozette geri sayım, süre bitince doğru şıkkın vurgulanması.
2. **Kare Bulmaca** — numaralı kare hücreli dinamik ızgara, yatay/dikey ipucu listesi,
   geri sayım ve süre bitince harflerin kutulara tek tek akıcı yerleşmesi.

Orta panelde Remotion Player ile canlı 9:16 önizleme ve aç/kapa yapılabilen
**güvenli alan (safe-zone)** rehberi bulunur (Reels arayüz çakışmalarını gösterir).

## İçerik & Seslendirme (altyazısız)

- Ayarlar paneline **Google AI Studio (Gemini) API anahtarı** kaydedilir
  (OS keychain ile şifreli saklanır).
- Konu/kategori girildiğinde Gemini seçili şablona uygun **Türkçe JSON** içerik üretir;
  editörde elle düzenlenebilir.
- Soru ve doğru cevap **ücretsiz Türkçe TTS** ile seslendirilir:
  Gemini TTS, fallback olarak `edge-tts`. Videolarda **altyazı yoktur**.
- Ses miksajı: seslendirme + geri sayım tik-tak + doğru cevap efekti senkronize.

## Gerçek MP4 Render

- Dışa aktarma Electron main process üzerinden **gerçek 1080×1920 H.264 MP4** üretir
  (Remotion + pakete gömülü FFmpeg/FFprobe; kullanıcının Node.js/FFmpeg kurmasına gerek yok).
- Arayüzde canlı yüzde ilerleme çubuğu, bitince **klasörü aç** butonu.

## Geliştirme

```bash
npm install
npm run build:video   # Remotion bundle -> resources/remotion-bundle
npm run dev           # Electron geliştirme modu
npm run dev:web       # Tarayıcıda UI önizlemesi (mock IPC)
npm run typecheck
npm run dist:win      # Windows x64 NSIS kurulumu (yalnızca Windows'ta)
```

## Otomatik Windows Kurulumu (CI)

`.github/workflows/release-windows.yml` **windows-latest** üzerinde koşar:
`npm ci` → `typecheck` → `remotion browser ensure` → `prepare-chromium` →
`npm run dist:win` → artifact + GitHub Releases (`win-build` etiketi).

Doğrudan indirme:
<https://github.com/buraksungr/Paper-reel-studio/releases/download/win-build/Paper-Reel-Studio-Setup.exe>

Kurulum: NSIS, `oneClick: false`, kurulum dizini seçilebilir, masaüstü + başlat menüsü kısayolu oluşturur.
