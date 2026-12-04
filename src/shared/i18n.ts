/**
 * Çift dil (TR/EN) + kanal markası.
 * Videolarda "Paper Reel Studio" yazmaz; kanal adı dil moduna göre
 * CluePaperTR / CluePaper'dır (Ayarlar'dan düzenlenebilir).
 */

export type Language = 'tr' | 'en'

export const CHANNEL_DEFAULTS: Record<Language, string> = {
  tr: 'CluePaperTR',
  en: 'CluePaper'
}

export function channelFor(lang: Language, channelTr?: string, channelEn?: string): string {
  const custom = lang === 'tr' ? channelTr : channelEn
  return (custom ?? '').trim() || CHANNEL_DEFAULTS[lang]
}

const TR = {
  badgeTime: 'SÜRE',
  badgeDone: 'TAMAM',
  questionNo: 'SORU',
  quizChip: 'OKU & DÜŞÜN',
  countdown: 'GERİ SAYIM',
  correctAnswer: 'DOĞRU CEVAP',
  questionsDone: 'SORU TAMAMLANDI',
  crossFormat: 'KARE BULMACA',
  across: 'YATAY',
  down: 'DİKEY',
  think: 'DÜŞÜN',
  timeRunning: 'SÜRE İŞLİYOR',
  solved: 'ÇÖZÜLDÜ',
  answer: 'CEVAP',
  answerHidden: 'CEVAP GİZLİ',
  wordsSolved: 'KELİME ÇÖZÜLDÜ',
  ready: 'HAZIR MISIN?',
  duelFormat: 'İKİLİ DÜELLO',
  duelsDone: 'DÜELLO BİTTİ',
  decide: 'KARAR VER',
  result: 'SONUÇ',
  biggerWins: 'BÜYÜK OLAN KAZANIR',
  duelWinner: 'KAZANAN',
  smallerWins: 'KÜÇÜK OLAN KAZANIR',
  orderFormat: 'KRONOLOJİK SIRALA',
  mixedOrder: 'KARIŞIK SIRA',
  correctOrder: 'DOĞRU SIRALAMA',
  shellFormat: 'BARDAKTA TOP',
  shellTitle: 'TOP HANGİ BARDAKTA?',
  followBall: 'Topu takip et, bardakları karıştırıyorum…',
  ballWas: 'Top işte buradaydı!',
  pickGuess: 'TAHMİNİNİ SEÇ',
  correctCup: 'DOĞRU BARDAK',
  shellPosLeft: 'SOL',
  shellPosMiddle: 'ORTA',
  shellPosRight: 'SAĞ',
  watch: 'İZLE…',
  roundsDone: 'TUR BİTTİ',
  round: 'TUR',
  speedSlow: 'YAVAŞ',
  speedMedium: 'ORTA',
  speedFast: 'ÇOK HIZLI',
  clueFormat: 'ÜNLÜYÜ TANI',
  clipping: 'GAZETE KUPÜRÜ',
  arrowFormat: 'ÇENGEL BULMACA',
  arrowPage: 'BULMACA SAYFASI',
  arrowClue: 'İPUCU',
  arrowPhoto: 'FOTOĞRAF',
  arrowSolved: 'KELİME ÇÖZÜLDÜ',
  arrowEmpty: 'Bu projede henüz çengel bulmaca kelimesi yok. Sağdaki editörden kelime ekleyin.',
  passFormat: 'BİLGİ ÇARKI',
  passWheel: 'HARF ÇARKI',
  passStarts: 'harfiyle başlar',
  passStartsEn: 'Starts with',
  passAnswer: 'CEVAP',
  passRound: 'TUR',
  passDone: 'HARF BİTTİ',
  passEmpty: 'Bu projede henüz Bilgi Çarkı turu yok. Sağdaki editörden tur ekleyin.',
  celebFormat: 'ÜNLÜYÜ TANI',
  outroBadgeTop: 'NE KADAR',
  outroBadgeBottom: 'BİLDİN?',
  partContinueTop: 'DEVAMI',
  partContinueBottom: 'PART 2\u2019DE',
  /** v1.4.0: genel köprü kapanışı üst etiketi (alt etiket: partBridgeText) */
  partBridgeTop: 'DEVAMI',
  ctaChip: 'BEĞEN & TAKİP ET',
  ctaBadge: '♥',
  starting: 'BAŞLIYOR',
  correct: 'DOĞRU',
  uploadPhoto: 'FOTOĞRAF YÜKLE',
  waitingContent: 'İÇERİK BEKLENİYOR',
  demoWord: 'KAHVE',
  quizFallbackTitle: 'YARIŞMA',
  emptyQuiz: 'Bu projede henüz soru yok. Sağdaki editörden soru ekleyin veya Gemini ile üretin.',
  emptyCross: 'Bu projede henüz kelime yok. Sağdaki editörden kelime ekleyin.',
  emptyDuel: 'Bu projede henüz düello yok. Sağdaki editörden öğe ekleyin.',
  emptyOrder: 'Bu projede henüz sıralama turu yok. Sağdaki editörden tur ekleyin.',
  emptyShell: 'Bu projede henüz tur yok. Sağdaki panelden yerel koreografi üretin.',
  emptyClue: 'Bu projede henüz kupür yok. Sağdaki editörden kupür ekleyin.',
  halftone: 'NOKTA BASKI',
  pixel: 'PİKSEL BASKI',
  zoom: 'YAKIN KESİT',
  introTopic: 'Konu',
  introDifficulty: 'Zorluk',
  diffEasy: 'Kolay',
  diffMedium: 'Orta',
  diffHard: 'Zor',
  diffUltra: 'Ultra Zor'
} as const

export type LabelKey = keyof typeof TR

const EN: Record<LabelKey, string> = {
  badgeTime: 'TIME',
  badgeDone: 'DONE',
  questionNo: 'QUESTION',
  quizChip: 'READ & THINK',
  countdown: 'COUNTDOWN',
  correctAnswer: 'CORRECT ANSWER',
  questionsDone: 'QUESTIONS COMPLETE',
  crossFormat: 'CROSSWORD',
  across: 'ACROSS',
  down: 'DOWN',
  think: 'THINK',
  timeRunning: 'TIME RUNNING',
  solved: 'SOLVED',
  answer: 'ANSWER',
  answerHidden: 'ANSWER HIDDEN',
  wordsSolved: 'WORDS SOLVED',
  ready: 'ARE YOU READY?',
  duelFormat: 'HEAD-TO-HEAD',
  duelsDone: 'DUELS DONE',
  decide: 'MAKE YOUR CALL',
  result: 'RESULT',
  biggerWins: 'HIGHER WINS',
  duelWinner: 'WINNER',
  smallerWins: 'LOWER WINS',
  orderFormat: 'CHRONOLOGICAL ORDER',
  mixedOrder: 'MIXED ORDER',
  correctOrder: 'CORRECT ORDER',
  shellFormat: 'CUP BALL',
  shellTitle: 'WHICH CUP HAS THE BALL?',
  followBall: 'Keep your eyes on the ball, I’m shuffling the cups…',
  ballWas: 'The ball was right here!',
  pickGuess: 'PICK YOUR GUESS',
  correctCup: 'CORRECT CUP',
  shellPosLeft: 'LEFT',
  shellPosMiddle: 'MIDDLE',
  shellPosRight: 'RIGHT',
  watch: 'WATCH…',
  roundsDone: 'ROUNDS DONE',
  round: 'ROUND',
  speedSlow: 'SLOW',
  speedMedium: 'MEDIUM',
  speedFast: 'ULTRA FAST',
  clueFormat: 'GUESS THE CELEBRITY',
  clipping: 'NEWS CLIPPING',
  arrowFormat: 'ARROWWORD',
  arrowPage: 'PUZZLE PAGE',
  arrowClue: 'CLUE',
  arrowPhoto: 'PHOTO',
  arrowSolved: 'WORDS SOLVED',
  arrowEmpty: 'No arrowword entries yet. Add words in the editor on the right.',
  passFormat: 'QUIZ WHEEL',
  passWheel: 'LETTER WHEEL',
  passStarts: 'Starts with',
  passStartsEn: 'Starts with',
  passAnswer: 'ANSWER',
  passRound: 'ROUND',
  passDone: 'LETTERS DONE',
  passEmpty: 'No Quiz Wheel rounds yet. Add rounds in the editor on the right.',
  celebFormat: 'WHO IS THIS?',
  outroBadgeTop: 'HOW WELL',
  outroBadgeBottom: 'DID YOU DO?',
  partContinueTop: 'CONTINUES',
  partContinueBottom: 'IN PART 2',
  /** v1.4.0: genel köprü kapanışı üst etiketi (alt etiket: partBridgeText) */
  partBridgeTop: 'CONTINUES',
  ctaChip: 'LIKE & FOLLOW',
  ctaBadge: '♥',
  starting: 'STARTING',
  correct: 'CORRECT',
  uploadPhoto: 'UPLOAD PHOTO',
  waitingContent: 'WAITING FOR CONTENT',
  demoWord: 'COFFEE',
  quizFallbackTitle: 'QUIZ',
  emptyQuiz: 'No questions yet. Add one in the editor on the right or generate with Gemini.',
  emptyCross: 'No words yet. Add entries in the editor on the right.',
  emptyDuel: 'No duels yet. Add items in the editor on the right.',
  emptyOrder: 'No ordering rounds yet. Add rounds in the editor on the right.',
  emptyShell: 'No rounds yet. Generate a local choreography from the panel on the right.',
  emptyClue: 'No clippings yet. Add one in the editor on the right.',
  halftone: 'HALFTONE',
  pixel: 'PIXEL PRINT',
  zoom: 'CLOSE CROP',
  introTopic: 'Topic',
  introDifficulty: 'Difficulty',
  diffEasy: 'Easy',
  diffMedium: 'Medium',
  diffHard: 'Hard',
  diffUltra: 'Ultra Hard'
}

export function labels(lang?: string): Record<LabelKey, string> {
  return lang === 'en' ? EN : TR
}

/**
 * v1.0.5: Giriş kartı zorluk etiketi (Konu & Zorluk ekranı + editörler).
 * TR: Kolay/Orta/Zor/Ultra Zor · EN: Easy/Medium/Hard/Ultra Hard.
 */
export function difficultyLabel(lang: string | undefined, difficulty: string | undefined): string {
  const T = labels(lang)
  switch (difficulty) {
    case 'easy':
      return T.diffEasy
    case 'hard':
      return T.diffHard
    case 'ultra':
      return T.diffUltra
    case 'medium':
      return T.diffMedium
    default:
      return T.diffMedium
  }
}

/** Sunucu kalıpları (seslendirme metinleri, altyazı DEĞİL). */
/**
 * Türkçe soru eki (mı/mi/mu/mü) — son ünlüye göre ünlü uyumu.
 * Sunucu seçenekleri doğal okusun diye: "Ahmet mi, yoksa Gündüz mü?"
 */
function trQuestion(word: string): string {
  const w = (word ?? '').toString().trim().toLocaleLowerCase('tr-TR')
  const vowels = Array.from(w).filter((c) => 'aeıioöuüâîû'.includes(c))
  const last = vowels.length ? vowels[vowels.length - 1] : 'e'
  if ('aıâ'.includes(last)) return 'mı'
  if ('eiî'.includes(last)) return 'mi'
  if ('ouû'.includes(last)) return 'mu'
  return 'mü'
}

/**
 * Sunucu kalıpları. `channel` verilmezse dilin varsayılan kanal adı kullanılır
 * (CluePaperTR / CluePaper) — böylece CTA cümlesi her zaman akıcı ve
 * seslendirilebilir kalır (v1.0.3: "takip" kelimesi bozuk okunmasın diye
 * kısa, noktalı, doğal cümle).
 */
/**
 * v1.4.0: köprü kapanışı ALT etiketi — "BÖLÜM 3/4'TE" / "IN PART 3/4".
 * Sonraki parça numarası next = i+1 (gösterim "devamı X. bölümde").
 */
export function partBridgeText(i: number, n: number, lang?: string): string {
  const next = Math.min(n, i + 1)
  return lang === 'en' ? `IN PART ${next}/${n}` : `BÖLÜM ${next}/${n}\u2019DE`
}

export function hostLines(lang?: string, channel?: string) {
  const en = lang === 'en'
  const brand = (channel ?? '').trim() || CHANNEL_DEFAULTS[en ? 'en' : 'tr']
  return {
    /**
     * 1. soruda, cevap açıklanmadan hemen önce — yalnızca BİR kez.
     * Kanal adı cümlenin içine doğal biçimde gömülür (@ işareti OKUNMAZ).
     */
    cta: en
      ? `Before we reveal the answer, don't forget to like this video and follow ${brand}!`
      : `Cevabı görmeden önce, videoyu beğenmeyi ve ${brand} hesabını takip etmeyi unutma!`,
    /**
     * v1.4.0 Ünlü Tanı: video başında YALNIZCA kısa çağrı — ipucu okunmaz.
     * Kısa, doğal, kanal adıyla: "Sayfayı takip et ve videoyu beğen."
     */
    clueCta: en
      ? `Follow ${brand} and like this video!`
      : `${brand} sayfasını takip et ve videoyu beğen!`,
    /** v1.4.0 Ünlü Tanı kapanışı: "Sen kaç tanesini bildin?" + yorumlara yönlendirme */
    clueOutro: en
      ? 'So, how many of them did you guess? Tell us in the comments!'
      : 'Sen kaç tanesini bildin? Yorumlarda bize yaz!',
    /** Bilgi Çarkı: ilk kelime açılmadan önce (yine tek sefer) */
    passCta: en
      ? `Before we reveal the first word, don't forget to like this video and follow ${brand}!`
      : `İlk kelimeyi görmeden önce, videoyu beğenmeyi ve ${brand} hesabını takip etmeyi unutma!`,
    /**
     * Kapanış (Outro) sunucu anonsu — v1.0.3: her şablonda kapanış ekranı
     * artık SESLENDİRİLİYOR ("NE KADAR BİLDİN?" ekranı sessiz değil).
     */
    outro: en
      ? 'How many did you get right? Drop your score in the comments!'
      : 'Sen kaçta kaç bildin? Skorunu yorumlara yaz!',
    /** 1. soru cevabı girişi */
    answerFirst: en ? 'And the correct answer is' : 'İşte doğru cevap',
    /** diğer soruların cevap girişi */
    answerNext: en ? 'The correct answer is' : 'Doğru cevap',
    duelAnswer: en ? 'The answer is' : 'Doğru cevap',
    /**
     * Düello: sorudan hemen sonra iki seçenek doğal düello kalıbıyla okunur.
     * TR: "Ahmet mi, yoksa Gündüz mü?"  EN: "Is it Ahmet, or Gündüz?"
     */
    duelChoices: (a: string, b: string) =>
      en ? `Is it ${a}, or ${b}?` : `${a} ${trQuestion(a)}, yoksa ${b} ${trQuestion(b)}?`,
    arrowAnswer: en ? 'The answer is' : 'Doğru cevap',
    /** Bilgi Çarkı: "B harfiyle başlar: ..." / "Starts with B: ..." */
    passStartsWith: (letter: string) => (en ? `Starts with ${letter}` : `${letter} harfiyle başlar`),
    passHasLetter: (letter: string) => (en ? `Contains the letter ${letter}` : `İçinde ${letter} harfi geçer`),
    passAnswer: en ? 'The answer is' : 'Doğru cevap',
    orderAnswer: en ? 'The correct order is' : 'Doğru sıra',
    crossAnswer: en ? 'The answer is' : 'Doğru cevap',
    clueAnswer: en ? 'The answer is' : 'Doğru cevap',
    /**
     * Bardakta Top: numara YOK, konum adları kullanılır.
     * Soru: "Top hangi bardakta? Sol mu, orta mı, sağ mı?"
     */
    shellAsk: en
      ? 'Which cup hides the ball? Left, middle, or right?'
      : 'Top hangi bardakta? Sol mu, orta mı, sağ mı?',
    /** Cevap: "Doğru cevap: Orta bardak!" / "The ball is under the middle cup!" */
    shellAnswerAt: (slot: number) => {
      const sideTr = ['Sol', 'Orta', 'Sağ'][slot] ?? 'Orta'
      const sideEn = ['left', 'middle', 'right'][slot] ?? 'middle'
      return en ? `The ball is under the ${sideEn} cup!` : `Doğru cevap: ${sideTr} bardak!`
    },
    /**
     * CTA ara ekranı kart metni (görsel; kanal adı @ ile).
     * Konuşulan CTA cümlesiyle birebir aynı anlam — ekranda @ görünür,
     * seslendirmede @ okunmaz.
     */
    ctaCardText: (cardChannel?: string) => {
      const handle = (cardChannel ?? '').trim() || brand
      return en
        ? `Before we reveal the answer, don't forget to like this video and follow @${handle}!`
        : `Cevabı görmeden önce, videoyu beğenmeyi ve @${handle} hesabını takip etmeyi unutma!`
    }
  }
}
