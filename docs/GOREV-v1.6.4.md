# v1.6.4 görev ve ilerleme takibi

> Yayın yok: aşağıdaki tüm maddeler, tüm verify kapıları, typecheck ve build başarılı olmadan sürüm numarası/tag/EXE/release yapılmayacak. Her madde tamamlanınca [x] işaretlenecek; her madde sonunda verify ve yeşil commit.

## Ön kontroller
- [x] (a) Sessiz cevap evresi ≤2 sn yalnızca Ülkeyi Bil'e uygulanıyor. `answer-window.test.mjs` doğruladı: Yanlış Hangisi? 2,60 sn, Mit mi Gerçek mi 2,40 sn, Çoktan Seçmeli 2,07 sn, Atasözü Tamamla 2,00 sn; Yanlış Hangisi? 5,2 sn cevap TTS klibi + 0,8 sn payla 6,0 sn pencere alıyor. Ülke-özel 2 sn politikası başka şablonlara taşmıyor. Verify yeşil.
- [x] (b) Ölçüm: 4 ipucu/5 sn varsayılanında fast 8,60 sn, balanced 9,37 sn, slow 10,40 sn (≤13,5); 6 ipucu/5 sn'de slow 14,00 sn. `countryTimingWarning` ve Sağ Panel uyarısı 6+ ipucu ve ≥5 sn sayaçta gösterilir; 14 sn kapısı değişmeden kalır. `v126.test.mjs` varsayılan süre ve uyarı koşulunu doğrular; verify yeşil.

## 1. Ortak CTA varsayılanı ve ayar
- [x] TR varsayılan: “Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!”
- [x] EN varsayılan: “Before you see the answer, don't forget to like the video and follow @CluePaper!”
- [x] Ortak ayar render settings'te saklanır; ekran ve voiceItemsFor aynı serialized metni kullanır. Script panelinde düzenleme, reset ve TR alternatifleri var; 15 şablonun tamamında ortak ayar ve eski kayıtlı özel metin doğrulandı.
- [x] CtaCard uzun mesajı satır sayısına göre otomatik küçültür; eski şablon CTA sabitleri kaldırıldı/ortak varsayılanlara yönlendirildi.
- [x] Klip süreli CTA TTS +0,1–0,3 sn (≤0,5); SFX-only CTA 3–4 sn. Ses metni değişince tüm şablonların eski CTA klipleri geçersizleştirilir.
- [x] @CluePaperTR / @CluePaper TTS telaffuzu eklendi; bilinmeyen sosyal handle TTS'den çıkarılır, görünür metinde korunur.
- [x] `vo-cta.test.mjs`, `v116`, `v122`, `v123`, `v125` beklentileri ortak CTA davranışına göre güncellendi ve yorumlandı; typecheck/verify yeşil; commit adayı.

## 2. Cevap-kareleri kapısı
- [x] `timeline-cta-gate.test.mjs`: tüm 15 şablon, 3 öğe, CTA'lı parçasız/part 1 ve CTA'sız part 2; her cevap penceresi >0, CTA yalnızca ilk öğede ve ilk parçada.
- [x] Yanlış Hangisi? 348/422 regresyonu: helper sonrası CTA 270–344, cevap 344–422 (78 kare).
- [x] Verify'a dahil ve yeşil; commit adayı.

## 3. CTA süresi ve geçiş kapıları
- [x] `timeline-cta-gate.test.mjs` tüm 15 şablonda 4,2 sn TTS klibi + ≤0,5 sn CTA tail'i ve SFX-only 3–4 sn penceresini ölçer.
- [x] Geri sayım sonu `countdownEndOf(item) === ctaStart`; boş bekleme 0 kare (<0,3 sn).
- [x] 15 şablon için kartın CTA start frame'de monte edildiği ve kalp rozetinin aynı CTA fazına geçtiği kod kapısı.
- [x] Verify yeşil ve commit adayı.

## 4. Görsel kanıt
- [x] Üç sessiz MP4 üretildi, ffprobe video-only doğruladı; kareler çıkarıldı. `artifacts/v1.6.4/visual-proof/evidence.md`.
- [x] Yanlış Hangisi?, Mit mi Gerçek mi, Ülkeyi Bil kart/cevap kareleri görsel olarak incelendi; cevaplar görünür, CTA cevaptan önce, metin taşmıyor. Yanlış Hangisi? part 2 MP4/karede CTA yok ve cevap var.
- [x] `visual-evidence.test.mjs` kanıt MP4'lerini ve kareleri verify'da doğrular.

## 5. Timeline/ses eşliği
- [x] `cta-audio-parity.test.mjs`: 15 şablonda export CTA/cevap klip başlangıçları aynı builder timeline'ının `ctaStart`/`revealStart` karelerinden türetiliyor; cevap fazları pozitif. Preview ortak `SimpleFrame` üzerinden aynı audio key ve reveal başlangıçlarını kullanıyor; Mit mi Gerçek mi 0,30 sn ek gecikmesi export ile eşleşiyor.
- [x] CTA sonrası cevap ses konumları doğrulandı; timeline/audio eşleşmesinde kısıtlı şablon yok. Gerçek TTS ses kalitesi/okunuşu bu kod testiyle doğrulanmış sayılmaz.
- [ ] Verify yeşil ve commit.

## 6. Teslim
- [ ] Tüm kapılar yeşil, typecheck/build başarılı olmadan sürüm/tag/EXE/release yapılmaz.
- [ ] Yalnız tüm koşullar sağlanınca v1.6.4 sürümle, commit, tag, CI ve Windows EXE/release.
- [ ] Aksi durumda yayınlama; Türkçe rapor: değişen kapılar/gerekçeler, ülke süreleri (önce/sonra ve varsayılan), kök nedenler, dosyalar, doğrulanamayanlar (özellikle TTS).
