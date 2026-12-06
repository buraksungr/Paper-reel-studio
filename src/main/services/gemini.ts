import { ipcMain } from 'electron'
import type { SettingsStore } from '../store'
import { DEFAULT_GEMINI_MODEL, GEMINI_TEXT_MODEL_CHAIN } from '@shared/demo'
import { classifyGeminiError, describeKeyAttempt, parseApiKeys, usableKeys } from '@shared/apiKeys'
import { acquirePoolKey, getKeyPool, reportPoolKey, syncPoolFromSettings } from './keyPool'
import type { AnyProjectContent, GenerateContentResult, GenerateContentRequest } from '@shared/types'
import type { ProviderCredentials, RoutingMode } from '@shared/providers'
import type { AppSettings } from '@shared/types'
import { configuredProviders } from '@shared/providers'
import { pickAngles, varietyBlock } from '@shared/variety'
import { leakRuleBlock } from '@shared/leakCheck'
import { alphabetFor } from '@shared/passaparola'
import { normalizeKey } from '@shared/contentHistory'
import { runValidationLayer } from '@shared/contentPipeline'
import { extractItems } from '@shared/contentItems'
import { generateTextRouted } from './providerAdapters'
import { normalizeAnswer } from '@shared/puzzle'
import { SHELL_DIFFICULTY_PLAN } from '@shared/shell'
import { normalizeContent } from '@shared/normalize'
import { TEMPLATE_META } from '@shared/templateMeta'

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta'

/* ------------------------------------------------------------------ */
/* Promptlar                                                           */
/* ------------------------------------------------------------------ */

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
  ultra: 'Ultra Zor'
}

/** Zorluk seviyesine göre şablon bazlı prompt yönlendirmesi */
function difficultyBlock(template: string, difficulty: string): string {
  const d = difficulty || 'medium'
  const head = `ZORLUK SEVİYESİ: ${DIFFICULTY_LABELS[d] ?? 'Orta'}`
  switch (template) {
    case 'quiz':
      return `${head}
- easy: Herkesin bildiği temel, eğlenceli genel kültür; çeldiriciler bariz yanlış olsun.
- medium: Kısa süre düşündüren dengeli sorular; çeldiriciler makul ama ayırt edilebilir.
- hard: Detay bilgi gerektiren sorular; çeldiriciler birbirine yakın ve güçlü olsun.
- ultra: Uzman/niş seviye, çok şaşırtıcı sorular; çeldiriciler neredeyse doğru kadar güçlü.`
    case 'crossword':
      return `${head}
- easy: 4-5 harfli çok bilinen kelimeler, dolaysız ipuçları.
- medium: 5-6 harf, hafif dolaylı ipuçları.
- hard: 6-8 harf, dolaylı ve çağrışımlı ipuçları.
- ultra: 7-8 harfli niş kelimeler, çok dolaylı/bilmece gibi ipuçları.`
    case 'duel':
      return `${head}
- easy: İki değer arasındaki fark bariz büyük olsun.
- medium: Fark orta düzeyde.
- hard: Değerler birbirine yakın olsun.
- ultra: Değerler neredeyse aynı olsun (ör. birkaç yıl / onda bir fark), uzmanı bile zorlasın.`
    case 'order':
      return `${head}
- easy: Tarihler/değerler on yıllarca-aralıklı.
- medium: Aralıklar birkaç yıl-yıl ondalık.
- hard: Ardışık yıllar / yakın değerler.
- ultra: Neredeyse aynı dönem, birkaç ay-bir yıl farkla; sıra sezgiyle bulunamasın.`
    case 'shell':
      return `${head}
- easy: 1. tur slow/3 swap, 2. tur slow/4, final medium/5.
- medium: slow/3, medium/5, fast/6.
- hard: medium/4, fast/6, fast/8.
- ultra: fast/6, fast/8, fast/10 (seri aldatmacalı).`
    case 'arrowword':
      return `${head}
- easy: 3-5 harfli çok bilinen kelimeler, dolaysız çengel ipuçları.
- medium: 4-6 harf, hafif dolaylı ipuçları; kesişim harfleri bol olsun.
- hard: 5-7 harf, çağrışımlı/espriili çengel ipuçları.
- ultra: 6-8 harfli niş kelimeler, bilmece gibi ipuçları.`
    case 'passaparola':
      return `${head}
- easy: Herkesin bildiği tek kelimelik cevaplar, doğrudan tanımlar.
- medium: Biraz düşündüren ama bilinen kelimeler.
- hard: Daha az bilinen kelimeler, dolaylı tanımlar.
- ultra: Niş/uzman seviye kelimeler, tanım ince bir ipucu versin.`
    case 'proverb':
      return `${head}
- easy: Herkesin bildiği atasözleri; eksik kelime somut ve tahmini kolay.
- medium: Bilinen atasözleri; eksik kelime biraz düşündürsün.
- hard: Daha az tekrar edilen atasözleri/deyimler; eksik kelime soyut olabilir.
- ultra: Nadir ama gerçek atasözleri/deyimler; eksik kelime ince anlam taşısın.`
    case 'myth':
      return `${head}
- easy: Çok bilinen yaygın inanışlar; karar neredeyse bariz.
- medium: Dengeli; yarısı şaşırtıcı olsun.
- hard: Az bilinen ama doğrulanabilir olgular; karar sezgiyle bulunamasın.
- ultra: Uzman seviye, şaşırtıcı ve doğrulanabilir olgular.`
    case 'odd':
      return `${head}
- easy: Grup bariz (örn. meyveler arasında bir sebze).
- medium: Grup biraz düşündürsün (meslekler, ülkeler…).
- hard: İki olası grup gibi görünsün ama TEK doğru cevap olsun.
- ultra: İnce ayrıma dayanan gruplar (dönemler, akımlar, alt türler).`
    case 'anagram':
      return `${head}
- easy: 4-5 harfli çok bilinen kelimeler; kategori doğrudan.
- medium: 5-6 harf; kategori biraz düşündürsün.
- hard: 6-7 harfli daha az akla gelen kelimeler.
- ultra: 7-8 harfli niş kelimeler; kategori ince bir ipucu versin.`
    case 'match':
      return `${head}
- easy: Çok bilinen eşler (ülke-başkent gibi).
- medium: Dengeli; bir-iki eş düşündürsün.
- hard: Daha az bilinen eşler (eser-sanatçı, buluş-mucit).
- ultra: Niş/uzman seviye eşler (element-sembol, terim-tanım).`
    case 'clue':
      return `${head}
- easy: Neredeyse doğrudan, tek hamlede tanınan ipucu.
- medium: Dengeli, bir çağrışım gerektiren ipucu.
- hard: Metaforlu, dolaylı ipucu.
- ultra: Çok gizemli, tek ince detaya dayanan ipucu; adı tahmin etmek zor olsun.`
    default:
      return head
  }
}

function quizPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe içerik yazarısın. Instagram Reels için ÇOKTAN SEÇMELİ bilgi yarışması hazırlıyorsun.

Konu/kategori: "${topic}"
Soru sayısı: ${count}
${difficultyBlock('quiz', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI sorular kur.` : ''}

Kurallar:
- Sorular ve şıklar TÜRKÇE olmalı, Türkçe karakterler (ç, ğ, ı, İ, ö, ş, ü) doğru kullanılmalı.
- Her sorunun tam olarak 4 şıkkı olmalı ve yalnızca 1 tanesi doğru olmalı.
- Sorular kısa (en fazla 90 karakter), şıklar çok kısa (en fazla 22 karakter) olmalı. Reels ekranına sığmalı.
- Zorluk: genel kültür, eğlenceli, merak uyandırıcı. Kesin ve doğrulanabilir bilgiler.
- "title": BAŞLIK olarak büyük harfle, en fazla 20 karakter (örn. "KAHVE BİLGİSİ").
- Şıklar birbirinden farklı olmalı, doğru şık rastgele konumda olmalı.
- "explanation" alanına CEVABI YAZMA: sunucu doğru cevabı zaten okuyor.
  Açıklama YALNIZCA cevabı tekrar etmeyen tek bir ek bilgi cümlesi olmalı
  ("Cevap: X", "Doğru cevap X" kalıpları YASAK). Ek bilgi yoksa "" bırak.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "questions": [
    { "question": "Soru metni?", "options": [{"text":"Şık A","correct":true},{"text":"Şık B","correct":false},{"text":"Şık C","correct":false},{"text":"Şık D","correct":false}], "explanation": "Bu gelenek 16. yüzyıldan beri sürüyor." }
  ]
}`
}

function crosswordPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe bulmaca editörüsün. Instagram Reels için KARE BULMACA (crossword) hazırlıyorsun.

Konu/kategori: "${topic}"
Kelime sayısı: ${count}
${difficultyBlock('crossword', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — daha önce üretilmiş içeriklerden FARKLI kelimeler/ipuçları kur.` : ''} (yaklaşık yarısı yatay, yarısı dikey)

Kurallar:
- Cevaplar TÜRKÇE, TEK KELİME, büyük harf ve yalnızca harflerden oluşmalı (boşluk, tire yok). Türkçe karakterler kullanılabilir (ç, ğ, ı, İ, ö, ş, ü).
- Her cevap 4 ile 8 harf arasında olmalı. İSTİSNA (v1.0.7): cevap ünlü/ikonik bir KİŞİYSE (teknik direktör, futbolcu, tarihi figür, sanatçı…) tek ad YERİNE tanınabilir TAM AD kullan ve BOŞLUKSUZ BİTİŞİK yaz: "FATIHTERIM", "SENOLGUNES", "AJDAPEKKAN" (en fazla 12 harf). Tek başına muğlak ad ("FATIH", "SENOL") YASAK.
- İpucu metinleri Türkçe, kısa (en fazla 70 karakter), cevabı doğrudan söylemeden tanımlamalı.
- Kelimeler birbiriyle KESİŞMELİ olacak şekilde aynı temadan seçilmeli (ortak harfler çok olsun).
- "title": BÜYÜK HARF, en fazla 18 karakter (örn. "KAHVE KÖŞESİ").
- direction alanı "across" (yatay) veya "down" (dikey) olmalı.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "cols": 9,
  "rows": 9,
  "clues": [
    { "id": "c1", "direction": "across", "clue": "İpucu metni", "answer": "CEVAP" }
  ]
}`
}

function duelPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için "HANGİSİ DAHA?" ikili düello yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Düello sayısı: ${count}
${difficultyBlock('duel', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden farklı düellolar kur.` : ''}

Kurallar:
- Her düelloda iki seçenek ve sayısal bir karşılaştırma olur (miktar, yıl, süre, uzunluk vb.).
- "compare": "higher" ise BÜYÜK değer kazanır, "lower" ise KÜÇÜK değer kazanır.
- YÖN TUTARLILIĞI ZORUNLU: soru metnindeki yön ("daha fazla/büyük/uzun/yaşlı" ↔ higher; "daha az/küçük/kısa/eski/genç" ↔ lower), "compare" kuralı ve gerçek sayısal değerler BİRBİRİYLE ÇELİŞEMEZ. "Hangisinde daha fazla X var?" sorusunda compare ASLA "lower" olamaz. İki değer ASLA eşit olamaz (kazananı belirsiz tur geçersizdir).
- "value" alanı kesin sayı (yıl için negatif kullanılabilir, örn. MÖ 2700 => -2700).
- "display" alanında videoda görünecek kısa gösterim: "95 mg", "12 kg", "MS 850", "MÖ 2700" gibi (en fazla 12 karakter).
- Etiketler en fazla 26 karakter, soru en fazla 70 karakter, Türkçe.
- KAZANANLAR KARMA OLSUN: ne tüm düelloları A tarafı ne de tümünü B tarafı kazansın; A/B kazanımları harmanlansın (örn. 5 düelloda 2A-3B veya 3A-2B), üst üste 3 kez aynı taraf kazanmasın.
- "title": BÜYÜK HARF, en fazla 20 karakter.
- Bilgiler doğrulanabilir ve genel kültür düzeyinde olmalı.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "question": "Hangisinde daha fazla ...?", "compare": "higher",
      "a": { "label": "Seçenek A", "value": 63, "display": "63 mg" },
      "b": { "label": "Seçenek B", "value": 95, "display": "95 mg" } }
  ]
}`
}

/**
 * v1.0.8: BİLGİ ÇARKI DOĞRULUK DENETİMİ — üretimden sonra ikinci (ücretsiz)
 * istekle turlar TEK TEK denetlenir: ipucu↔cevap gerçekliği, tek-anlamlılık,
 * biçim (tek kelime/harf kuralı) ve kişi turlarında soyadı kullanımı.
 * Model yalnızca DÜZELTİLMİŞ turları döndürür; harf/rule/sıra değişmez.
 */
function passFactCheckPrompt(language: string, roundsJson: string): string {
  if (language === 'en') {
    return `You are the fact-checking editor of an English quiz wheel show. The rounds below will become a video. Audit EVERY round and repair it:
1) FACTS: is the clue→answer pair exactly and verifiably true (common knowledge)? If wrong, write the CORRECT one-word answer, or rewrite the clue so it matches the answer exactly.
2) UNIQUENESS: the clue must point to ONE single answer; remove ambiguity.
3) FORMAT: \"answer\" is ONE uppercase word without spaces and MUST BEGIN with its \"letter\" (the ONLY rule is \"starts\"). If it does not, replace the answer with a correct word that begins with that letter, or repair the clue to match. Keep the round order.
4) PEOPLE: answers about people MUST be the SURNAME (e.g. "BECKHAM"); the clue must give the person's full name as context. Never use a lone ambiguous first name.
Rounds: ${roundsJson}

Reply with ONLY this JSON schema, nothing else:
{"rounds":[{"id":"p1","letter":"C","rule":"starts","clue":"clue text","answer":"ANSWER"}]}`
  }
  return `Sen bir Türkçe yarışma programının DOĞRULUK editörüsün. Aşağıdaki Bilgi Çarkı turları videoya dönüşecek. Her turu TEK TEK denetle ve onar:
1) GERÇEKLİK: ipucu↔cevap çifti kesin ve doğrulanabilir biçimde doğru mu (genel kültür)? Yanlışsa DOĞRU tek kelimelik cevabı yaz veya ipucunu cevaba birebir uyacak biçimde yeniden yaz.
2) TEK ANLAM: ipucu yalnızca TEK cevaba mı götürüyor? Muğlaksa netleştir.
3) BİÇİM: \"answer\" boşluksuz TEK KELİME, büyük harf ve MUTLAKA \"letter\" harfiyle BAŞLAMALI (tek kural \"starts\"). Başlamıyorsa o harfle başlayan DOĞRU bir cevap yaz veya ipucunu buna göre onar. Tur sırası değişmez.
4) KİŞİLER: kişi cevapları SOYADI olmalı (REÇBER, MUSLERA, ICARDI…); ipuçları kişinin TAM ADINI bağlam olarak vermeli. Tek başına muğlak ad kullanma.
Turlar: ${roundsJson}

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{"rounds":[{"id":"p1","letter":"C","rule":"starts","clue":"İpucu metni","answer":"CEVAP"}]}`
}

function orderPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için KRONOLOJİK / BÜYÜKLÜK SIRALAMA yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Sıralama turu sayısı: ${count}
${difficultyBlock('order', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden farklı turlar kur.` : ''}

Kurallar:
- Her turda TAM 4 öğe olur; kullanıcı karışık görür, video doğru sırayı açar.
- "rank": 1..4 doğru sıra (1 = en eski / en küçük, bağlama göre prompt'ta belirt).
- "display": sağda açılacak kısa değer: yıl ("1938"), miktar ("12 kg") vb. (en fazla 12 karakter).
- "label" en fazla 30 karakter, "prompt" en fazla 70 karakter, Türkçe.
- "entries" dizisini KARIŞIK sırada ver (rank sırasıyla verme!).
- "title": BÜYÜK HARF, en fazla 20 karakter.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "prompt": "Eskiden yeniye sırala", "entries": [
        { "label": "Öğe", "display": "1908", "rank": 2 } ] }
  ]
}`
}

function shellPrompt(topic: string, _count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için "BARDAKTA TOP" dikkat yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
${difficultyBlock('shell', difficulty)}

Kurallar:
- TAM 3 tur üret: 1. tur yavaş (speed "slow", swaps 3), 2. tur orta (speed "medium", swaps 5), final hızlı (speed "fast", swaps 8).
- "label": tur etiketi, BÜYÜK HARF (örn. "1. TUR — YAVAŞ").
- "seed": her tur için 1..999 arasında farklı bir tam sayı (karıştırma koreografisini belirler). swaps/speed değerlerini YUKARIDAKİ zorluk satırında verilen kombinasyonla birebir kullan.
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "TOP HANGİ BARDAKTA?").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "rounds": [
    { "label": "1. TUR — YAVAŞ", "speed": "slow", "swaps": 3, "seed": 7 }
  ]
}`
}

function cluePrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe içerik editörüsün. Instagram Reels için "GAZETE KUPÜRÜ: ÜNLÜYÜ TANI" yarışı hazırlıyorsun.

Konu/kategori: "${topic}" (örn. "Türk sineması", "dünya müzik ikonları")
Kişi sayısı: ${count}

Kurallar:
- Her öğe iyi bilinen bir ünlü (Türk veya dünya) olmalı; konu ile uyumlu.
- "hint": TEK SATIR, en fazla 80 karakter, adı söylemeden tanıtan ipucu.
- "name": AD SOYAD büyük harfle (en fazla 30 karakter). v1.0.7: kişiler için HER ZAMAN tanınabilir TAM AD (örn. "FATİH TERİM", "ŞENOL GÜNEŞ") — tek ad ("FATİH") veya tek soyadı YASAK; ad tek başına muğlaksa yanlış sayılır.
- "effect": "halftone" | "pixel" | "zoom" — öğeler arasında çeşitlendir.
- "photo" alanını BOŞ string bırak (fotoğrafı kullanıcı yükleyecek).
- "title": BÜYÜK HARF, en fazla 18 karakter (örn. "ÜNLÜYÜ TANI").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "hint": "Tek satırlık ipucu", "name": "AD SOYAD", "effect": "halftone", "photo": "" }
  ]
}`
}

function arrowwordPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe gazete bulmaca editörüsün. Instagram Reels için ÇENGEL BULMACA (arrowword) hazırlıyorsun.

Konu/kategori: "${topic}"
Kelime sayısı: ${count}
${difficultyBlock('arrowword', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI kelimeler/ipuçları kur.` : ''}

Kurallar:
- Cevaplar TÜRKÇE, TEK KELİME, BÜYÜK HARF, yalnızca harf (boşluk/tire/rakam yok). Türkçe karakterler serbest (Ç Ğ İ Ö Ş Ü).
- Her cevap 3-7 harf olmalı; kelimeler birbiriyle KESİŞEBİLSİN diye ortak harfler bol olsun (aynı tema).
- "clue": gazete çengel bulmacası üslubunda EN FAZLA 2-4 KELİMELİK kısa, öz ifade (en fazla 24 karakter; örn. "bakır kahve demliği", "telvesinden fal bakılır") — bu metin ızgaranın İÇİNDEKİ küçük kutuda yazacak; kutuya tam sığmalı, asla cümle uzunluğunda olmamalı.
- "direction": "right" (sağa) veya "down" (aşağı); yaklaşık yarısı right, yarısı down olsun.
- "title": BÜYÜK HARF, en fazla 18 karakter (örn. "ÇENGEL BULMACA").
- "dateline": gazete künyesi şeridi, en fazla 26 karakter (örn. "PAZAR BULMACA SAYFASI").
- "photo" alanını BOŞ string bırak (kullanıcı isterse fotoğraf yükler).

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "ÇENGEL BULMACA",
  "dateline": "PAZAR BULMACA SAYFASI",
  "photo": "",
  "entries": [
    { "id": "a1", "clue": "Kısa çengel ipucu", "answer": "CEVAP", "direction": "right" }
  ]
}`
}

/* ------------------------------------------------------------------ */
/* v1.5.0 — yedi yeni şablondan BEŞİNİN istemi                          */
/* (Hızlı İşlem ve Ülkeyi Bil TAMAMEN YERELDİR: prompt'u YOKTUR)        */
/* ------------------------------------------------------------------ */

function proverbPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe dil ve halk kültürü editörüsün. Instagram Reels için "ATASÖZÜ / DEYİM TAMAMLA" yarışı hazırlıyorsun.

Konu/kategori: "${topic}" (boşsa genel atasözleri/deyimler)
Atasözü sayısı: ${count}
${difficultyBlock('proverb', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI atasözleri seç.` : ''}

Kurallar:
- YALNIZCA GERÇEK, yaygın bilinen Türk atasözleri veya deyimleri kullan. YENİ ATASÖZÜ UYDURMA, kalıpları değiştirme, karıştırma.
- "prompt": atasözünün yarısı; eksik kelimenin yerine TAM OLARAK üç alt çizgi ("___") yaz.
  Örnek: "Damlaya damlaya ___ olur"
- "answer": eksik TEK kelime (büyük harfle, boşluksuz). Birden fazla kelimelik boşluk YASAK.
- Eksik kelime atasözünün içinde YALNIZCA BİR KEZ geçmeli; aynı kelime başka yerde tekrar ediyorsa o atasözünü seçme.
- "prompt" metninde cevap kelimesi HİÇBİR biçimde (kök/çekim olarak da) geçmemeli.
- Atasözü kısa olsun: "prompt" en fazla 60 karakter.
- Mümkünse daha önce kullanılmamış kalıpları tercih et; aynı atasözünü tekrar etme.
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "ATASÖZÜ TAMAMLA").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "prompt": "Damlaya damlaya ___ olur", "answer": "GÖL" }
  ]
}`
}

function mythPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  const half = Math.max(1, Math.round(count / 2))
  return `Sen bir Türkçe doğruluk kontrolü (fact-check) editörüsün. Instagram Reels için "MİT Mİ, GERÇEK Mİ?" yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
İddia sayısı: ${count} (yaklaşık ${half} tanesi GERÇEK, kalanı MİT olsun — denge zorunlu)
${difficultyBlock('myth', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI iddialar kur.` : ''}

Kurallar:
- "claim": KISA iddia cümlesi, en fazla 70 karakter, en fazla 10 kelime. Reels ekranına sığmalı.
- "verdict": "true" (gerçek) veya "myth" (mit). Başka değer YASAK.
- "note": ZORUNLU, EN FAZLA BİR CÜMLE (en fazla 90 karakter). Kararla ÇELİŞMEMELİ;
  iddiayı tekrar etmek yerine nedenini/kaynağını kısa belirt.
- YALNIZCA doğrulanabilir, ana akım ve tartışmasız bilgiler kullan.
  YASAK: siyasi, dini, etnik, güncel polemik konuları; tıbbi tavsiye/doz/tedavi iddiaları;
  "bazen", "genelde" gibi muğlak yargılar; kaynak gösterilemeyen şehir efsaneleri.
- "claim" içinde "gerçek", "mit", "doğru", "yanlış" kelimelerini KULLANMA (cevabı sızdırmasın).
- Aynı iddiayı tekrar etme; konular çeşitli olsun.
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "MİT Mİ GERÇEK Mİ?").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "claim": "Kısa iddia cümlesi.", "verdict": "true", "note": "Tek cümlelik açıklama." }
  ]
}`
}

function oddPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe bulmaca editörüsün. Instagram Reels için "FARKLI OLANI BUL" yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Set sayısı: ${count}
${difficultyBlock('odd', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI kelimeler seç.` : ''}

Kurallar:
- Her sette TAM 4 kelime olur: ÜÇÜ aynı gruba aittir, DÖRDÜNCÜSÜ açıkça farklı gruptandır.
- TEK bir doğru cevap olmalı; set ASLA belirsiz olmamalı (iki kelime de farklı sayılabiliyorsa o seti kullanma).
  Örnek doğru set: Mozart, Bach, Chopin / Picasso (grup: Besteciler).
- "words": 4 kısa kelime (her biri en fazla 14 karakter). Ekrana sığmalı, taşma olmamalı.
- "oddIndex": farklı olanın 0 tabanlı sırası (0-3). Konum setler arasında DEĞİŞSİN (hepsi aynı sırada olmasın).
- "group": üç ortak kelimenin grup adı, en fazla 20 karakter (örn. "Besteciler").
  Grup adı farklı olan kelimeyi İÇERMEMELİ ve cevabı doğrudan söylememeli.
- Kelimeler Türkçe karakterleri doğru kullanmalı (ç, ğ, ı, İ, ö, ş, ü).
- Aynı seti/kelimeleri tekrar etme.
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "FARKLI OLANI BUL").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "words": ["Mozart", "Bach", "Chopin", "Picasso"], "oddIndex": 3, "group": "Besteciler" }
  ]
}`
}

function anagramPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe kelime oyunu editörüsün. Instagram Reels için "KARIŞIK HARFLER" (anagram) yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Kelime sayısı: ${count}
${difficultyBlock('anagram', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI kelimeler seç.` : ''}

Kurallar:
- "word": TEK kelime, 4 ile 8 HARF arasında (Türkçe harfler Ç, Ğ, İ, I, Ö, Ş, Ü ayrı harftir ve doğru yazılmalı).
  Boşluk, tire, rakam, yabancı karakter YASAK. Büyük harfle yaz (örn. "KİTAP").
- "category": kısa kategori ipucu, en fazla 20 karakter (örn. "Meyve", "Meslek").
  Kategori ipucu CEVAP KELİMESİNİ İÇEREMEZ (ne tam ne kök olarak).
- Karışık harfleri SEN ÜRETME: uygulama karıştırmayı kendisi yapar ("scrambled" alanını boş bırak).
- Kelimeler konuya uygun ve tek anlamlı olsun; aynı kelimeyi tekrar etme.
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "KARIŞIK HARFLER").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    { "word": "KİTAP", "category": "Okunan nesne", "scrambled": "" }
  ]
}`
}

function matchPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe bilgi yarışması editörüsün. Instagram Reels için "EŞLEŞTİR" yarışı hazırlıyorsun.

Konu/kategori: "${topic}"
Set sayısı: ${count} (her set TEK sorudur)
${difficultyBlock('match', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki üretimlerden FARKLI eşler seç.` : ''}

Kurallar:
- Her sette TAM 4 çift olur ("pairs": 4 öğe). Sol öğe ile sağ öğe birbirinin TEK doğru eşidir.
- Eşleştirme türü konuya uygun olsun: ülke-başkent, eser-sanatçı, bilim insanı-buluş, element-sembol, terim-tanım…
- "category": setin eşleştirme türü, en fazla 24 karakter (örn. "Ülke — Başkent").
- "left" ve "right" metinleri KISA olmalı (her biri en fazla 22 karakter); sütunlardan taşmamalı,
  mobil ekranda (360-430 px) tek satırda okunabilmeli.
- Set içinde aynı öğe iki kez kullanılamaz; hiçbir öğe birden fazla eşe uymamalı (belirsizlik YASAK).
- Sağ sütunun karışık sırasını SEN ÜRETME: uygulama karıştırır ("rightOrder" alanını yazma).
- Aynı seti/eşleri tekrar etme.
- "title": BÜYÜK HARF, en fazla 20 karakter (örn. "EŞLEŞTİR").

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BAŞLIK",
  "items": [
    {
      "category": "Ülke — Başkent",
      "pairs": [
        { "left": "Fransa", "right": "Paris" },
        { "left": "Japonya", "right": "Tokyo" },
        { "left": "Mısır", "right": "Kahire" },
        { "left": "Kanada", "right": "Ottawa" }
      ]
    }
  ]
}`
}

function passaparolaPrompt(topic: string, count: number, difficulty = 'medium', nonce = 0): string {
  return `Sen bir Türkçe yarışma metin yazarısın. Instagram Reels için BİLGİ ÇARKI (harf çarkı) turu hazırlıyorsun.

Konu/kategori: "${topic}"
Tur (harf) sayısı: ${count}
${difficultyBlock('passaparola', difficulty)}
${nonce ? `VARYASYON NO: ${nonce} — önceki turlardan FARKLI harf/kelime seç.` : ''}

Kurallar:
- Her tur FARKLI bir Türkçe harf kullanmalı (çark alfabesi, Ğ HARİÇ 28 harf: A B C Ç D E F G H I İ J K L M N O Ö P R S Ş T U Ü V Y Z). Aynı harf iki kez kullanılamaz; Ğ harfini ASLA kullanma.
- "letter": tek BÜYÜK harf.
- \"rule\": DAİMA \"starts\" — kelime o harfle BAŞLAR; \"contains\" kuralı YOKTUR (v1.1.1).
- DOĞRULUK (v1.0.8): YALNIZCA kesin, doğrulanabilir ve yaygın bilinen gerçekler kullan; şüpheli veya YANLIŞ bilgi YASAK. İpucu ↔ cevap BİREBİR uyuşmalı; ipucu cevap kelimesini İÇERMEMELİ ve TEK anlama gelmeli.
- KİŞİ turları: cevap TEK KELİME olmak zorunda olduğu için cevabı SOYADI yap (REÇBER, MUSLERA, ICARDI, TERIM…) ve ipucunda kişinin TAM ADINI bağlam olarak ver (örn. ipucu: "Fenerbahçe'nin efsane kalecisi Rüştü Reçber'in soyadı", cevap: "REÇBER"). Tek başına adla ("FATIH", "RECEP") muğlak soru KURMA.
- Lakap/unvan kullanacaksan yaygın ve doğru olanı kullan ("İmparator" = Fatih Terim, "Kral" = Hakan Şükür).
- \"answer\": TEK KELİME, BÜYÜK HARF, Türkçe; cevap MUTLAKA \"letter\" harfiyle başlamalı (Ç Ş İ Ö Ü dahil). Başlamayan cevap YASAK (v1.1.1).
- "clue": sunucunun okuyacağı tanım — en fazla 80 karakter, cevabı harf harf söylemeden tanıtmalı.
- Kelimeler konu ile ilgili olsun; 4-9 harf arası tercih edilir.
- "title": BÜYÜK HARF, en fazla 18 karakter (örn. "BİLGİ ÇARKI"). "Pasaparola" adını HİÇBİR yerde kullanma.
- ÖNEMLİ: TAM OLARAK ${count} tur üret — eksik gönderme; her tur ayrı harfle.

SADECE şu JSON şemasında yanıt ver, başka hiçbir şey yazma:
{
  "title": "BİLGİ ÇARKI",
  "rounds": [
    { "id": "p1", "letter": "B", "rule": "starts", "clue": "Tanım metni", "answer": "CEVAP" }
  ]
}`
}

/* ------------------------------------------------------------------ */
/* Gemini çağrısı                                                      */
/* ------------------------------------------------------------------ */

interface GeminiPart {
  text?: string
}
interface GeminiCandidate {
  content?: { parts?: GeminiPart[] }
  finishReason?: string
}

export class GeminiHttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Model kullanımdan kalktı / bulunamadı hatası mı? */
/**
 * Çıktı dili zorunluluğu: seçilen dil modunda TÜM kullanıcıya görünen metinler
 * (başlık, soru, şık, ipucu, etiket, açıklama) doğal ve akıcı olmalı.
 * JSON anahtarları değişmez; yalnızca değerlerin dili değişir.
 */
function languageBlock(language: string, template: string): string {
  const en = language === 'en'
  if (en) {
    const extra =
      template === 'crossword' || template === 'arrowword'
        ? '\n- Every answer MUST be a single ENGLISH word of 3-8 letters, uppercase, A-Z only (no spaces, no hyphens, no Turkish characters). Clues must be VERY short: 2-4 words, max 24 characters (e.g. "copper coffee pot"), because they are printed inside tiny grid boxes and must fit without clipping.\n- CROSSWORD ONLY (v1.0.7): when an answer is a well-known or iconic PERSON (coach, footballer, historical figure, celebrity), prefer the recognizable FULL NAME written as ONE concatenated uppercase word, up to 12 letters (given name + surname merged, no spaces). A lone ambiguous given name is NOT acceptable for people.'
        : template === 'passaparola'
          ? '\n- "letter" MUST be one uppercase letter A-Z. Every "answer" MUST be a single ENGLISH word that BEGINS with its "letter" (the ONLY rule is "starts"). Do not use Turkish letters (Ç Ğ İ Ö Ş Ü). Title must be "QUIZ WHEEL" style — never use the word "Pasaparola".'
          : ''
    return `

OUTPUT LANGUAGE: ENGLISH (strict).
- Every user-facing text value (title, question, options, clue, hint, label, prompt, explanation, name, display) MUST be natural, idiomatic English — as a native English quiz host would write it.
- "explanation" MUST NOT repeat the answer (the host already reads it). It must be ONE extra fact sentence, never an "Answer: X" / "The correct answer is X" pattern; use "" when there is nothing to add.
- Do NOT output any Turkish words or Turkish characters (ç, ğ, ı, ş, ö, ü) in text values.${extra}
- Keep every JSON key EXACTLY as specified in the schema above; translate only the values.
- Prefer culturally international examples that an English-speaking audience knows.`
  }
  return `

ÇIKTI DİLİ: TÜRKÇE (zorunlu).
- Kullanıcıya görünen tüm metin değerleri (başlık, soru, şık, ipucu, etiket, açıklama, ad) doğal, akıcı ve doğru Türkçe olmalı; Türkçe karakterler (ç, ğ, ı, İ, ö, ş, ü) doğru kullanılmalı.
- JSON anahtarlarını AYNEN koru; yalnızca değerler Türkçe olsun.
- İngilizce kelime/örnek karıştırma (özel adlar hariç).`
}

/**
 * v1.0.6: KONU & BAŞLIK TEMİZLİĞİ — modelden JSON köküne EK olarak
 * "displayTopic" ve "displayTitle" istenir. Kullanıcının ham/bozuk konu
 * girişi ("tukiye universite boylari") intro kartına YAZILMAZ; modelin
 * düzelttiği temiz ad ("Türkiye Üniversite Kampüs Alanları") yazılır.
 */
function displayTopicBlock(language: string, topic: string): string {
  if (language === 'en') {
    return `

TOPIC & TITLE CLEANUP (mandatory):
- Add "displayTopic" to the JSON ROOT: the cleaned, correctly spelled, title-cased, screen-ready version of the user's topic "${topic}". Fix typos, missing characters and broken phrases (e.g. "europ capitals" -> "European Capitals", "tukiye universite boylari" -> "Turkish University Campus Areas"). Max 60 characters.
- Add "displayTitle" to the JSON ROOT: the cleaned, correctly spelled version of the "title" you generated. Keep it uppercase-friendly and max 40 characters.
- These two fields are ADDED to the root next to the schema keys; keep every other key EXACTLY as specified.`
  }
  return `

KONU & BAŞLIK TEMİZLİĞİ (zorunlu):
- JSON KÖKÜNE "displayTopic" ekle: kullanıcının yazdığı "${topic}" konusunun yazım hataları düzeltilmiş, eksik Türkçe karakterleri (ç, ğ, ı, İ, ö, ş, ü) tamamlanmış, bozuk ifadeleri anlamlı hale getirilmiş, ekranda gösterilebilir TEMİZ adı (örn. "tukiye universite boylari" -> "Türkiye Üniversite Kampüs Alanları"). Başlık düzeninde (her kelimenin ilk harfi büyük), en fazla 60 karakter.
- JSON KÖKÜNE "displayTitle" ekle: ürettiğin "title" alanının yazımı düzeltilmiş temiz hali (en fazla 40 karakter).
- Bu iki alan şema anahtarlarının YANINA köke eklenir; diğer tüm anahtarlar AYNEN kalır.`
}

export function isModelUnavailable(err: unknown): boolean {
  if (err instanceof GeminiHttpError) {
    if (err.status === 404) return true
    return /no longer available|not found|does not exist|deprecated|has been retired/i.test(err.message)
  }
  return false
}

/** /v1beta/models listesinden güncel ücretsiz flash modelini seç */
export async function listFreeFlashModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_ROOT}/models?pageSize=100&key=${encodeURIComponent(apiKey)}`)
    if (!res.ok) return null
    const json = (await res.json().catch(() => null)) as { models?: Array<{ name?: string }> } | null
    const ids = (json?.models ?? [])
      .map((m) => (m.name ?? '').replace(/^models\//, ''))
      .filter((id) => id.includes('flash') && !/tts|live|image|video|audio|embedding/i.test(id))
    const priority = GEMINI_TEXT_MODEL_CHAIN
    for (const p of priority) if (ids.includes(p)) return p
    return ids.sort().reverse()[0] ?? null
  } catch {
    return null
  }
}

/** /v1beta/models listesinden generateContent destekleyen ücretsiz flash zinciri */
export async function listFreeFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(`${API_ROOT}/models?pageSize=100&key=${encodeURIComponent(apiKey)}`)
    if (!res.ok) return []
    const json = (await res.json().catch(() => null)) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>
    } | null
    const ids = (json?.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? ['generateContent']).includes('generateContent'))
      .map((m) => (m.name ?? '').replace(/^models\//, ''))
      .filter((id) => id.includes('flash') && !/tts|live|image|video|audio|embedding/i.test(id))
    const priority = GEMINI_TEXT_MODEL_CHAIN
    const rest = ids.filter((i) => !priority.includes(i)).sort().reverse()
    return [...priority.filter((p) => ids.includes(p)), ...rest]
  } catch {
    return []
  }
}

/** Model yoğun/kota hatası mı (503/429)? */
export function isBusyError(err: unknown): boolean {
  return err instanceof GeminiHttpError && (err.status === 503 || err.status === 429)
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export interface ResilientResult {
  text: string
  model: string
  switched: boolean
  /** v1.0.4: üretimi yapan havuz anahtarının numarası (0 tabanlı) */
  keyIndex?: number
  /** v1.0.4: bu üretimde kullanılan farklı anahtar sayısı */
  usedKeys?: number
}

/**
 * 503/429'de 1.5sn + 3sn bekleyip yeniden dener; model yoğun/kullanımdan
 * kalkmışsa aynı ücretsiz anahtarla /v1beta/models zincirindeki sonraki
 * flash modele geçer. Kullanıcıya hata kutusu yerine durum bilgisi iletilir.
 */
export async function generateTextResilient(params: {
  apiKey: string
  /** v1.0.4: ücretsiz anahtar HAVUZU (rotasyonlu). Verilmezse apiKey kullanılır. */
  apiKeys?: string[]
  primaryModel: string
  prompt: string
  onNotice?: (msg: string | null) => void
}): Promise<ResilientResult & { keyIndex?: number; usedKeys?: number }> {
  const { prompt, onNotice } = params
  const keys = parseApiKeys([...(params.apiKeys ?? []), params.apiKey].filter(Boolean).join('\n'))
  syncPoolFromSettings({ apiKey: keys.join('\n') })

  const waits = [1500, 3000]
  const usedKeys = new Set<number>()
  const failures: string[] = []
  let lastErr: unknown = null
  // Havuzdaki her anahtar EN AZ bir tam deneme turu alır; 429/503 gören
  // anahtar soğumaya alınır ve tur ANINDA sıradaki anahtarla devam eder.
  for (let round = 0; round < Math.max(keys.length, 1) + 1; round++) {
    const now = Date.now()
    const entry = acquirePoolKey(now)
    const apiKey = entry?.key ?? keys[round % Math.max(keys.length, 1)]
    const keyIndex = entry?.index ?? round % Math.max(keys.length, 1)
    if (!apiKey) break
    // Katmanlı ÜCRETSİZ zincir: ayarlardaki model → sabit flash zinciri →
    // API'nin gerçekten listelediği diğer ücretsiz flash modeller.
    const chain = [params.primaryModel, ...GEMINI_TEXT_MODEL_CHAIN]
    for (const m of await listFreeFlashModels(apiKey)) {
      if (!chain.includes(m)) chain.push(m)
    }
    let keyQuotaHit = false
    for (const model of chain) {
      for (let attempt = 0; attempt <= waits.length; attempt++) {
        try {
          const text = await callGemini(apiKey, model, prompt)
          reportPoolKey(keyIndex, { ok: true, model })
          usedKeys.add(keyIndex)
          onNotice?.(null)
          return {
            text,
            model,
            switched: model !== params.primaryModel,
            keyIndex,
            usedKeys: usedKeys.size
          }
        } catch (err) {
          lastErr = err
          const status = err instanceof GeminiHttpError ? err.status : 0
          const message = err instanceof Error ? err.message : String(err)
          const reason = classifyGeminiError(status, message)
          if (isBusyError(err)) {
            // v1.0.4: ANAHTAR ROTASYONU — beklemeden sıradaki ücretsiz anahtara geç
            reportPoolKey(keyIndex, { ok: false, httpStatus: status, model, reason, message })
            failures.push(describeKeyAttempt({ keyIndex, model, httpStatus: status, reason }))
            keyQuotaHit = true
            if (usableKeys(getKeyPool()).length > 0) {
              onNotice?.(`Anahtar #${keyIndex + 1} limiti doldu (HTTP ${status}) — sıradaki ücretsiz anahtara geçiliyor…`)
              break
            }
            if (attempt < waits.length) {
              onNotice?.(`Model yoğun (HTTP ${status}). ${waits[attempt] / 1000} sn sonra yeniden denenecek…`)
              await sleep(waits[attempt])
              continue
            }
            onNotice?.('Model yoğun, yedek ücretsiz modele geçiliyor...')
            break
          }
          if (isModelUnavailable(err)) {
            reportPoolKey(keyIndex, { ok: false, httpStatus: status, model, reason, message })
            failures.push(describeKeyAttempt({ keyIndex, model, httpStatus: status, reason }))
            onNotice?.('Model kullanımda değil, yedek ücretsiz modele geçiliyor...')
            break
          }
          // Kalıcı hata (geçersiz anahtar/istek) → bu anahtarı işaretleyip sıradakine geç
          if (reason === 'auth' || reason === 'bad-request') {
            reportPoolKey(keyIndex, { ok: false, httpStatus: status, model, reason, message })
            failures.push(describeKeyAttempt({ keyIndex, model, httpStatus: status, reason }))
            keyQuotaHit = true
            if (usableKeys(getKeyPool()).length > 0) break
          }
          throw err
        }
      }
      if (keyQuotaHit) break
    }
    if (!keyQuotaHit && usableKeys(getKeyPool()).length === 0 && round >= keys.length) break
  }
  onNotice?.(null)
  const base = lastErr instanceof Error ? lastErr : new Error(String(lastErr))
  const uniq = Array.from(new Set(failures))
  if (uniq.length) {
    base.message = `${base.message} | Anahtar denemeleri: ${uniq.slice(-4).join(' | ')}`
  }
  throw base
}

async function callGemini(apiKey: string, model: string, prompt: string): Promise<string> {
  const url = `${API_ROOT}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.85,
      topP: 0.95,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json'
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' }
    ]
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 30000)
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal
    })
  } catch (err) {
    clearTimeout(timer)
    if ((err as Error)?.name === 'AbortError') {
      throw new GeminiHttpError(503, 'İstek zaman aşımına uğradı (30 sn). Model yoğun olabilir, birazdan yeniden denenecek.')
    }
    throw err
  }
  clearTimeout(timer)
  const json = (await res.json().catch(() => null)) as
    | { candidates?: GeminiCandidate[]; error?: { message?: string; status?: string } }
    | null
  if (!res.ok) {
    const message = json?.error?.message ?? `HTTP ${res.status}`
    if (res.status === 400 && /API key not valid/i.test(message)) {
      throw new Error('API anahtarı geçersiz. Ayarlar panelinden Google AI Studio anahtarınızı kontrol edin.')
    }
    if (res.status === 403) {
      throw new GeminiHttpError(403, `Erişim reddedildi (403). ${message}`)
    }
    if (res.status === 429) {
      throw new GeminiHttpError(429, `Kota aşıldı (429). ${message}`)
    }
    if (res.status === 503) {
      throw new GeminiHttpError(503, `Model yoğun (503). ${message}`)
    }
    throw new GeminiHttpError(res.status, `Gemini hatası: ${message}`)
  }
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text.trim()) {
    throw new Error('Gemini boş yanıt döndü. Konuyu değiştirip tekrar deneyin.')
  }
  return text
}

/* ------------------------------------------------------------------ */
/* JSON ayıklama & doğrulama                                           */
/* ------------------------------------------------------------------ */

/** v1.2.0: extractJson ortak modüle taşındı — aynı API korunur. */
export { extractJson } from '@shared/extract'
import { extractJson } from '@shared/extract'

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

function normalizeQuiz(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; questions?: unknown }
  const questions = Array.isArray(src.questions) ? src.questions : []
  const normalized = questions
    .map((q, i) => {
      const item = q as { question?: unknown; options?: unknown; explanation?: unknown }
      const rawOptions = Array.isArray(item.options) ? item.options : []
      const options = rawOptions
        .map((o) => {
          if (typeof o === 'string') return { text: o.trim(), correct: false }
          const obj2 = o as { text?: unknown; correct?: unknown }
          return { text: asString(obj2.text).trim(), correct: Boolean(obj2.correct) }
        })
        .filter((o) => o.text.length > 0)
      // Tam olarak bir doğru cevap garantile
      let correctIdx = options.findIndex((o) => o.correct)
      if (correctIdx < 0) correctIdx = 0
      options.forEach((o, idx) => (o.correct = idx === correctIdx))
      return {
        id: `q${i + 1}`,
        question: asString(item.question).trim(),
        options,
        explanation: asString(item.explanation).trim()
      }
    })
    .filter((q) => q.question.length > 0 && q.options.length >= 2)

  return {
    title: asString(src.title, 'BİLGİ YARIŞMASI').trim().toUpperCase(),
    questions: normalized
  }
}

function normalizeCrossword(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; cols?: unknown; rows?: unknown; clues?: unknown }
  const clues = Array.isArray(src.clues) ? src.clues : []
  const normalized = clues
    .map((c, i) => {
      const item = c as { id?: unknown; direction?: unknown; clue?: unknown; answer?: unknown }
      const direction = item.direction === 'down' ? 'down' : 'across'
      return {
        id: asString(item.id, `c${i + 1}`).trim() || `c${i + 1}`,
        direction: direction as 'across' | 'down',
        number: 0,
        clue: asString(item.clue).trim(),
        answer: normalizeAnswer(asString(item.answer))
      }
    })
    .filter((c) => c.answer.length >= 2 && c.clue.length > 0)

  return {
    title: asString(src.title, 'KARE BULMACA').trim().toUpperCase(),
    cols: Number(src.cols) || 9,
    rows: Number(src.rows) || 9,
    clues: normalized
  }
}

function normalizeDuel(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; items?: unknown }
  const items = (Array.isArray(src.items) ? src.items : [])
    .map((it, i) => {
      const item = it as { question?: unknown; compare?: unknown; a?: unknown; b?: unknown }
      const side = (v: unknown, fallback: string) => {
        const o = (v ?? {}) as { label?: unknown; value?: unknown; display?: unknown }
        return {
          label: asString(o.label, fallback).trim(),
          value: Number(o.value) || 0,
          display: asString(o.display, String(Number(o.value) || 0)).trim()
        }
      }
      return {
        id: `d${i + 1}`,
        question: asString(item.question).trim(),
        compare: item.compare === 'lower' ? ('lower' as const) : ('higher' as const),
        a: side(item.a, 'A'),
        b: side(item.b, 'B')
      }
    })
    .filter((it) => it.question.length > 0 && it.a.label.length > 0 && it.b.label.length > 0)
  return { title: asString(src.title, 'HANGİSİ DAHA?').trim().toUpperCase(), items }
}

function normalizeOrder(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; items?: unknown }
  const items = (Array.isArray(src.items) ? src.items : [])
    .map((it, i) => {
      const item = it as { prompt?: unknown; entries?: unknown }
      const entries = (Array.isArray(item.entries) ? item.entries : [])
        .map((e, j) => {
          const o = e as { label?: unknown; display?: unknown; rank?: unknown }
          return {
            id: `e${i + 1}-${j + 1}`,
            label: asString(o.label).trim(),
            display: asString(o.display).trim(),
            rank: Math.max(1, Math.min(4, Math.round(Number(o.rank) || j + 1)))
          }
        })
        .filter((e) => e.label.length > 0)
      // rank tekilliği garantile
      const seen = new Set<number>()
      for (const e of entries) {
        while (seen.has(e.rank)) e.rank = (e.rank % 4) + 1
        seen.add(e.rank)
      }
      return { id: `o${i + 1}`, prompt: asString(item.prompt).trim(), entries }
    })
    .filter((it) => it.prompt.length > 0 && it.entries.length === 4)
  return { title: asString(src.title, 'KRONOLOJİK SIRALA').trim().toUpperCase(), items }
}

function normalizeShell(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; rounds?: unknown }
  const speeds: Array<'slow' | 'medium' | 'fast'> = ['slow', 'medium', 'fast']
  const rounds = (Array.isArray(src.rounds) ? src.rounds : [])
    .slice(0, 3)
    .map((r, i) => {
      const o = r as { label?: unknown; speed?: unknown; swaps?: unknown; seed?: unknown }
      const speed = speeds.includes(o.speed as 'slow') ? (o.speed as 'slow' | 'medium' | 'fast') : speeds[i] ?? 'medium'
      return {
        id: `r${i + 1}`,
        label: asString(o.label, `${i + 1}. TUR`).trim().toUpperCase(),
        speed,
        swaps: Math.max(1, Math.min(12, Math.round(Number(o.swaps) || 3 + i * 2))),
        seed: Math.max(1, Math.min(99999, Math.round(Number(o.seed) || (i + 1) * 17)))
      }
    })
  const fallback = [
    { id: 'r1', label: '1. TUR — YAVAŞ', speed: 'slow' as const, swaps: 3, seed: 7 },
    { id: 'r2', label: '2. TUR — ORTA', speed: 'medium' as const, swaps: 5, seed: 21 },
    { id: 'r3', label: 'FİNAL — ÇOK HIZLI', speed: 'fast' as const, swaps: 8, seed: 42 }
  ]
  return { title: asString(src.title, 'TOP HANGİ BARDAKTA?').trim().toUpperCase(), rounds: rounds.length ? rounds : fallback }
}

function normalizeClue(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; items?: unknown }
  const effects: Array<'halftone' | 'pixel' | 'zoom'> = ['halftone', 'pixel', 'zoom']
  const items = (Array.isArray(src.items) ? src.items : [])
    .map((it, i) => {
      const o = it as { hint?: unknown; name?: unknown; effect?: unknown; photo?: unknown }
      return {
        id: `k${i + 1}`,
        hint: asString(o.hint).trim(),
        name: asString(o.name).trim().toUpperCase(),
        effect: effects.includes(o.effect as 'halftone') ? (o.effect as 'halftone' | 'pixel' | 'zoom') : effects[i % 3],
        photo: asString(o.photo, '')
      }
    })
    .filter((it) => it.hint.length > 0 && it.name.length > 0)
  return { title: asString(src.title, 'ÜNLÜYÜ TANI').trim().toUpperCase(), items }
}

function normalizeArrowword(obj: unknown): AnyProjectContent {
  const src = obj as { title?: unknown; dateline?: unknown; photo?: unknown; photoEntryId?: unknown; entries?: unknown }
  const dirs: Array<'right' | 'down' | 'left' | 'up'> = ['right', 'down', 'left', 'up']
  const entries = (Array.isArray(src.entries) ? src.entries : [])
    .map((it, i) => {
      const o = it as { id?: unknown; clue?: unknown; answer?: unknown; direction?: unknown }
      const answer = normalizeAnswer(asString(o.answer))
      return {
        id: asString(o.id, `a${i + 1}`) || `a${i + 1}`,
        clue: asString(o.clue).trim().slice(0, 60),
        answer,
        direction: dirs.includes(o.direction as 'right') ? (o.direction as 'right' | 'down' | 'left' | 'up') : i % 2 === 0 ? 'right' : 'down'
      }
    })
    .filter((it) => it.clue.length > 0 && it.answer.length >= 2)
  return {
    title: asString(src.title, 'ÇENGEL BULMACA').trim().toUpperCase().slice(0, 30),
    dateline: asString(src.dateline, '').trim().slice(0, 40),
    photo: asString(src.photo, ''),
    photoEntryId: asString(src.photoEntryId, ''),
    entries
  }
}

function normalizePassaparola(obj: unknown, language = 'tr'): AnyProjectContent {
  const src = obj as { title?: unknown; wheelSize?: unknown; rounds?: unknown }
  // Çark alfabesi: TR Ğ HARİÇ 28 harf, EN 26 harf
  const alphabet = language === 'en'
    ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
    : ['A','B','C','Ç','D','E','F','G','H','I','İ','J','K','L','M','N','O','Ö','P','R','S','Ş','T','U','Ü','V','Y','Z']
  const used = new Set<string>()
  const rounds = (Array.isArray(src.rounds) ? src.rounds : [])
    .map((it, i) => {
      const o = it as { id?: unknown; letter?: unknown; rule?: unknown; clue?: unknown; answer?: unknown }
      const answer = normalizeAnswer(asString(o.answer)).slice(0, 24)
      let letter = asString(o.letter).trim().toLocaleUpperCase(language === 'en' ? 'en-US' : 'tr-TR').slice(0, 2)
      if (letter === 'Ğ') letter = 'G'
      if (!alphabet.includes(letter)) letter = alphabet.includes(answer[0]) ? answer[0] : ''
      if (!letter || used.has(letter)) {
        const alt = answer[0] ?? ''
        letter = alphabet.includes(alt) && !used.has(alt) ? alt : ''
      }
      if (!letter) return null
      used.add(letter)
      return {
        id: asString(o.id, `p${i + 1}`) || `p${i + 1}`,
        letter,
        // v1.1.1: tek kural — harfle başlar
        rule: 'starts' as const,
        clue: asString(o.clue).trim().slice(0, 110),
        answer
      }
    })
    .filter((r): r is { id: string; letter: string; rule: 'starts'; clue: string; answer: string } =>
      Boolean(r) && (r as { clue: string }).clue.length > 0 && (r as { answer: string }).answer.length > 0
    )
  return {
    title: (asString(src.title, language === 'en' ? 'QUIZ WHEEL' : 'BİLGİ ÇARKI') || (language === 'en' ? 'QUIZ WHEEL' : 'BİLGİ ÇARKI')).trim().toLocaleUpperCase(language === 'en' ? 'en-US' : 'tr-TR').replace(/PASAPAROLA/gi, language === 'en' ? 'QUIZ WHEEL' : 'BİLGİ ÇARKI').slice(0, 30),
    // v1.3.1: wheelSize bilgi alanıdır — DAİMA gerçek tur sayısıyla tutarlı
    wheelSize: Math.max(1, Math.min(28, rounds.length || 1)),
    rounds
  }
}

/** v1.2.0: ayarlardan sağlayıcı kimliklerini derler (anahtarlar main'de kalır). */
function credsFromSettings(settings: AppSettings): ProviderCredentials {
  return {
    geminiKeys: parseApiKeys(settings.apiKey),
    groqKey: (settings.groqKey ?? '').trim(),
    openrouterKey: (settings.openrouterKey ?? '').trim(),
    cloudflareKey: (settings.cloudflareKey ?? '').trim(),
    cloudflareAccountId: (settings.cloudflareAccountId ?? '').trim(),
    models: settings.providerModels ?? {}
  }
}

/** v1.2.0: oturum içi yuvarlanan "son üretilenler" listesi (şablon başına). */
const recentByTemplate = new Map<string, string[]>()
const RECENT_CAP = 24
function pushRecent(template: string, texts: string[]): void {
  const cur = recentByTemplate.get(template) ?? []
  recentByTemplate.set(template, [...texts, ...cur].slice(0, RECENT_CAP))
}

export function registerContentHandlers(store: SettingsStore) {
  ipcMain.handle('content:generate', async (_e, req: GenerateContentRequest): Promise<GenerateContentResult> => {
    const settings = store.get()
    // v1.2.0: çoklu sağlayıcı — en az BİR yapılandırılmış sağlayıcı yeter
    const poolKeys = parseApiKeys(settings.apiKey)
    const creds = credsFromSettings(settings)
    if (configuredProviders(creds).length === 0) {
      return { ok: false, error: 'Yapılandırılmış sağlayıcı yok. Ayarlar → Sağlayıcılar bölümünden en az bir ücretsiz API anahtarı ekleyin (Gemini / Groq / OpenRouter / Cloudflare).' }
    }
    // v1.5.0: üst sınır şablon kayıt defterinden (yeni şablonlar dahil)
    const countMax = TEMPLATE_META[req.template]?.maxCount ?? (req.template === 'passaparola' ? 28 : req.template === 'shell' ? 3 : 12)
    const count = Math.max(1, Math.min(countMax, Math.round(req.count || 5)))
    const topic = (req.topic || '').trim() || 'genel kültür'
    const prompts: Record<string, (t: string, c: number, d?: string, n?: number) => string> = {
      quiz: quizPrompt,
      crossword: crosswordPrompt,
      duel: duelPrompt,
      order: orderPrompt,
      shell: shellPrompt,
      clue: cluePrompt,
      arrowword: arrowwordPrompt,
      passaparola: passaparolaPrompt,
      // v1.5.0: yapay zekâ ile üretilen beş yeni şablon
      // (math + flag YERELDİR: store.generateLocal, 0 API çağrısı)
      proverb: proverbPrompt,
      myth: mythPrompt,
      odd: oddPrompt,
      anagram: anagramPrompt,
      match: matchPrompt
    }
    const difficulty = req.difficulty ?? 'medium'
    const lang = req.language ?? settings.language ?? 'tr'
    // v1.2.0: çeşitlilik tohumları + anti-tekrar listeleri prompt'a damgalanır
    const avoidKeys = (Array.isArray(req.avoid) ? req.avoid : []).map((k) => String(k)).filter(Boolean)
    const sessionRecent = recentByTemplate.get(req.template) ?? []
    const recentKeys = Array.isArray(req.recent) && req.recent.length ? req.recent.map(String) : sessionRecent
    const angles = pickAngles(lang === 'en' ? 'en' : 'tr', 2)
    const prompt =
      (prompts[req.template] ?? quizPrompt)(topic, count, difficulty, req.nonce ?? 0) +
      languageBlock(lang, req.template) +
      displayTopicBlock(lang, topic) +
      '\n' +
      leakRuleBlock(lang === 'en' ? 'en' : 'tr') +
      '\n' +
      varietyBlock(lang === 'en' ? 'en' : 'tr', angles, recentKeys, avoidKeys)
    const notice = (msg: string) => {
      if (!_e.sender.isDestroyed()) _e.sender.send('gen:notice', msg)
    }
    try {
      // v1.2.0: YÖNLENDİRİLMİŞ üretim — random/fallback/belirli mod + failover
      const mode: RoutingMode = settings.routing ?? (configuredProviders(creds).length > 1 ? 'random' : 'fallback')
      const routed = await generateTextRouted({
        creds,
        mode,
        prompt,
        geminiModel: settings.geminiModel || DEFAULT_GEMINI_MODEL,
        validate: (text) => extractJson(text),
        onNotice: notice
      })
      const raw = routed.text
      notice(`Sağlayıcı: ${routed.provider}`)
      const parsed = extractJson(raw)
      // v1.0.8: Bilgi Çarkı DOĞRULUK DENETİMİ — ikinci ücretsiz istek turları
      // tek tek doğrular/onarır (yanlış bilgiler videoya ulaşmaz). İstek
      // başarısız olursa ÜRETİM ASLA bloklanmaz: ilk içerikle devam edilir.
      let effectiveParsed: unknown = parsed
      if (req.template === 'passaparola') {
        try {
          const roundsRaw = (parsed as { rounds?: unknown } | null)?.rounds
          if (Array.isArray(roundsRaw) && roundsRaw.length > 0) {
            const check = await generateTextRouted({
              creds,
              mode,
              prompt: passFactCheckPrompt(lang, JSON.stringify(roundsRaw)),
              geminiModel: settings.geminiModel || DEFAULT_GEMINI_MODEL,
              validate: (text) => extractJson(text),
              onNotice: notice
            })
            const fixed = extractJson(check.text) as { rounds?: unknown } | null
            if (fixed && Array.isArray(fixed.rounds) && fixed.rounds.length > 0) {
              effectiveParsed = { ...(parsed as Record<string, unknown>), rounds: fixed.rounds }
            }
          }
        } catch {
          /* denetim opsiyoneldir */
        }
      }
      const normalizers: Record<string, (o: unknown) => AnyProjectContent> = {
        quiz: normalizeQuiz,
        crossword: normalizeCrossword,
        duel: normalizeDuel,
        order: normalizeOrder,
        shell: normalizeShell,
        clue: normalizeClue,
        arrowword: normalizeArrowword,
        passaparola: (o: unknown) => normalizePassaparola(o, req.language ?? settings.language ?? 'tr'),
        // v1.5.0: yeni şablonlar ortak normalizeContent üzerinden geçer
        proverb: (o: unknown) => normalizeContent('proverb', o) as AnyProjectContent,
        myth: (o: unknown) => normalizeContent('myth', o) as AnyProjectContent,
        odd: (o: unknown) => normalizeContent('odd', o) as AnyProjectContent,
        anagram: (o: unknown) => normalizeContent('anagram', o) as AnyProjectContent,
        match: (o: unknown) => normalizeContent('match', o) as AnyProjectContent
      }
      const normalized = (normalizers[req.template] ?? normalizeQuiz)(effectiveParsed)
      // v1.2.0: ORTAK DOĞRULAMA KATMANI — hangi sağlayıcı yanıtlarsa yanıtlasın
      // keskin kurallar (harfle başlar/onarım, düello tutarlılığı, bulmaca
      // normalizasyonu) + avoid listesine karşı dedup burada uygulanır.
      const pipe = runValidationLayer(req.template, normalized, {
        lang: lang === 'en' ? 'en' : 'tr',
        avoidKeys
      })
      let base = pipe.content
      // v1.3.1: BİLGİ ÇARKI PARÇALI TAMAMLAMA — tek istekte 28 tur gelmezse
      // (çıktı limiti / sağlayıcı kırpması) eksik harfler için ek istek atılır;
      // her ek istek de router/failover zincirinden geçer. Hiç harf atlanmaz.
      if (req.template === 'passaparola') {
        const alpha = alphabetFor(lang)
        let roundsNow = ((base as unknown as { rounds?: Array<Record<string, unknown>> }).rounds ?? []).slice()
        let guard = 0
        while (roundsNow.length < count && guard < 4) {
          guard++
          const coveredSet = new Set(roundsNow.map((r) => String(r.letter)))
          const missingExact = count >= alpha.length ? alpha.filter((l) => !coveredSet.has(l)) : []
          const forced = missingExact.slice(0, 10)
          const need = Math.min(10, count - roundsNow.length)
          const extraPrompt =
            passaparolaPrompt(topic, forced.length > 0 ? forced.length : need, difficulty, (req.nonce ?? 0) + guard * 7) +
            '\n' +
            leakRuleBlock(lang === 'en' ? 'en' : 'tr') +
            (forced.length > 0
              ? `\nZORUNLU HARFLER (${forced.length}): ${forced.join(' ')} — YALNIZCA bu harfler için birer tur üret, başka harf kullanma.`
              : `\nŞU HARFLERİ KULLANMA: ${[...coveredSet].join(' ')} — yalnızca bunlar DIŞINDA yeni harfler seç.`)
          try {
            const routedExtra = await generateTextRouted({
              creds,
              mode,
              prompt: extraPrompt,
              geminiModel: settings.geminiModel || DEFAULT_GEMINI_MODEL,
              validate: (t) => extractJson(t),
              onNotice: notice
            })
            const normExtra = normalizePassaparola(extractJson(routedExtra.text), lang)
            const cleaned = runValidationLayer('passaparola', normExtra, {
              lang: lang === 'en' ? 'en' : 'tr',
              avoidKeys: [...avoidKeys, ...roundsNow.map((r) => normalizeKey(`${r.clue} ${r.answer}`))]
            })
            const addRounds = (cleaned as unknown as { rounds?: Array<Record<string, unknown>> }).rounds ?? []
            const before = roundsNow.length
            for (const r of addRounds) {
              if (roundsNow.length >= count) break
              const L = String(r.letter)
              if (coveredSet.has(L)) continue
              coveredSet.add(L)
              roundsNow.push(r)
            }
            if (roundsNow.length === before) break // model yeni harf üretemedi
            base = { ...(base as unknown as Record<string, unknown>), rounds: roundsNow } as unknown as typeof base
          } catch {
            break // zincir tükendi → elde olanla devam (hata kutusu yok)
          }
        }
        base = { ...(base as unknown as Record<string, unknown>), wheelSize: roundsNow.length } as unknown as typeof base
      }
      // v1.2.0: yuvarlanan "son üretilenler" listesini tazele (anti-tekrar)
      pushRecent(req.template, extractItems(req.template, base).map((it) => it.text))
      // v1.0.6: AI'nin temiz display alanlarını içeriğe damgala — intro kartı
      // ham kullanıcı girdisini DEĞİL displayTopic'i gösterir.
      const pRec = (parsed ?? {}) as Record<string, unknown>
      const bRec = base as unknown as Record<string, unknown>
      const dtRaw = typeof pRec.displayTopic === 'string' ? pRec.displayTopic.trim() : ''
      if (dtRaw) {
        bRec.displayTopic = dtRaw.slice(0, 80)
        const existing = typeof bRec.introTopic === 'string' ? bRec.introTopic.trim() : ''
        if (!existing) bRec.introTopic = bRec.displayTopic
      }
      const dTitleRaw = typeof pRec.displayTitle === 'string' ? pRec.displayTitle.trim() : ''
      if (dTitleRaw) bRec.displayTitle = dTitleRaw.slice(0, 60)
      const content = normalizeContent(req.template, base) as AnyProjectContent
      const asRec = content as unknown as Record<string, unknown>
      const len = (key: string) => (Array.isArray(asRec[key]) ? (asRec[key] as unknown[]).length : 0)
      const minLen: Record<string, [string, number]> = {
        quiz: ['questions', 1],
        crossword: ['clues', 3],
        duel: ['items', 1],
        order: ['items', 1],
        shell: ['rounds', 1],
        clue: ['items', 1],
        arrowword: ['entries', 3],
        passaparola: ['rounds', 3],
        // v1.5.0: yeni şablonlar (en az 1 öğe; eksikler store'da tamamlanır)
        proverb: ['items', 1],
        myth: ['items', 1],
        odd: ['items', 1],
        anagram: ['items', 1],
        match: ['items', 1]
      }
      const [key, min] = minLen[req.template] ?? ['questions', 1]
      if (len(key) < min) {
        return { ok: false, error: 'Model yeterli içerik üretemedi. Konuyu değiştirip tekrar deneyin.', raw }
      }
      // Bardakta Top: zorluk -> karıştırma hızı/hamle sayısı
      if (req.template === 'shell') {
        const cfg = SHELL_DIFFICULTY_PLAN
        const rounds = (content as { rounds: Array<{ speed: 'slow' | 'medium' | 'fast'; swaps: number }> }).rounds
        const plan = cfg[difficulty] ?? cfg.medium
        rounds.forEach((r, i) => {
          const p = plan[i] ?? plan[plan.length - 1]
          r.speed = p.speed
          r.swaps = p.swaps
        })
      }
      return { ok: true, content, raw }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('content:hasKey', () => parseApiKeys(store.get().apiKey).length > 0)
}
