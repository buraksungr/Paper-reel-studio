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

## EK BÖLÜM A (kullanıcı metni — birebir)

v1.6.0 çalışmasına öncelikli EK BÖLÜM ekle ve Bölüm 2-6'dan ÖNCE yap. (Önce bu metni docs/GOREV-v1.6.0.md dosyasına "EK BÖLÜM A" olarak ekle, bitince "[x] EK A tamam" işaretle.) Mevcut kararlılık düzeltmelerini, ses kilidini, "kaldığı yerden devam et" davranışını, Kullanıldı geçmişini ve diğer özellikleri bozma. Her alt maddeyi önce kök neden analiziyle (günlük/log/test çıktısıyla kanıtla), sonra düzeltmeyle yap. Hepsi bitince doğrulama kapılarını koştur.

EK A.1: Seslendirilmiş videoyu yeniden üretince hep ilk ses kullanılıyor
Belirti: Bir video seslendirilip sonra "yeniden üret" ve tekrar seslendirilince, ses/model/motor ayarları değiştirilse bile hep ilk ses kullanılıyor.
- Büyük olasılıkla ses kilidi ("projede ilk kullanılan motor+model+ses+dil") proje içinde kalıcı saklanıyor ve kullanıcı ayarı değişince güncellenmiyor, ya da ses klibi önbelleği ses/model/motor/dil anahtarını içermiyor (aynı metin için eski klip dönüyor), ya da "yeniden üret" yeni içerik üretirken eski kilidi/önbelleği taşıyor. Kök nedeni bul.
- Kilit davranışı şu olsun: (1) kilit, projeye ait AYRI bir kayıt olarak görünür olsun; Seslendirme panelinde "Ses kilidi: motor / model / ses / dil" satırı ve "Kilidi değiştir" ile "Kilidi aç" düğmeleri bulunsun. (2) Kullanıcı seslendirme motorunu, sesi, modeli veya dili ayarlardan değiştirdiğinde uygulama bunu açıkça sorsun: "Ses değişti: bu proje için yeni sesi uygula ve tüm klipleri yeniden üret?" Evet derse kilit güncellensin ve ilgili önbellek klipleri geçersiz sayılıp yeniden üretilsin. Hayır derse eski kilit korunsun ve neden korunduğu ekranda yazsın. (3) "İçeriği yeniden üret" (yeni sorular) yapıldığında kilit KORUNSUN ama kullanıcı isterse "yeni ses ile üret" seçeneği olsun. (4) Yeni proje/yeni video açıldığında kilit seçili güncel ayardan oluşsun, önceki projeden miras kalmasın.
- Ses klibi önbellek anahtarı: metin + motor + model + ses + dil + telaffuz sözlüğü sürümü + hız/stil ayarları. Herhangi biri değişince eski klip kullanılmasın. "Seslendirmeyi Üret / Yenile" düğmesi "Yeniden üret (önbelleği yok say)" seçeneği sunsun. "Bu klibi yenile" aynı kilitle, önbelleği atlayarak üretsin.
- Her klibin hangi motor/model/ses/dil ile ve hangi tam metinle üretildiği klip kaydında saklansın ve "Seslendirme metni" panelinde gösterilsin (küçük etiket). Tek klip farklı kilitle üretilmişse uyarı ve "Hepsini kilitli sesle yeniden üret" düğmesi çıksın.

EK A.2: Ülke isimleri hâlâ İngilizce okunuyor
Belirti: Ülkeyi Bil'de ülke adı (Japonya vb.) İngilizce/İngilizce aksanıyla okunuyor.
- Kök nedeni bul: TTS'e giden metin gerçekten Türkçe mi ("Japonya" mı, "Japan" mı gidiyor)? Dil parametresi/etiketi (tr-TR) isteğe gerçekten ekleniyor mu? Gemini TTS'te dil açık parametre değil, metin ve talimatla belirlenir; Edge TTS'te ses adı (örn. tr-TR-...Neural) dili belirler ve çok dilli sesler dili metinden tahmin eder. Seçili ses Türkçe mi, yoksa çok dilli/İngilizce ağırlıklı bir ses mi? Eski klip önbellekten mi geliyor (EK A.1)? Hangi motor/model/ses/metinle üretildiği günlükte görünsün.
- Düzeltmeler: (1) TTS isteklerinde dili açıkça Türkçe sabitle (TR modunda tr-TR, EN modunda en-US). Gemini TTS'te metne "Aşağıdaki Türkçe metni doğal bir Türkçe sunucu gibi oku:" gibi ve seslendirilmeyecek şekilde bir talimat ekle (talimatın seslendirilmediğini doğrula). Edge TTS'te SSML kullan ve Türkçe ses adını zorunlu tut, çok dilli ses seçiliyse xml:lang="tr-TR" ver; Türkçe olmayan bir ses seçiliyse uyarı göster ("Bu ses Türkçe okumayabilir"). (2) Ülke adları ve diğer kısa cevaplar için taşıyıcı cümle kullan ("Cevap: Japonya." gibi) ve yalnızca cevap kısmını kes; ya da tüm cevap kelimelerini tek istekte, cümle sonu durakları ile üretip böl (Bölüm 2.4). (3) Telaffuz sözlüğü: ülke adları (Japonya, Litvanya, Kanada, Meksika, Almanya, Fransa, Çin, Hindistan, Brezilya vb. tüm veri setindeki ülkeler) için Türkçe yazımın doğru okunduğunu doğrulayan bir test listesi ve gerekirse "yazım → okunuş" eşlemesi ekle. (4) Ülke adı verisi Türkçe form olarak (TR modunda) TTS'e gönderilsin, hiçbir zaman İngilizce ad ("Japan") gönderilmesin; veri eksikse İngilizce adı sessizce kullanma, uyarı ver.
- Doğrulama: bir "Ses testi" düğmesi ekle; seçili ses ile örnek ülke adlarını (Japonya, Litvanya, Kanada) üretip dinletsin ve hangi motor/model/ses/metin ile üretildiğini göstersin.

EK A.3: İçerik üretirken sürekli "sağlayıcı düştü" uyarısı
Belirti: İçerik (AI) üretilirken hep "sağlayıcı düştü" uyarısı çıkıyor.
- Kök nedeni bul: hangi sağlayıcılar hangi hatayla (429 kota, 401/403 anahtar, 5xx, zaman aşımı, bozuk/boş JSON, şema/doğrulama reddi) "düştü" sayılıyor? Bozuk JSON veya doğrulayıcının içeriği reddetmesi, sağlayıcının kendisinin düştüğü anlamına gelmesin (bu durumda aynı sağlayıcıyla yeniden dene, sağlayıcıyı kalıcı olarak işaretleme). Geçici 429/503 sağlayıcıyı bir süre soğutsun (cooldown) ama oturum boyunca kalıcı "düştü" işareti bırakmasın; cooldown bitince otomatik yeniden denensin.
- Paralel/aşırı hızlı istekleri azalt: aynı sağlayıcıya eşzamanlı isteği sınırla (kuyruk), artan bekleme (exponential backoff + jitter) ve Retry-After başlığına uy. Büyük istekleri (örn. 28 öğe) sağlayıcı sınırlarına uygun parçalara böl.
- Uyarılar anlamlı olsun: "sağlayıcı düştü" genel mesajı yerine sağlayıcı adı + gerçek neden ("Gemini: kota doldu (429), 40 sn sonra yeniden denenecek", "Groq: anahtar geçersiz (401)", "OpenRouter: bozuk JSON, yeniden deneniyor"). Her istek için toplu tek uyarı göster (aynı hata için art arda uyarı yağdırma); sonuç başarılıysa uyarı otomatik kapansın ve yalnızca bilgi satırı kalsın ("Groq ile üretildi, Gemini atlandı: kota").
- Bir "Sağlayıcı durumu" paneli ekle: her sağlayıcı için (anahtarı var mı, son istek zamanı, son hata türü, cooldown süresi, bugünkü başarılı/başarısız sayı) ve her biri için "Bağlantıyı test et" düğmesi, "Soğutmayı sıfırla" düğmesi.
- Hiçbir sağlayıcı kalmazsa yalnızca o zaman net hata ver ve "Yerel/çevrimdışı üretim"in mümkün olduğu şablonlarda bunu öner. Mevcut rastgele ve otomatik yedekli yönlendirme mantığı çalışmaya devam etsin.
- Gemini model zinciri kullanılıyorsa (2.5-flash vb.), kaldırılmış/bulunamayan model (404) ve kota (429) ayrı ele alınsın; çalışmayan modeli listeden otomatik atla.

Kabul kriterleri (EK A)
1. Ses/model/motor/dil değiştirilince uygulama sorup yeni sesi uyguluyor, "tüm klipleri yeniden üret" ile klipler gerçekten yeni sesle üretiliyor; eski önbellek klibi dönmüyor. İçerik yeniden üretiminde kilit korunuyor ama kullanıcı değiştirebiliyor. Her klibin motor/model/ses/metni görünüyor.
2. Ülke adları Türkçe okunuyor (Japonya, Litvanya, Kanada ve tüm veri seti için test listesinden geçti), "Ses testi" düğmesi çalışıyor, İngilizce ad hiçbir zaman gönderilmiyor.
3. "Sağlayıcı düştü" uyarısı yalnızca gerçek ve kalıcı bir sorun olduğunda çıkıyor, nedeni net yazıyor, geçici hatalar sessizce yeniden deneniyor, sağlayıcı durumu paneli ve test düğmeleri çalışıyor, JSON/doğrulama hataları sağlayıcıyı "düşürmüyor".
4. Mevcut ses kilidi, kota yönetimi, "kaldığı yerden devam et", sağlayıcı yedeklemesi ve kararlılık düzeltmeleri etkilenmedi; tüm doğrulama kapıları yeşil.
5. Kök nedenleri (hangi dosya, hangi mantık), değiştirdiğin dosyaları ve neyi nasıl düzelttiğini Türkçe, kısa özetle.
```

- [ ] EK A — A.1–A.3 ve tüm kabul kriterleri

### EK A kök neden kanıtları / durumu

- **A.1 (kanıt):** `src/renderer/store.ts` → `synthKeys()` öncelikle `state.voiceLocks[targetTemplate]` değerini okuyor; bu kilit varsa motor/ses/dil ayarlarının yerine her üretimde kilidi kullanıyor. Kullanıcı ayarı değiştiğinde kilit otomatik değişmiyor; sadece mevcut “Tüm klipleri yeni sesle yeniden üret” eylemi kilidi silip üretimi başlatıyor. Kilit `prs-voicelocks-v1` adlı localStorage kaydında şablon anahtarıyla saklanıyor (`store.ts:785–829`), içerik revizyonundan bağımsız. `src/main/services/ttsCache.ts` önbellek karması motor/model/ses/dil/hız/hacim/metni içeriyor; kök neden cache çakışması değil. Telaffuz sözlüğü sürümü karmada yoktu. Klip kaydında motor/model/ses/dil vardı; tam üretim metni yoktu.
- **A.2 (kanıt):** Ülke cevapları `voiceItemsFor()` içinde `flag`/`map` dallarında TR modunda `r.country`, EN modunda `r.countryEn ?? r.country` alıyor (`src/renderer/store.ts`). Bu örnek veride `Japonya` doğru; TTS çekirdeği Gemini isteğine `languageCode: tr-TR/en-US` açıkça koyuyor (`src/main/services/ttsCore.ts:335–356,391`); Edge ses eşleyicisi dil tercihini tr-/en- adına göre zorunlu kılıyor (`ttsCore.ts:509–521,570–583`). Dolayısıyla en olası kök neden önceki EN dil kilidinin yeni ayarlara rağmen `synthKeys` tarafından kullanılmaya devam etmesi; gerçek ağ isteği / model yanıtı olmadığından aksan sorunu için bu oturumda ses örneği kanıtı üretilemedi.
- **A.3 (kanıt):** `src/main/services/providerAdapters.ts` içinde ağ çağrısı, `opts.validate(text)` ve tüm catch aynı try bloğundaydı. Doğrulayıcı/JSON hatası da sağlayıcı hatası gibi sınıflanıp `Sağlayıcı düştü` notice'ı üretiyor, sağlayıcıya aynı isteği tekrar etmiyordu. Şimdi bozuk JSON/şema için aynı sağlayıcıya bir tekrar eklenip bu durum sağlayıcı-düştü uyarısından ayrıldı. HTTP/ağ hataları sağlayıcı adı ve hata mesajıyla bildirilir.
