# Paper Reel Studio

9:16 (1080×1920) yarışma & bulmaca Instagram Reels videoları üreten Windows masaüstü uygulaması.
Electron + Vite + TypeScript + React + Remotion + FFmpeg.

- **Video tasarımı:** retro-editoryal gazete/bulmaca baskısı — krem zemin `#F5F3E8`, saf beyaz kutular,
  keskin ince `#1E1E1E` çerçeveler, sıfır gölge, eğimli kırmızı `#E6392E` rozet; doğru cevaplar canlı
  **yeşil** (`#22C55E` / `#16A34A`) vurguyla açılır. Kullanıcının videoda değiştirebileceği tek görsel
  değişken **arka plan rengidir** (palet + özel HEX).
- **Uygulama arayüzü:** Apple HIG estetiğinde minimalist stüdyo; **Açık/Koyu mod** (tercih yerel saklanır),
  sistem fontu hissi (SF Pro/Inter stack), yumuşak yuvarlatılmış yüzeyler.

## Şablonlar (15 × Remotion 1080×1920, 24/30/60 fps)

1. **Çoktan Seçmeli Yarışma** — soru kartı, sıralı şıklar, kırmızı rozette geri sayım, doğru şık yeşil yanar.
2. **Kare Bulmaca** — numaralı dinamik ızgara, ipuçları, harfler tek tek yazılır, kelime yeşil vurgulanır.
3. **İkili Düello** — iki beyaz kart + retro `VS` rozeti; değerler açılır, kazanan kart yeşil.
4. **Kronolojik Sıralama** — 4 şerit `?` ile gelir; reveal'de doğru sıraya akar, rakam + değer açılır, yeşil onay.
5. **Bardakta Top** — 3 kademeli (yavaş/orta/çok hızlı) deterministik karıştırma; finalde doğru bardak kalkar, yeşil.
6. **Gazete Kupürü: Ünlüyü Tanı** — yüklenen fotoğraf halftone/pixel/zoom efektiyle kupüre girer;
   süre bitince netleşir, isim yeşil etiketle açılır.
7. **Çengel Bulmaca** — gazete bulmaca sayfası: ipuçları ızgara içinde, oklarla.
8. **Bilgi Çarkı** — tam alfabe çarkı (TR 28 / EN 26 harf), tanım, geri sayım, yeşil harf.
9. **Atasözü Tamamla** *(v1.5.0)* — yarım atasözü, eksik harf kutuları tek tek açılır, kelime yeşil tamamlanır;
   AI zinciri tükenirse **161 atasözlük çevrimdışı liste** devreye girer.
10. **Mit mi Gerçek mi?** *(v1.5.0)* — kısa iddia, geri sayım, büyük **GERÇEK/MİT** damgası, tek cümle açıklama.
11. **Farklı Olanı Bul** *(v1.5.0)* — 2×2 dört kart; üçü aynı grupta, farklı olan kırmızı ✗, diğerleri yeşil ✓.
12. **Hızlı İşlem** *(v1.5.0)* — matematik işlemi + geri sayım + yeşil sonuç. **Tamamen yerel üretim:**
    API/internet yok (₺0); sonuçlar kodda hesaplanır ve doğrulanır (pozitif tam sayı, tam bölme).
13. **Karışık Harfler** *(v1.5.0)* — kategori ipucu + karışık harf karoları; cevapta harfler doğru sıraya kayar.
14. **Eşleştir** *(v1.5.0)* — sol 4 öğe, sağ karışık 4 eş; çizgiler sırayla çizilir (1 set = 1 soru).
15. **Bayrak Tanı** *(v1.5.0)* — **pakete gömülü 178 ülke bayrağı** (MIT lisanslı `flag-icons`, 1200×900 PNG):
    bulanık/pikselli/yakın kesit başlar, netleşir, ülke adı yeşil açılır. **Tamamen yerel** (₺0);
    zorluk ülke havuzunu seçer (Zor/Ultra = az bilinen + birbirine benzeyen bayraklar).

## Ses (altyazısız)

- Gemini API anahtarıyla konu → Türkçe JSON içerik; editörde elle düzenlenebilir.
- v1.2.0: çoklu ücretsiz sağlayıcı havuzu (Gemini / Groq / OpenRouter / Cloudflare) + otomatik devir.
- Hızlı İşlem, Bayrak Tanı ve Bardakta Top **hiç API çağrısı yapmaz** (yerel üretim).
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
