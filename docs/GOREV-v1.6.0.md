# GÖREV — Paper Reel Studio v1.6.0

> Bu dosya kullanıcının verdiği görev metninin **birebir kopyasıdır** ve işin durum defteridir.
> Bağlam sıkışırsa bu dosyadan devam et. Her bölüm bitince ilgili kutuyu `[x]` yap ve
> "Bölüm N tamam" satırını ekle.

## Durum

- [x] Bölüm 1 tamam — 6 şablon kaldırıldı (Bardakta Top, Çengel Bulmaca, Hızlı İşlem,
      Büyükten Küçüğe, Kelime Tahmini, Mini Sudoku); 15 şablon kaldı. Commit `e65b70a`,
      CI yeşil, `win-build` sürümündeki `Paper-Reel-Studio-Setup-v1.6.0.exe` yenilendi.
- [ ] Bölüm 2 — 2.1–2.3 ve 2.5 uygulanıp doğrulandı; 2.4 (tek TTS isteğinde toplu cevap üretimi ve sessizlikten bölme) tamamlanmadı. Bölüm 2 açık.
- [x] Bölüm 2.3 tamam — yumuşak TR/EN CTA, ayarlanabilir hazır metinler, ilk cevaptan sonra ve 2–2,5 sn pencere; ilk parça dışında kapalı.
- [x] Bölüm 2.5 tamam — reveal-miss.wav kodla sentezleniyor; myth verdict SFX seviyesi korunuyor, konuşulan karar kelimesi efekt başlangıcından 0,15 sn sonra başlıyor.
- [ ] Bölüm 3 — **GÖREV METNİ EKSİK GELDİ** (kullanıcıdan istendi)
- [ ] Bölüm 4 — **GÖREV METNİ EKSİK GELDİ** (kullanıcıdan istendi)
- [ ] Bölüm 5 — **GÖREV METNİ EKSİK GELDİ** (kullanıcıdan istendi)
- [ ] Bölüm 6 — **GÖREV METNİ EKSİK GELDİ** (kullanıcıdan istendi)

> **NOT (2026-12-07):** Kullanıcının mesajı 2.5'in ortasında kesildi
> ("…ayarlardaki SFX seviyesine ve" cümlesi yarım). BÖLÜM 3, 4, 5 ve 6'nın metni
> bu dosyaya henüz işlenemedi; kullanıcıdan tekrar istendi. Geldiği gibi aşağıya eklenecek.

---

## Kullanıcının görev metni (birebir)

Paper Reel Studio v1.6.0 çalışması devam ediyor. BÖLÜM 1 (6 şablonun kaldırılması) tamamlandı, 15 şablon kaldı. Şimdi BÖLÜM 2, 3, 4, 5 ve 6'yı bu sırayla uygula. ÖNCE bu görev metninin tamamını repoda docs/GOREV-v1.6.0.md dosyasına kaydet ve her bölümü bitirince o dosyada "[x] Bölüm N tamam" diye işaretle; bağlam sıkışırsa bu dosyadan devam et. (Bu metindeki numaralandırma, önceki özetindeki numaralandırmanın yerine geçer.) Çıktı v1.6.0 olarak güncellenmeye devam etsin: her bölümden sonra kapıları (verify) koştur, en sonda typecheck + build + CI + EXE'yi yenile ve Türkçe özet ver.

Mevcut kod tabanındaki UI estetiğini (kâğıt dokulu krem zemin, keskin siyah çerçeveler, kırmızı vurgular), kırmızı kesikli Güvenli Alan çerçevesini, Nesne Taşıma özelliğini, Seslendirme + SFX / Sadece SFX modlarını, tempo ayarlarını, FFmpeg MP4 dışa aktarma uyumunu, Sabitle (Pin), Kullanıldı geçmişini, çoklu AI sağlayıcı yedeklemesini, ses kilidini, geri sayım zamanlama düzeltmelerini, parça bölme (1-10) ve parça sonu konuşmalarını, kararlılık düzeltmelerini (React #185/#300, hata sınırı), BÖLÜM 1'de yapılan şablon kaldırmayı ve ₺0 maliyet ilkesini bozma. Önizleme ile MP4 aynı süre, görüntü ve ses miksiyle çalışsın. Sıradaki bir iş eksiksiz çalışmıyorsa yarım bırakma, kullanıcıya açık bir uyarıyla devre dışı bırak ve özette nedenini yaz.

### BÖLÜM 2: DAHA ÖNCE BİLDİRİLEN SORUNLARI DÜZELT

#### 2.1 İkili Düello, Template Yükle ve kart boyutu

- Normal AI üretiminde her düello şu alanlardan oluşuyor: kısa soru, A adı, A sayısal değeri (tarihlerde 20151212 gibi), A gösterim metni ("12 Ara 2015"), B için aynıları, Yön (Büyük/Küçük kazanır). Template Yükle bu alanları okuyabilsin. Şu an A ve B adları yüklenemiyor, kartlar "A" ve "B" olarak kalıyor, iki değer alanına da aynı sayı yazılıyor, uzun soru kartları büyütüp soruya bindiriyor.
- Sütunlar (Türkçe karakter ve büyük/küçük harf duyarsız): Soru; A Ad (A Adı, A İsim, A Etiket, A Başlık, A Metin); B Ad (aynı eş anlamlılar); A Değer ve B Değer (sayı); A Gösterim (A Görünen, A Değer Metni) ve B Gösterim; Yön (Büyük/Küçük, "Büyük kazanır", "Küçük kazanır"); Konu; Başlık (isteğe bağlı). Başlığı "A" ve "B" olan sütunları, değer değil ad sütunu say. A Gösterim yoksa sayının kendisini göster. Ad yoksa "A" ve "B" yaz. Değerler sayı değilse satırı sessizce atlama, nedenini göster.
- Düello kartlarının boyutu SABİT olsun. Uzun soru ve ad metni kartı büyütmesin: otomatik küçülsün (alt font sınırıyla), gerekirse iki satıra bölünsün, sığmazsa "…" ile kısaltılsın. Template ile ve AI ile üretilen düelloların görünümü birebir aynı olsun.
- Template'te Başlık sütunu yoksa, başlık şablonun KENDİ varsayılan başlığı olsun (şu an "HANGİSİ DAHA FAZLA?" gibi eski örnek başlık kalıyor). Başlık hiçbir zaman dosya adından türetilmesin.

#### 2.2 Ülkeyi Bil

- Giriş kartı + konsept cümlesi toplam en fazla 3 saniye olsun (şu an giriş kartı ~4 sn ekranda kalıyor, konuşma ~2 sn, sonra ilk ipucuna kadar ~2 sn daha boş "?" kutusu bekletiliyor). Boş bekleme sıfırlansın: ilk ipucu giriş kartından en geç 1 sn sonra gelsin.
- İpuçları arası 2-2,5 saniye olsun, bir ülke sorusu (ipuçları + geri sayım + cevap) toplamda 14 saniyeyi geçmesin.
- İpucu tekrarı: iki ipucu aynı bilgiyi veriyorsa (örn. "Kıta: Kuzey Amerika" ve "Bölge: Kuzey Amerika") ikincisi atılıp başka bir ipucu türüyle (komşu sayısı, telefon kodu, resmî dil, alan adı gibi) değiştirilsin.
- Ülke adının seslendirmesi: şu an tek kelimelik ayrı klip olduğu için ses/aksan değişiyor (örn. Japonya farklı biri tarafından okunuyor). Bkz. 2.4.

#### 2.3 Takip et / beğen kartı (tüm şablonlar)

- Şu an "Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!" şeklinde emir veriyor ve ilk cevabın hemen öncesinde 4-5,5 saniye sürüyor. Bunu yumuşat, kısalt ve yerini değiştir:
  - Varsayılan metin: "Eğlendiysen bir beğeni ve takip bizi çok mutlu eder 🙏" (hem ekranda hem seslendirmede, kanal adı @CluePaperTR kartta küçük etiket olarak). "unutma", "etmeyi unutma", "cevabı görmeden önce" gibi emir/engelleme kalıpları kullanılmasın. Metin ayarlardan düzenlenebilir olsun, birkaç hazır alternatif sunulsun (örn. "Böyle testler hoşuna gidiyorsa @CluePaperTR'yi takip edebilirsin 🙂", "Beğenir ve takip edersen çok seviniriz 💛").
  - Süre 2-2,5 sn olsun. Yeri: ilk cevap açıldıktan SONRA (izleyici önce ödülünü alsın), cevabı bekleyen izleyiciyi engellemesin. Yalnızca ilk parçada çıksın.
  - İngilizce modda uygun yumuşak karşılığı kullanılsın.

#### 2.4 Ses tutarlılığı (tek kelimelik klipler)

- Ses kilidi var ama tek kelimelik kısa klipler (ülke adları, "Gerçek/Mit", cevap kelimeleri) hâlâ farklı sesle/aksanla okunuyor. Çözüm: bir projenin TÜM cevap kelimelerini tek bir TTS isteğinde, aralarında doğal duraklar olacak şekilde (cümle sonları) ürettir, sessizliklerden/zaman damgalarından klip klip böl. Bölme sonucunda klip sayısı beklenenle eşleşmezse (otomatik doğrulama), kısa Türkçe bir taşıyıcı cümle (örn. "Cevap: Japonya") ile üretip yalnızca cevap kısmını kes. Hiçbir durumda başka ses/model/motora sessizce geçme. Dil tr-TR sabit, normal yazım (büyük harf değil), telaffuz sözlüğü (örn. Japonya, Litvanya, Kanada) uygulansın.
- Aynı yöntem soru/ifade kliplerine de uygulanabiliyorsa uygula; amaç aynı videodaki tüm seslerin aynı kişi/tonda olması. Kota/hata durumunda mevcut "kaldığı yerden devam et" davranışı korunsun.

#### 2.5 Mit mi Gerçek mi

- Cevap açılışında damga vuruşu ile senkron ses efekti: GERÇEK için kısa, yükselen "doğru" tınısı; MİT için kısa, alçak "yanlış" efekti (0,6-0,8 sn, telifsiz/kodla sentezlenmiş; reveal-miss.wav yok, üret). Seslendirilen "Gerçek/Mit" kelimesi efektten ~0,15 sn sonra gelsin; ayarlardaki SFX seviyesine ve

> **[MESAJ BURADA KESİLİYOR]** — 2.5'in kalanı ile BÖLÜM 3, 4, 5, 6 kullanıcıdan bekleniyor.
