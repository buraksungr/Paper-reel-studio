/**
 * Paper Reel Studio — paylaşılan tipler.
 * Bu dosya hem Electron main process, hem renderer (UI), hem de Remotion
 * kompozisyonları tarafından kullanılır. Bu yüzden hiçbir Node/DOM API'sine
 * bağımlı olmamalıdır.
 */

import type { GeminiErrorReason } from './apiKeys'
import type { ProviderId, RoutingMode } from './providers'

/* ------------------------------------------------------------------ */
/* Tema                                                                */
/* ------------------------------------------------------------------ */

export interface ThemeSettings {
  /** Videonun zemini (özelleştirilebilir). */
  background: string
  /** Video yazı rengi (zemin üstündeki başlık/etiket/metinler). */
  fontColor: string
}

/* ------------------------------------------------------------------ */
/* Yarışma (Çoktan Seçmeli)                                            */
/* ------------------------------------------------------------------ */

export interface QuizOption {
  /** Görünen metin, örn. "İstanbul" */
  text: string
  /** Doğru şık mı? */
  correct?: boolean
}

export interface QuizQuestion {
  id: string
  /** Soru metni (Türkçe) */
  question: string
  /** 4 şık (A, B, C, D). Tam olarak 1 tanesi doğru olmalı. */
  options: QuizOption[]
  /** Cevap açıklaması — seslendirmede ve cevap ekranında kullanılır. */
  explanation?: string
}

export interface QuizContent {
  /** Video üst başlığı (kategori/rozet), örn. "KAHVE BİLGİSİ" */
  title: string
  questions: QuizQuestion[]
}

/* ------------------------------------------------------------------ */
/* Kare Bulmaca (Crossword)                                            */
/* ------------------------------------------------------------------ */

export interface CrosswordClue {
  /** "Across" için satır, "Down" için sütun */
  id: string
  direction: 'across' | 'down'
  /** Izgaradaki numara (1'den başlar, her başlangıç karesinde artar) */
  number: number
  /** İpucu metni (Türkçe, altyazısız) */
  clue: string
  /** Büyük harfle yazılmış cevap. Türkçe karakter desteklenir. */
  answer: string
}

export interface CrosswordContent {
  title: string
  /** Kaç sütun (genişlik). 1080px tuvale sığacak şekilde 7–11 önerilir. */
  cols: number
  rows: number
  clues: CrosswordClue[]
}

/* ------------------------------------------------------------------ */
/* Genel proje                                                         */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* İkili Düello                                                        */
/* ------------------------------------------------------------------ */

export interface DuelSide {
  /** Kart üstü etiket, örn. "Fil" */
  label: string
  /** Karşılaştırma için sayısal değer */
  value: number
  /** Videoda açılacak gösterim, örn. "7 yıl" veya "1938" */
  display: string
}

export interface DuelItem {
  id: string
  /** "Hangisi daha uzun yaşar?" */
  question: string
  /** higher: büyük değer kazanır, lower: küçük değer kazanır */
  compare: 'higher' | 'lower'
  a: DuelSide
  b: DuelSide
}

export interface DuelContent {
  title: string
  items: DuelItem[]
}

/* ------------------------------------------------------------------ */
/* Kronolojik / Büyüklük Sıralaması                                    */
/* ------------------------------------------------------------------ */

export interface OrderEntry {
  id: string
  label: string
  /** Sağ tarafta açılacak değer, örn. "1938" */
  display: string
  /** 1'den başlayan doğru sıra */
  rank: number
}

export interface OrderItem {
  id: string
  /** "Eskiden yeniye sırala" */
  prompt: string
  /** Editördeki/görüntüdeki karışık sıra = dizi sırası */
  entries: OrderEntry[]
}

export interface OrderContent {
  title: string
  items: OrderItem[]
}

/* ------------------------------------------------------------------ */
/* Bardakta Top                                                        */
/* ------------------------------------------------------------------ */

export type ShellSpeed = 'slow' | 'medium' | 'fast'

export interface ShellRound {
  id: string
  /** "1. Tur — Yavaş" */
  label: string
  speed: ShellSpeed
  /** Yer değiştirme (swap) sayısı */
  swaps: number
  /** Deterministik karıştırma tohumu */
  seed: number
}

export interface ShellContent {
  title: string
  rounds: ShellRound[]
}

/* ------------------------------------------------------------------ */
/* Gazete Kupürü: Ünlüyü Tanı                                          */
/* ------------------------------------------------------------------ */

export type ClueEffect = 'halftone' | 'pixel' | 'zoom'

export interface ClueItem {
  id: string
  /** Tek satırlık ipucu */
  hint: string
  /** Ünlünün adı */
  name: string
  effect: ClueEffect
  /** public/ altındaki yol, örn. "photos/123.jpg" — kullanıcı yükler */
  photo: string
}

export interface ClueContent {
  title: string
  items: ClueItem[]
}

/* ------------------------------------------------------------------ */
/* Gazete Kupürü — Çengel Bulmaca (Arrowword)                          */
/* ------------------------------------------------------------------ */

export type ArrowDirection = 'right' | 'down' | 'left' | 'up'

export interface ArrowEntry {
  id: string
  /** Izgara içindeki ipucu kutusunda yazan metin */
  clue: string
  /** Büyük harfli cevap (tek kelime) */
  answer: string
  /** Cevap hücrelerinin ilerleme yönü (ok bu yöne bakar) */
  direction: ArrowDirection
}

export interface ArrowwordContent {
  title: string
  /** Gazete başlığı / tarih şeridi (opsiyonel) */
  dateline?: string
  /** Sol üst fotoğraf karesi (public/ altındaki yol). Boşsa yer tutucu desen. */
  photo?: string
  /** Fotoğraf okunun bağlandığı kelime (entry id). Boşsa ilk kelime. */
  photoEntryId?: string
  /**
   * v1.0.5: "Fotoğraf Kullan" anahtarı. false ise sol üstte fotoğraf karesi
   * AYRILMAZ (boş çerçeve yok); o hücreler normal ızgaraya katılır.
   */
  photoEnabled?: boolean
  entries: ArrowEntry[]
}

/* ------------------------------------------------------------------ */
/* Bilgi Çarkı (Quiz Wheel)                                            */
/* ------------------------------------------------------------------ */

// v1.1.1: YALNIZCA 'starts' — "içinde geçer" kuralı kaldırıldı; çarkta her
// cevap ATANDIĞI harfle başlamak zorundadır (Türkçe harfler dahil)
export type LetterRule = 'starts'

export interface PassaparolaRound {
  id: string
  /** Tek büyük harf (TR: Ç Ğ İ Ö Ş Ü dahil) */
  letter: string
  /** "B harfiyle başlar" / "İçinde B harfi geçer" */
  rule: LetterRule
  /** Tanım / ipucu */
  clue: string
  /** Tek kelimelik cevap */
  answer: string
}

export interface PassaparolaContent {
  title: string
  /** Tur sayısı (4–28; çark görsel olarak her zaman tam alfabeyi gösterir) */
  wheelSize?: number
  rounds: PassaparolaRound[]
}

/* ------------------------------------------------------------------ */
/* v1.5.0 — YEDİ YENİ ŞABLON                                           */
/* ------------------------------------------------------------------ */

/** 1) Atasözü / Deyim Tamamla */
export interface ProverbItem {
  id: string
  /** Yarım atasözü; eksik kelime yerine "___" (örn. "Damlaya damlaya ___ olur") */
  prompt: string
  /** Eksik tek kelime (büyük harf saklanır, seslendirmede normal yazım kullanılır) */
  answer: string
  /** İsteğe bağlı kaynak/kalıp notu (ekranda gösterilmez) */
  note?: string
}
export interface ProverbContent {
  title: string
  items: ProverbItem[]
}

/** 2) Mit mi, Gerçek mi? */
export type MythVerdict = 'true' | 'myth'
export interface MythItem {
  id: string
  /** Kısa iddia (en fazla ~10 kelime) */
  claim: string
  verdict: MythVerdict
  /** En fazla bir cümlelik açıklama (yalnızca ekranda, seslendirilmez) */
  note: string
}
export interface MythContent {
  title: string
  items: MythItem[]
}

/** 3) Farklı Olanı Bul */
export interface OddItem {
  id: string
  /** 4 kısa kelime — üçü aynı gruba ait */
  words: [string, string, string, string]
  /** Farklı olanın 0 tabanlı indeksi (karıştırma sonrası konum) */
  oddIndex: number
  /** Grubun adı (örn. "Besteciler") */
  group: string
}
export interface OddContent {
  title: string
  items: OddItem[]
}

/** 4) Hızlı İşlem (tamamen yerel üretim) */
export interface MathItem {
  id: string
  /** Ekranda yazan işlem (örn. "17 × 6 = ?") */
  expression: string
  /** Tam sayı, pozitif sonuç */
  answer: number
  /** TTS için işlem okunuşu (örn. "on yedi çarpı altı") */
  spoken: string
}
export interface MathContent {
  title: string
  items: MathItem[]
}

/** 5) Karışık Harfler (Anagram) */
export interface AnagramItem {
  id: string
  /** 4–8 harfli kelime */
  word: string
  /** Kategori ipucu (cevap kelimesini İÇERMEZ) */
  category: string
  /** Karışık dizilim (boşsa uygulama üretir; asla kelimenin kendisi olmaz) */
  scrambled: string
}
export interface AnagramContent {
  title: string
  items: AnagramItem[]
}

/** 6) Eşleştir (1 set = 1 soru) */
export interface MatchPair {
  /** Sol sütun öğesi */
  left: string
  /** Sağ sütun öğesi (doğru eşleşme) */
  right: string
}
export interface MatchItem {
  id: string
  /** Set kategorisi (örn. "Ülke — Başkent") */
  category: string
  /** 4 doğru çift (Sol N ↔ Sağ N) */
  pairs: [MatchPair, MatchPair, MatchPair, MatchPair]
  /** Sağ sütunun karışık sırası (0..3 indeksleri; hiçbir öğe kendi karşısında başlamaz) */
  rightOrder: number[]
}
export interface MatchContent {
  title: string
  items: MatchItem[]
}

/**
 * 7) Ülkeyi Bil (v1.5.4'e kadar "Bayrak Tanı") — yerel, paket içi veriler.
 *
 * Bayrak başta GİZLİDİR ("?" çerçevesi); ekrana sırayla ülke ipuçları
 * damgalanır (kıta → nüfus → yüzölçümü → komşu → renkler → para → dil →
 * başkent → telefon kodu → TLD). İpuçlar `shared/countryClues` tarafından
 * PAKETE GÖMÜLÜ olgu tablosundan üretilir: internetsiz, API'siz, ₺0.
 */
export interface FlagItem {
  id: string
  /** ISO 3166-1 alpha-2 ülke kodu (küçük harf dosya adı: flags/tr.png) */
  code: string
  /** Türkçe ülke adı */
  country: string
  /** İngilizce ülke adı (EN modu için) */
  countryEn: string
  /**
   * v1.5.4: görsel efekt KALDIRILDI (bulanıklaştırma/pikselleştirme/yakın
   * kesit yok). Alan yalnızca eski projeler/CSV dosyaları için OPSIYONELDİR;
   * video bileşeni bu alanı artık okumaz.
   */
  effect?: ClueEffect
}
export interface FlagContent {
  title: string
  items: FlagItem[]
}

/* ------------------------------------------------------------------ */
/* v1.6.0 — YENİ ŞABLONLAR                                             */
/* ------------------------------------------------------------------ */

/**
 * 1) SIRADAKİ SAYI — tamamen yerel üretim (AI YOK).
 *
 * Ekranda bir sayı dizisi ve sonunda "?" kutusu görünür; süre bitince "?"
 * YEŞİL olur ve doğru sayı açılır. Cevap KODDA hesaplanır ve dizinin
 * BELİRSİZ olmaması doğrulanır: `shared/sequence` içindeki kural aileleri
 * diziyi birden fazla farklı devamla açıklayabiliyorsa öğe REDDEDİLİR.
 */
export interface SequenceItem {
  id: string
  /** Ekranda görünen dizi (en çok 6 sayı, "?" hariç) */
  numbers: number[]
  /** Kodda hesaplanan TEK doğru devam */
  answer: number
  /** Kuralın kısa insan-okur açıklaması (editörde görünür, videoda gösterilmez) */
  rule: string
  /** Seslendirme için dizinin Türkçe/İngilizce okunuşu */
  spoken: string
}
export interface SequenceContent {
  title: string
  items: SequenceItem[]
}

/**
 * 2) BÜYÜKTEN KÜÇÜĞE SIRALA — Kronolojik Sırala'nın şerit animasyonunu
 * birebir kullanır (yeni sistem YOK). Her satırda yön EKRANDA yazılıdır.
 * Değerler sayısal olmak zorundadır; sıra KODDA doğrulanır ve yakın
 * beraberlikler (belirsiz sıralama) öğeyi düşürür.
 */
export type RankDirection = 'desc' | 'asc'
export interface RankEntry {
  id: string
  label: string
  /** Karşılaştırılan sayısal değer (kodda sıralanır) */
  value: number
  /** Ekranda açılacak gösterim ("1.4 milyon", "12 kg"…) */
  display: string
  /** 1'den başlayan doğru sıra (yöne göre kodda hesaplanır) */
  rank: number
}
export interface RankItem {
  id: string
  /** "Bu ülkeleri nüfusuna göre sırala" */
  prompt: string
  direction: RankDirection
  entries: RankEntry[]
}
export interface RankContent {
  title: string
  items: RankItem[]
}

/**
 * 3) KELİME TAHMİNİ — 5 harfli Türkçe kelime + 2-3 HAZIR tahmin.
 *
 * Kutu renkleri (yeşil/sarı/gri) KODDA hesaplanır: önce yeşiller, sonra
 * sarılar (mükerrer harf kuralıyla). Hazır tahminler, pakete gömülü çevrimdışı
 * 5-harfli kelime listesine göre cevabı TEK ANLAMLI belirleyecek biçimde
 * seçilir; belirlemiyorsa tahmin eklenir (en çok 5), yine olmuyorsa öğe düşer.
 * Türkçe karolar doğrudur: İ ve I AYRI harftir.
 */
export type WordleMark = 'green' | 'yellow' | 'grey'
export interface WordleGuess {
  /** 5 harfli tahmin (büyük harf saklanır) */
  word: string
  /** Harf başına renk — KODDA hesaplanır, asla elle yazılmaz */
  marks: WordleMark[]
}
export interface WordleItem {
  id: string
  /** 5 harfli cevap kelime */
  answer: string
  /** 2-5 hazır tahmin (renkleriyle) */
  guesses: WordleGuess[]
  /** Kategori ipucu (cevabı İÇERMEZ; seslendirilmez) */
  category: string
}
export interface WordleContent {
  title: string
  items: WordleItem[]
}

/**
 * 4) MİNİ SUDOKU (4×4) — yerel üretici + çözücü.
 *
 * Her bulmaca kodda üretilir ve ÇÖZÜMÜNÜN TEK olduğu kanıtlanır (çözücü
 * 1'den fazla çözüm bulursa bulmaca reddedilir). İpucu sayısı zorluğa göre
 * değişir. Video: gazete ızgarası, hücreler teker teker dolar, tamamlanınca
 * yeşile döner. Seslendirme YOKTUR (kavram cümlesi + kapanış hariç).
 */
export interface SudokuItem {
  id: string
  /** 16 hücre (satır satır); 0 = boş */
  puzzle: number[]
  /** 16 hücrelik TEK çözüm */
  solution: number[]
  /** Zorluk etiketi (editörde görünür) */
  givens: number
}
export interface SudokuContent {
  title: string
  items: SudokuItem[]
}

/**
 * 5) YANLIŞ HANGİSİ? — üç ifade (A/B/C), biri YANLIŞ.
 *
 * Yanlış olan kırmızı ✗ alır, diğerleri yeşil olur ve tek cümlelik düzeltme
 * açılır. İfadeler en çok 10 kelimedir; doğrulanabilir genel kültür dışına
 * çıkılmaz (siyaset/din/tartışmalı konu/sağlık tavsiyesi YOK). Yanlışın
 * konumu her öğede KARMA'dır. Seslendirme üç ifadeyi okur, cevap anında
 * YALNIZCA harfi söyler.
 */
export interface FalseOneItem {
  id: string
  /** Opsiyonel başlık satırı (boş olabilir) */
  question: string
  /** Tam 3 kısa ifade */
  statements: [string, string, string]
  /** Yanlış olanın 0 tabanlı indeksi */
  falseIndex: number
  /** Tek cümlelik düzeltme (yalnızca ekranda) */
  correction: string
}
export interface FalseOneContent {
  title: string
  items: FalseOneItem[]
}

/**
 * 6) HARİTA TANI — ülke silueti (bulanıklaştırma YOK) + kademeli ipuçları.
 *
 * Siluetler Natural Earth (kamu malı) sınır verisinden PAKETE GÖMÜLÜ,
 * tek renk + siyah kontur, gazete baskısı görünümünde üretilir. İpuçları
 * Ülkeyi Bil'in olgu tablosundan gelir (`shared/countryClues`); ipuçlarında
 * cevap SIZMAZ. Küçük ada/ince ülkeler için çerçeve otomatik yakınlaşır.
 */
export interface MapItem {
  id: string
  /** ISO 3166-1 alpha-2 (küçük harf) */
  code: string
  country: string
  countryEn: string
}
export interface MapContent {
  title: string
  items: MapItem[]
}

export type TemplateId =
  | 'quiz'
  | 'crossword'
  | 'duel'
  | 'order'
  | 'shell'
  | 'clue'
  | 'arrowword'
  | 'passaparola'
  // v1.5.0 — yedi yeni şablon
  | 'proverb'
  | 'myth'
  | 'odd'
  | 'math'
  | 'anagram'
  | 'match'
  | 'flag'
  // v1.6.0 — altı yeni şablon (öncelik sırası)
  | 'sequence'
  | 'rank'
  | 'wordle'
  | 'sudoku'
  | 'map'
  | 'falseone'

/** Tüm şablon kimlikleri (sıra = soldaki paneldeki sıra). */
export const TEMPLATE_IDS: TemplateId[] = [
  'quiz',
  'crossword',
  'duel',
  'order',
  'shell',
  'clue',
  'arrowword',
  'passaparola',
  'proverb',
  'myth',
  'odd',
  'math',
  'anagram',
  'match',
  'flag',
  'sequence',
  'rank',
  'wordle',
  'sudoku',
  'map',
  'falseone'
]

export interface VoiceSettings {
  enabled: boolean
  /**
   * "gemini" = Google AI Studio TTS (varsayılan; kendi içinde ücretsiz Gemini
   * TTS modelleri arasında kademeli zincir kurar).
   * "edge" = YALNIZCA kullanıcı elle seçerse kullanılan ücretsiz edge-tts.
   * Uygulama gemini modunda kendiliğinden edge'e DÜŞMEZ.
   */
  engine: 'gemini' | 'edge'
  /** edge-tts ses adı */
  edgeVoice: string
  /** Gemini TTS ses adı, örn. "Kore" */
  geminiVoice: string
  rate: number
  volume: number
  sfxEnabled: boolean
  sfxVolume: number
  /**
   * v1.0.6: SFX ses paketi seçimleri (kategori → seçenek id).
   * Boş bırakılan kategori varsayılan sesini kullanır; seçim hem canlı
   * önizlemede hem FFmpeg render'ında BİREBİR aynı dosyayı çaldırır.
   */
  sfxChoices?: Partial<Record<'intro' | 'transition' | 'countdown' | 'cta' | 'reveal' | 'outro', string>>
  /**
   * v1.0.5: "Sadece SFX (Seslendirmesiz)" modu. true iken HİÇBİR TTS isteği
   * yapılmaz; video ekran süreleri metin uzunluğundan otomatik hesaplanır ve
   * tüm ses efektleri (whoosh, tik, gong, kapanış) çalmaya devam eder.
   */
  sfxOnly?: boolean
  /**
   * v1.5.4: Ülkeyi Bil — "İpuçlarını da seslendir". VARSAYILAN KAPALI:
   * ipuçları yalnızca ekranda damgalanır (soru klibi üretilmez). Açıkken her
   * ülke için ipuçları tek klipte sırayla okunur (`fl{n}-question`) ve soru
   * fazı bu klibin GERÇEK süresine senkronlanır.
   */
  flagClueVoice?: boolean
  /**
   * v1.5.5: giriş kartındaki KAVRAM ŞERİDİ seslendirilsin mi? VARSAYILAN AÇIK:
   * şerit metni tek bir `concept` klibi olarak üretilir ve şerit bu klibin
   * GERÇEK süresi boyunca ekranda kalır. Kapalıyken (veya seslendirme kapalıyken)
   * şerit yalnızca GÖRSEL kalır ve giriş süresi değişmez.
   */
  conceptVoice?: boolean
}

/** v1.0.6: video temposu çarpanı seçici (Hızlı ~%20 kısaltır, Yavaş ~%25 uzatır). */
export type TempoMode = 'fast' | 'balanced' | 'slow'

export interface RenderSettings {
  fps: number
  /** Soru/ipucu ekranda kalma süresi (sn) */
  introSeconds: number
  /** Geri sayım süresi (sn) */
  countdownSeconds: number
  /** Cevap/çözüm gösterim süresi (sn) */
  revealSeconds: number
  /** v1.0.6: otomatik ekran süreleri temposu (varsayılan: balanced) */
  tempo?: TempoMode
  /**
   * v1.1.0: Ünlüyü Tanı — bulanık fotoğrafın kademeli NETLEŞME süresi (sn).
   * Önizleme ve FFmpeg render aynı kare matematiğini kullanır (2..10 sn).
   */
  unblurSeconds?: number
  /**
   * v1.5.4: Ülkeyi Bil — ekrana damgalanan İPUCU SAYISI (3..6, varsayılan 4).
   * Zaman çizelgesi soru fazını bu sayıya göre uzatır; önizleme ile MP4 aynı
   * damga karelerini kullanır (`countryClueStampFrames`).
   */
  countryClues?: number
  /**
   * v1.5.5 KAVRAM ŞERİDİ: giriş kartının altında kanalın KISA konsept
   * açıklaması gösterilir (ve isteğe bağlı seslendirilir). `conceptText` boşsa
   * kanala göre varsayılan metin kullanılır. Şerit hem canlı önizlemede hem
   * FFmpeg render'ında BİREBİR aynı süreyle görünür.
   */
  conceptLine?: boolean
  conceptText?: string
}

/**
 * v1.1.0: Nesne Taşıma Modu — öğe kimliği → özel (x, y) piksel kayması.
 * Hem canlı önizlemede hem FFmpeg render'da (ve kapak PNG'sinde) birebir
 * aynı transform uygulanır; 1080×1920 sahne koordinat sistemindedir.
 */
export type ElementOffsets = Record<string, { x: number; y: number }>

export interface ProjectSettings {
  theme: ThemeSettings
  voice: VoiceSettings
  render: RenderSettings
}

/**
 * Seslendirme klibi türü — sunucu scriptindeki satır tipi.
 * v1.5.5: `'concept'` = giriş kartındaki kavram/konsept şeridi anonsu
 * (yalnızca kavram şeridi AÇIKKEN üretilir; kapanınca klip yok sayılır).
 */
export type VoiceClipKind = 'question' | 'answer' | 'cta' | 'outro' | 'concept'

export interface SyncedAudio {
  /**
   * "question" | "answer" | "cta" (tek seferlik beğen/takip et çağrısı) |
   * "outro" (v1.0.3: kapanış ekranı sunucu anonsu)
   */
  kind: VoiceClipKind
  /** public/ altındaki yol, örn. "audio/quiz-q1-question.mp3" */
  file: string
  /** saniye */
  durationSeconds: number
  /**
   * v1.5.3 SES KİLİTİ KAYDI: klip hangi model/ses/motor/dille üretildi?
   * Karışık ses algılaması (uyarı + tek tıkla düzeltme) bu alanlara bakar.
   */
  model?: string
  voice?: string
  engine?: 'gemini' | 'edge'
  language?: Language
  /** v1.5.3: klip önbellekten geldi (API kredisi harcanmadı) */
  cached?: boolean
  /** v1.5.3: süre olağan dışı kısa/uzun (uyarı rozeti) */
  durationWarning?: boolean
}

/**
 * v1.5.3 SES KİLİTİ — bir projenin TÜM klipleri (parçalar, CTA, köprü
 * konuşmaları dahil) aynı motor + model + ses + dille üretilir. İlk başarılı
 * klip kilidi kurar; ayarlar sonradan değişirse proje UYARIR ve kullanıcı
 * "tüm klipleri yeni sesle yeniden üret" diyene kadar kilit geçerli kalır.
 * localStorage'da şablon başına saklanır (uygulama yeniden açılınca korunur).
 */
export interface VoiceLock {
  engine: 'gemini' | 'edge'
  /** Gerçek TTS modeli (örn. gemini-3.8-flash-tts) — zincir DEĞİL, tek model */
  model: string
  voice: string
  language: Language
  lockedAt: number
}

/**
 * v1.0.5: Giriş kartı (Konu & Zorluk) meta verisi — 8 şablonun hepsinde
 * videonun başındaki ~2 sn'lik açılış ekranında gösterilir. Üretimde konu ve
 * zorluktan otomatik doldurulur; editörden değiştirilebilir.
 */
export interface IntroMeta {
  /** Giriş kartı konu satırı (boşsa başlığa düşer) */
  introTopic?: string
  /** Giriş kartı zorluk satırı (Kolay/Orta/Zor/Ultra Zor) */
  introDifficulty?: Difficulty
  /**
   * v1.0.6: Gemini'nin YAZIM DÜZELTMELİ temiz konu adı (örn.
   * "tukiye universite boylari" → "Türkiye Üniversite Kampüs Alanları").
   * normalizeContent bunu otomatik olarak introTopic'e taşır.
   */
  displayTopic?: string
  /** v1.0.6: Gemini'nin cilalanmış temiz başlığı */
  displayTitle?: string
  /**
   * v1.4.0: GENEL PARÇA META — bölünmüş çıktıda her parçanın kendi videosu
   * bu alanlardan beslenir (rozet, köprü kapanışı, CtaCard yalnız 1. parça).
   */
  partIndex?: number
  partCount?: number
  partLabel?: string
  partNext?: boolean
}

export interface QuizProjectContent extends QuizContent, IntroMeta {
  /** içerik üretiminde kullanılan kategori */
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface CrosswordProjectContent extends CrosswordContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface DuelProjectContent extends DuelContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface OrderProjectContent extends OrderContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface ShellProjectContent extends ShellContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface ClueProjectContent extends ClueContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface ArrowwordProjectContent extends ArrowwordContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface PassaparolaProjectContent extends PassaparolaContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
  /** v1.0.7: bölünmüş çıktıda açılış kartı rozeti (v1.4.0: genişletildi —
   *  "PART 1"/"PART 2" veya "BÖLÜM i/N"; IntroMeta üzerinden de taşınır) */
  partLabel?: string
}

/* v1.5.0: yeni şablonların proje içerikleri (giriş kartı + audio + parça meta) */
export interface ProverbProjectContent extends ProverbContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}
export interface MythProjectContent extends MythContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}
export interface OddProjectContent extends OddContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}
export interface MathProjectContent extends MathContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}
export interface AnagramProjectContent extends AnagramContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}
export interface MatchProjectContent extends MatchContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}
export interface FlagProjectContent extends FlagContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

/* -------- v1.6.0: altı yeni şablon -------- */

export interface SequenceProjectContent extends SequenceContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface RankProjectContent extends RankContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface WordleProjectContent extends WordleContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface SudokuProjectContent extends SudokuContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface MapProjectContent extends MapContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface FalseOneProjectContent extends FalseOneContent, IntroMeta {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export type AnyProjectContent =
  | QuizProjectContent
  | CrosswordProjectContent
  | DuelProjectContent
  | OrderProjectContent
  | ShellProjectContent
  | ClueProjectContent
  | ArrowwordProjectContent
  | PassaparolaProjectContent
  | ProverbProjectContent
  | MythProjectContent
  | OddProjectContent
  | MathProjectContent
  | AnagramProjectContent
  | MatchProjectContent
  | FlagProjectContent
  | SequenceProjectContent
  | RankProjectContent
  | WordleProjectContent
  | SudokuProjectContent
  | MapProjectContent
  | FalseOneProjectContent

/* ------------------------------------------------------------------ */
/* Değerlendirme (bulmaca doğrulama)                                   */
/* ------------------------------------------------------------------ */

export interface PlacedEntry {
  id: string
  direction: 'across' | 'down'
  number: number
  clue: string
  answer: string
  row: number
  col: number
  /** Kesişen harflerin çakışıp çakışmadığı kontrolü sonucu */
  valid: boolean
}

export interface CrosswordValidation {
  ok: boolean
  /** Şık yerleşim için kullanılacak satır/sütun boyutu */
  rows: number
  cols: number
  /** Izgaraya yerleşmiş kelimeler (ok ise dolu) */
  entries: PlacedEntry[]
  /** Yerleşemeyen ipuçları */
  unplaced: string[]
  /** Kesişim hatası olan ipuçları */
  conflicts: string[]
  /** Serbest kalan kare sayısı (görsel kalite göstergesi) */
  emptyCells: number
}

/* ------------------------------------------------------------------ */
/* Render işi                                                          */
/* ------------------------------------------------------------------ */

export type RenderPhase =
  | 'preparing'
  | 'audio'
  | 'bundling'
  | 'rendering'
  /** Kare dizisi → H.264 kodlama aşaması (dosya tabanlı, pipe yok) */
  | 'encoding'
  | 'muxing'
  | 'done'
  | 'error'

export interface RenderProgressEvent {
  phase: RenderPhase
  /** 0–100 */
  percent: number
  message: string
  /** Tamamlanınca dolu */
  outputPath?: string
  error?: string
}

/* ------------------------------------------------------------------ */
/* API'ler                                                             */
/* ------------------------------------------------------------------ */

export type Language = 'tr' | 'en'

export interface AppSettings {
  apiKey: string
  voice: VoiceSettings
  theme: ThemeSettings
  render: RenderSettings
  geminiModel: string
  lastExportDir?: string
  /** Video/içerik/seslendirme dili + kanal markası */
  language: Language
  channelTr: string
  channelEn: string
  /** v1.2.0: Groq API anahtarı (ücretsiz katman) */
  groqKey?: string
  /** v1.2.0: OpenRouter API anahtarı */
  openrouterKey?: string
  /** v1.2.0: Cloudflare Workers AI API token */
  cloudflareKey?: string
  /** v1.2.0: Cloudflare Account ID */
  cloudflareAccountId?: string
  /** v1.2.0: sağlayıcı başına model ezmesi (boş = varsayılan ücretsiz model) */
  providerModels?: Partial<Record<ProviderId, string>>
  /** v1.2.0: yönlendirme modu (varsayılan: yapılandırılmışsa 'random') */
  routing?: RoutingMode
  /** v1.1.0: şablon → öğe → özel konum kayması (Nesne Taşıma Modu) */
  layoutOffsets?: Record<string, ElementOffsets>
  /** v1.1.0: taşıma modunda ızgaraya yapışma (varsayılan: açık) */
  layoutSnap?: boolean
}

/** Kısmi ayar güncellemesi (iç içe alanlar da kısmi olabilir). */
export interface SettingsPatch {
  apiKey?: string
  geminiModel?: string
  /** v1.2.0 */
  groqKey?: string
  openrouterKey?: string
  cloudflareKey?: string
  cloudflareAccountId?: string
  providerModels?: Partial<Record<ProviderId, string>>
  routing?: RoutingMode
  lastExportDir?: string
  language?: Language
  channelTr?: string
  channelEn?: string
  theme?: Partial<ThemeSettings>
  voice?: Partial<VoiceSettings>
  render?: Partial<RenderSettings>
  layoutOffsets?: Record<string, ElementOffsets>
  layoutSnap?: boolean
}

export type Difficulty = 'easy' | 'medium' | 'hard' | 'ultra'

export interface GenerateContentRequest {
  template: TemplateId
  topic: string
  /** kaç soru / kaç kelime */
  count: number
  language: string
  /** Zorluk seviyesi (prompt'u şekillendirir) */
  difficulty?: Difficulty
  /** Her üretimde farklı içerik için nonce */
  nonce?: number
  /** v1.2.0: kaçınılacak öğe anahtarları (kullanılmış + pinli + listelenmiş) */
  avoid?: string[]
  /** v1.2.0: oturumda son üretilen metinler (yuvarlanan anti-tekrar listesi) */
  recent?: string[]
}

export interface GenerateContentResult {
  ok: boolean
  content?: AnyProjectContent
  error?: string
  raw?: string
}

export interface VoiceRequest {
  engine: 'gemini' | 'edge'
  voice: string
  rate: number
  volume: number
  /** Sesin okunacağı metin */
  text: string
  /** Kaydedilecek dosya adı (public/audio/ altına) */
  fileName: string
  /** Seslendirme dili (TR/EN) — Edge yedeğinde doğru locale seçimi için */
  language?: Language
  apiKey?: string
  model?: string
  /**
   * v1.5.3 SES KİLİTİ: true → model zinciri ÇALIŞMAZ; yalnızca `model`
   * denenir (429/503'te aynı model artan beklemeyle tekrar denenir, başka
   * modele/sese/motora SESSİZCE GEÇİLMEZ).
   */
  modelLock?: boolean
}

export interface GeneratedAudio {
  ok: boolean
  file?: string
  durationSeconds?: number
  error?: string
  engine?: 'gemini' | 'edge' | 'sapi'
  voice?: string
  /** İstenen motor başarısız olup yedek motor kullanıldı mı? */
  fallbackUsed?: boolean
  /**
   * v1.0.4 — GERÇEK hata görünürlüğü: Google API'nin döndürdüğü HTTP kodu,
   * model adı, anahtar numarası ve kısa neden. Örnek:
   * `Anahtar #1 · gemini-3.8-flash-tts → HTTP 429 (Kota/RPM limiti)`
   */
  errorDetail?: string
  httpStatus?: number
  model?: string
  keyIndex?: number
  reason?: GeminiErrorReason
  /** Denenen tüm anahtar/model kombinasyonlarının tek satırlık özetleri */
  attempts?: string[]
  /** Başarılı üretimde kullanılan anahtar numarası / model / havuz büyüklüğü */
  keyCount?: number
}

/** "Tüm Anahtarları Test Et" sonucu (anahtar başına bir kayıt). */
export interface KeyTestResult {
  index: number
  /** Maskelenmiş anahtar (gerçek değer renderer'a gitmez) */
  masked: string
  ok: boolean
  httpStatus: number
  model: string
  reason: GeminiErrorReason
  /** Arayüzde gösterilen hazır etiket: `✓ Aktif` / `⚠ 429 Kota/RPM limiti` / `✕ HTTP 403 …` */
  label: string
  message: string
}

export interface SynthPackFile {
  key: string
  /** Başarısız kliplerde boş dize — ASLA sessizce yutulmaz, `missing`'e düşer */
  file: string
  durationSeconds: number
  kind: VoiceClipKind
  engine?: string
  /**
   * v1.0.3: klip başına durum (arayüzdeki ✓ Hazır / ⚠ Üretilemedi rozeti).
   * v1.5.3: 'pending' → kota bittiğinde ÜRETİM DURDURULDU, bu klip hiç
   * denenmedi ("Kaldığı yerden devam et" yalnız bunları + failed'ları üretir).
   */
  status: 'ok' | 'failed' | 'pending'
  /** v1.5.3: klip kalıcı önbellekten geldi (0 API isteği) */
  cached?: boolean
  /** v1.5.3: süre olağan dışı kısa/uzun — kontrol uyarısı */
  durationWarning?: boolean
  /** v1.5.3: üretimde kullanılan ses/motor/dil (ses kilidi kaydı) */
  voice?: string
  language?: 'tr' | 'en'
  /** Başarısızsa kullanıcıya gösterilecek kısa neden */
  error?: string
  /**
   * v1.0.4: başarısız klibin GERÇEK nedeni —
   * `Anahtar #2 · gemini-3.8-flash-tts → HTTP 429 (Kota/RPM limiti)`
   */
  errorDetail?: string
  httpStatus?: number
  model?: string
  keyIndex?: number
  reason?: GeminiErrorReason
  /** Başarılı klipte kullanılan anahtar numarası (özet için) */
  usedKeyIndex?: number
}

export interface SynthPack {
  ok: boolean
  /** Kullanıcıya gösterilecek temiz özet (ham hata yığını değil) */
  summary?: string
  /** v1.0.7: kullanıcı üretimi DURDURDU — files kısmi başarılı klipleri içerir */
  cancelled?: boolean
  files: SynthPackFile[]
  warnings: string[]
  /** v1.0.3: üretilemeyen klip anahtarları ("Eksikleri Tamamla" bunları kullanır) */
  missing: string[]
  /** v1.0.4: üretimde kullanılan FARKLI anahtar sayısı ("2 anahtar kullanıldı") */
  usedKeys?: number
  /** v1.0.4: ses üreten modeller */
  usedModels?: string[]
  /** v1.0.4: başarısız denemelerin gerçek HTTP kodu/model/anahtar özetleri */
  details?: string[]
  /**
   * v1.5.3 SES KİLİTİ: üretimde fiilen kullanılan motor+model+ses+dil.
   * Renderer bunu şablon başına kalıcılaştırır; sonraki tüm üretimler
   * (eksik tamamlama, klip yenileme, parça dışa aktarma) aynı kilidi kullanır.
   */
  lock?: { engine: 'gemini' | 'edge'; model: string; voice: string; language: 'tr' | 'en' } | null
  /**
   * v1.5.3: kota/kredi bitti → üretim DURDURULDU (kalan klipler 'pending').
   * Üretilen klipler saklanır; eksikler listelenir; başka sesle doldurma YOK.
   */
  quotaStopped?: { reason: string; message: string } | null
}
