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
5. **Gazete Kupürü: Ünlüyü Tanı** — yüklenen fotoğraf halftone/pixel/zoom efektiyle kupüre girer;
   süre bitince netleşir, isim yeşil etiketle açılır.
6. **Bilgi Çarkı** — tam alfabe çarkı (TR 28 / EN 26 harf), tanım, geri sayım, yeşil harf.
7. **Atasözü Tamamla** *(v1.5.0)* — yarım atasözü, eksik harf kutuları tek tek açılır, kelime yeşil tamamlanır;
   AI zinciri tükenirse **161 atasözlük çevrimdışı liste** devreye girer.
8. **Mit mi Gerçek mi?** *(v1.5.0)* — kısa iddia, geri sayım, büyük **GERÇEK/MİT** damgası, tek cümle açıklama.
9. **Farklı Olanı Bul** *(v1.5.0)* — 2×2 dört kart; üçü aynı grupta, farklı olan kırmızı ✗, diğerleri yeşil ✓.
10. **Karışık Harfler** *(v1.5.0)* — kategori ipucu + karışık harf karoları; cevapta harfler doğru sıraya kayar.
11. **Eşleştir** *(v1.5.0)* — sol 4 öğe, sağ karışık 4 eş; çizgiler sırayla çizilir (1 set = 1 soru).
12. **Ülkeyi Bil** *(v1.5.4, eski ad: Bayrak Tanı)* — **pakete gömülü 178 ülke bayrağı** (MIT lisanslı
    `flag-icons`, 1200×900 PNG) + **çevrimdışı ülke olguları** (GeoNames CC BY 4.0, Dünya Bankası 2025,
    bayrak renkleri paketteki PNG'lerden ölçüldü): bayrak başta GİZLİ, ipuçları genelden özele tek tek
    damgalanır (3–6 adet), süre bitince bayrak keskin bir silmeyle açılır ve ülke adı yeşil etikette
    görünür. **Tamamen yerel** (₺0); ipuçlarında cevap sızıntısı otomatik denetlenir.
13. **Sıradaki Sayı** *(v1.6.0)* — sayı dizisi karoları, sonda `?`; süre bitince doğru devam yeşil
    karoda açılır. **Tamamen yerel** (₺0): dizi 10 kural ailesinden üretilir ve devam sayısı KODDA
    hesaplanır; birden fazla kuralın farklı devam öngördüğü **belirsiz dizi yayımlanmaz**.
14. **Harita Tanı** *(v1.6.0)* — Ülkeyi Bil'in kardeşi: bayrak yerine **pakete gömülü 178 ülke silueti**
    (world-atlas 2.0.2 → Natural Earth 4.1.0, kamu malı; ISC atfı pakette) baştan görünür, ipuçları
    genelden özele damgalanır, süre bitince ülke adı yeşil etikette açılır. Ekranda tanınmayacak kadar
    küçük/kopuk siluetler oynatılabilir havuzdan elenir.
15. **Yanlış Hangisi?** *(v1.6.0)* — üç kısa ifade, hangisinin yanlış olduğunu bul; süre bitince yanlış
    ifade kırmızı ✗ ile işaretlenir, diğerleri yeşil ✓ olur ve **doğrusu ekranda** yazılır (düzeltme
    cümlesi seslendirilmez). İfadeler elle denetlenmiş 36 kayıtlık havuzdan gelir; siyaset/din/sağlık
    iddiaları, yıl iddiaları ve 10 kelimeden uzun cümleler kodda reddedilir, yanlışın konumu
    karıştırılır (hep C'de durmaz).

## Yerel şablonlar: doğruluk kodda kanıtlanır *(v1.6.0)*

v1.6.0 ile gelen üç şablon (Sıradaki Sayı, Harita Tanı, Yanlış Hangisi?) **hiç yapay zekâ çağırmaz**: içerik ya koddaki üreticilerden ya da pakete gömülü,
elle denetlenmiş veri havuzlarından gelir. Ekrana çıkan her bilginin doğruluğu bir **doğrulayıcıdan**
geçmek zorundadır; geçmeyen öğe videoda yer almaz:

| Şablon | Kodda kanıtlanan kural |
| --- | --- |
| Sıradaki Sayı | devam sayısı 10 kural ailesiyle hesaplanır; iki aile farklı devam öngörürse dizi **belirsiz** sayılıp reddedilir |
| Harita Tanı | siluet pakette olmalı ve `mapShapeCoverage ≥ 0,12` (ekranda tanınabilirlik) |
| Yanlış Hangisi? | tam 3 ifade, ≤10 kelime, yasaklı konu (siyaset/din/sağlık/tartışmalı) ve yıl iddiası yok; yanlışın konumu karıştırılır |

Yasaklı konu taraması **kelime sınırında** yapılır: "Mer·kür" sağlık "kür"ü, "·parti·kül" siyasi
"parti" sayılmaz. Dosyadan (Template Yükle) gelen içerik de aynı doğrulayıcılardan geçer; hatalı
satır sessizce düşmez, **gerekçesiyle** raporlanır.

Üretim deterministiktir (aynı tohum → aynı öğeler), böylece önizleme ile MP4 birebir aynı kare
matematiğini kullanır. Harita Tanı yeni bir animasyon icat etmez: Ülkeyi Bil'in ipucu damgası
matematiğini (`countryCluesFor` + `countryClueStamps`) ve ortak `SimpleFrame` iskeletini kullanır.

**Veri kaynakları ve atıf** (hepsi pakette, çevrimdışı):

- Harita siluetleri: `world-atlas@2.0.2` (ISC) → **Natural Earth 4.1.0** (kamu malı), 178 ülke,
  `scripts/map-silhouettes/build.mjs` ile `src/shared/mapShapesData.ts` üretilir (elle düzenlenmez).
  Atıf: `assets/data/MAP-SILHOUETTES-LICENSE.txt`.
- Yanlış Hangisi? havuzu: 36 kayıt, 21 kategori (`src/shared/falseOneData.ts`).

## Giriş kartı & kavram şeridi *(v1.5.5)*

15 şablonun hepsi aynı açılış kartını kullanır: kanal künyesi + format şeridi, büyük başlık,
`Konu` / `Zorluk` damgaları ve — v1.5.5 ile — altta **KAVRAM ŞERİDİ**: kanalın ne ürettiğini
anlatan tek kısa cümle (varsayılan TR `Her gün yeni bulmaca, yeni bilgi!`, EN `New puzzles and
new facts every day!`; Ayarlar → giriş kartı alanlarından değiştirilir, kapatılabilir, en fazla
70 karakter).

Şerit **seslendirildiğinde** tek bir `concept` klibi üretilir ve giriş kartı bu klibin **gerçek
süresi** boyunca ekranda kalır (cümle asla yarıda kesilmez); seslendirme kapalıyken şerit yalnızca
görseldir ve giriş süresi değişmez. Önizleme, MP4 render ve ses miksi aynı kare matematiğini
kullanır. Video 2+ parçaya bölünürse kavram klibi her parçanın kendi giriş kartına taşınır.

## Ses (altyazısız)

- Gemini API anahtarıyla konu → Türkçe JSON içerik; editörde elle düzenlenebilir.
- v1.2.0: çoklu ücretsiz sağlayıcı havuzu (Gemini / Groq / OpenRouter / Cloudflare) + otomatik devir.
- **4 şablon hiç API çağrısı yapmaz** (yerel üretim, ₺0): Ülkeyi Bil, Sıradaki Sayı, Harita Tanı,
  Yanlış Hangisi?
- Yerel şablonların ses önekleri: `sq` (dizi), `mp` (harita), `fo` (yanlış) — dışa aktarımda klip
  adları bu öneklerle aranır.
- Ücretsiz TR TTS: Gemini TTS, fallback `edge-tts`. **Videolarda altyazı yoktur.**
- Gömülü/deterministik SFX: kalem çizmesi (yazı), tik-tak (geri sayım), gong (süre bitti),
  çan (doğru cevap), kağıt hışırtısı + deklanşör (kupür).
- v1.5.5: **Mit mi Gerçek mi?** karar mührü — damga otururken GERÇEK için parlak onay zili
  (`myth-true.wav`), MİT için alçalan tok vuruş (`myth-false.wav`); her ikisi de
  `scripts/gen-sfx.mjs` içinde kodla sentezlenir (telifsiz, çevrimdışı) ve önizleme ile MP4
  miksinde aynı karede (reveal + 0,15 sn) duyulur.

## v1.6.0'da kaldırılan şablonlar

Altı şablon uygulamadan **tamamen çıkarıldı**: Bardakta Top, Çengel Bulmaca, Hızlı İşlem,
Büyükten Küçüğe, Kelime Tahmini ve Mini Sudoku. Video bileşenleri, zaman çizelgeleri, üreticileri,
veri paketleri ve editör kartları silindi; sol panelde, önizlemede, Remotion kökünde ve ses
miksinde kalıntı yok (`scripts/verify/v125.test.mjs` bunu tek tek denetler).

Eski kullanıcılar için davranış:

- **Eski dosya içe aktarılmaz, net uyarı verir.** "Şablon" sütununda kaldırılan bir ad geçen (ya da
  yalnızca o şablona özgü sütunlar taşıyan: `Bulmaca`, `İşlem`, `Etiket + Değer + Gösterim`…) bir
  CSV/XLSX yüklenirse dosya **yanlış şablona düşmez**; "Bu şablon v1.6.0'da kaldırıldı: …" mesajı ve
  kalan 15 şablonun sütun rehberi gösterilir.
- **Eski yerel kayıtlar çökmez.** Uygulama açılışta `localStorage`/ayar kayıtlarını tarar
  (`migrateRemovedTemplates`): kaldırılan şablonların pin ve ses kilidi kayıtları düşürülür,
  "Kullanıldı" geçmişi **aynen korunur**, üstte tek seferlik bir bilgi şeridi çıkar ("Anladım" ile
  kapanır). Göç herhangi bir nedenle başarısız olursa uygulama yine normal açılır.
- Sayı okunuşu (`numberToTurkish` / `numberToEnglish`) ve deterministik üreteç (`mulberry32`)
  Hızlı İşlem/Bardakta Top modüllerinden `src/shared/numberWords.ts` ve `src/shared/random.ts`
  içine taşındı — kalan şablonlar bunları kullanmaya devam ediyor.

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
`npm ci → typecheck → 25 doğrulama kapısı → ensureBrowser → prepare-chromium → dist:win → artifact → GitHub Releases`.
Linux çapraz derleme yapılmaz. Kapıların tamamı çevrimdışıdır (`npm run verify` ile yerelde de koşar);
derlemeyi bloklamaz, tek bloklayıcı adım `typecheck`'tir.

İndirme:
<https://github.com/buraksungr/Paper-reel-studio/releases/download/win-build/Paper-Reel-Studio-Setup.exe>
