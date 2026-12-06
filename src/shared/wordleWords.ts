/**
 * v1.6.0 — KELİME TAHMİNİ: çevrimdışı 5 harfli Türkçe kelime haznesi.
 *
 * NEDEN GÖMÜLÜ? Şablon tamamen yereldir (₺0): kelime listesi ne internetten
 * ne yapay zekâdan gelir. Liste elle derlenmiştir; tek tek kelimeler telif
 * konusu değildir (kamu malı sözcükler), liste üzerinde üçüncü taraf hakkı YOKTUR.
 *
 * KURALLAR (kapı testi `v126` bunları doğrular):
 *   • her girdi TAM 5 harftir,
 *   • harfler TÜRKÇE büyük harf biçimindedir (İ ve I AYRI harftir),
 *   • kelimeler tekrar etmez,
 *   • özel ad, argo ve tartışmalı içerik YOKTUR.
 *
 * Biçim: [KELİME, KATEGORİ]. Kategori editörde görünür, VİDEODA GÖSTERİLMEZ
 * ve SESLENDİRİLMEZ.
 */
export type WordleEntry = readonly [string, string]

export const WORDLE_ALPHABET = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'

/** Karo harfleri için izin verilen küme. */
export const WORDLE_LETTERS: readonly string[] = WORDLE_ALPHABET.split('')

export const WORDLE_CATEGORIES: readonly string[] = [
  'MEYVE',
  'SEBZE',
  'YİYECEK',
  'İÇECEK',
  'HAYVAN',
  'BİTKİ',
  'BEDEN',
  'EŞYA',
  'TAŞIT',
  'YER',
  'DOĞA',
  'RENK',
  'MALZEME',
  'ZAMAN',
  'MESLEK',
  'KAVRAM',
  'İNSAN',
  'SAYI-BİÇİM',
  'OKUL',
  'EV',
  'YAPI',
  'SANAT',
  'SÖZ'
]

export const WORDLE_LEXICON: ReadonlyArray<WordleEntry> = [
  // MEYVE
  ['ARMUT', 'MEYVE'],
  ['KAVUN', 'MEYVE'],
  ['LİMON', 'MEYVE'],
  ['KİRAZ', 'MEYVE'],
  ['ÇİLEK', 'MEYVE'],
  ['VİŞNE', 'MEYVE'],
  ['İNCİR', 'MEYVE'],
  // SEBZE
  ['BİBER', 'SEBZE'],
  ['SOĞAN', 'SEBZE'],
  ['HAVUÇ', 'SEBZE'],
  ['MARUL', 'SEBZE'],
  ['KABAK', 'SEBZE'],
  ['NOHUT', 'SEBZE'],
  ['MISIR', 'SEBZE'],
  // YİYECEK
  ['EKMEK', 'YİYECEK'],
  ['ÇORBA', 'YİYECEK'],
  ['PİLAV', 'YİYECEK'],
  ['KEBAP', 'YİYECEK'],
  ['TATLI', 'YİYECEK'],
  ['BALIK', 'YİYECEK'],
  ['BÖREK', 'YİYECEK'],
  ['SİMİT', 'YİYECEK'],
  ['OMLET', 'YİYECEK'],
  ['SALÇA', 'YİYECEK'],
  ['REÇEL', 'YİYECEK'],
  ['CEVİZ', 'YİYECEK'],
  ['BADEM', 'YİYECEK'],
  ['KEKİK', 'YİYECEK'],
  ['TAVUK', 'YİYECEK'],
  // İÇECEK
  ['KAHVE', 'İÇECEK'],
  ['AYRAN', 'İÇECEK'],
  ['ŞURUP', 'İÇECEK'],
  // HAYVAN
  ['ASLAN', 'HAYVAN'],
  ['ZEBRA', 'HAYVAN'],
  ['KÖPEK', 'HAYVAN'],
  ['SERÇE', 'HAYVAN'],
  ['YUNUS', 'HAYVAN'],
  ['YILAN', 'HAYVAN'],
  ['ÖRDEK', 'HAYVAN'],
  ['HOROZ', 'HAYVAN'],
  ['KİRPİ', 'HAYVAN'],
  ['GEYİK', 'HAYVAN'],
  ['TİLKİ', 'HAYVAN'],
  ['ÇAKAL', 'HAYVAN'],
  ['VAŞAK', 'HAYVAN'],
  ['MANDA', 'HAYVAN'],
  ['AKREP', 'HAYVAN'],
  ['BÖCEK', 'HAYVAN'],
  ['SİNEK', 'HAYVAN'],
  ['KUMRU', 'HAYVAN'],
  ['MARTI', 'HAYVAN'],
  ['ŞAHİN', 'HAYVAN'],
  ['DOĞAN', 'HAYVAN'],
  ['KOYUN', 'HAYVAN'],
  ['KARGA', 'HAYVAN'],
  // BİTKİ
  ['ÇİÇEK', 'BİTKİ'],
  ['TOHUM', 'BİTKİ'],
  ['FİDAN', 'BİTKİ'],
  ['GÖVDE', 'BİTKİ'],
  ['BUDAK', 'BİTKİ'],
  ['SAMAN', 'BİTKİ'],
  // BEDEN
  ['BEDEN', 'BEDEN'],
  ['BEYİN', 'BEDEN'],
  ['KULAK', 'BEDEN'],
  ['BURUN', 'BEDEN'],
  ['BOYUN', 'BEDEN'],
  ['BACAK', 'BEDEN'],
  ['TOPUK', 'BEDEN'],
  ['YANAK', 'BEDEN'],
  ['NEFES', 'BEDEN'],
  ['KEMİK', 'BEDEN'],
  ['HÜCRE', 'BEDEN'],
  ['ORGAN', 'BEDEN'],
  ['GÖĞÜS', 'BEDEN'],
  ['DAMAR', 'BEDEN'],
  ['SİNİR', 'BEDEN'],
  // EŞYA
  ['KALEM', 'EŞYA'],
  ['KİTAP', 'EŞYA'],
  ['DUVAR', 'YAPI'],
  ['TABAK', 'EŞYA'],
  ['ÇATAL', 'EŞYA'],
  ['KAŞIK', 'EŞYA'],
  ['BIÇAK', 'EŞYA'],
  ['SEPET', 'EŞYA'],
  ['VALİZ', 'EŞYA'],
  ['ŞAPKA', 'EŞYA'],
  ['ÇORAP', 'EŞYA'],
  ['CEKET', 'EŞYA'],
  ['KAZAK', 'EŞYA'],
  ['ÇANTA', 'EŞYA'],
  ['KEMER', 'EŞYA'],
  ['YÜZÜK', 'EŞYA'],
  ['KOLYE', 'EŞYA'],
  ['EKRAN', 'EŞYA'],
  ['RADYO', 'EŞYA'],
  ['KEMAN', 'SANAT'],
  ['GİTAR', 'SANAT'],
  ['DAVUL', 'SANAT'],
  ['ZURNA', 'SANAT'],
  ['KUKLA', 'SANAT'],
  ['MASAL', 'SANAT'],
  ['ROMAN', 'SANAT'],
  ['DERGİ', 'SANAT'],
  ['RESİM', 'SANAT'],
  ['TABLO', 'SANAT'],
  ['MÜZİK', 'SANAT'],
  ['ŞARKI', 'SANAT'],
  ['TÜRKÜ', 'SANAT'],
  ['BİLET', 'SÖZ'],
  ['ADRES', 'SÖZ'],
  ['KROKİ', 'SÖZ'],
  ['MÜHÜR', 'SÖZ'],
  ['HİSAR', 'YAPI'],
  ['SARAY', 'YAPI'],
  ['HAMAM', 'YAPI'],
  ['ÇEŞME', 'YAPI'],
  // TAŞIT
  ['ARABA', 'TAŞIT'],
  ['ROKET', 'TAŞIT'],
  ['VAPUR', 'TAŞIT'],
  // YER
  ['SOKAK', 'YER'],
  ['CADDE', 'YER'],
  ['ŞEHİR', 'YER'],
  ['TARLA', 'YER'],
  ['KÖPRÜ', 'YER'],
  ['TÜNEL', 'YER'],
  ['PAZAR', 'YER'],
  ['BANKA', 'YER'],
  // DOĞA
  ['DENİZ', 'DOĞA'],
  ['ORMAN', 'DOĞA'],
  ['BULUT', 'DOĞA'],
  ['GÜNEŞ', 'DOĞA'],
  ['DÜNYA', 'DOĞA'],
  ['DALGA', 'DOĞA'],
  ['SAHİL', 'DOĞA'],
  ['LİMAN', 'DOĞA'],
  ['ZİRVE', 'DOĞA'],
  ['YAYLA', 'DOĞA'],
  ['PLATO', 'DOĞA'],
  ['YAMAÇ', 'DOĞA'],
  ['ÇAKIL', 'DOĞA'],
  ['BOĞAZ', 'DOĞA'],
  ['KANAL', 'DOĞA'],
  ['BARAJ', 'DOĞA'],
  ['IRMAK', 'DOĞA'],
  ['BUHAR', 'DOĞA'],
  // RENK
  ['BEYAZ', 'RENK'],
  ['SİYAH', 'RENK'],
  ['YEŞİL', 'RENK'],
  ['PEMBE', 'RENK'],
  // MALZEME
  ['ALTIN', 'MALZEME'],
  ['GÜMÜŞ', 'MALZEME'],
  ['BAKIR', 'MALZEME'],
  ['DEMİR', 'MALZEME'],
  ['ÇELİK', 'MALZEME'],
  // ZAMAN
  ['SABAH', 'ZAMAN'],
  ['AKŞAM', 'ZAMAN'],
  ['HAFTA', 'ZAMAN'],
  ['ZAMAN', 'ZAMAN'],
  ['BAHAR', 'ZAMAN'],
  ['TATİL', 'ZAMAN'],
  ['MESAİ', 'ZAMAN'],
  // MESLEK
  ['KASAP', 'MESLEK'],
  ['TERZİ', 'MESLEK'],
  ['ŞOFÖR', 'MESLEK'],
  ['PİLOT', 'MESLEK'],
  ['ASKER', 'MESLEK'],
  ['POLİS', 'MESLEK'],
  ['HAKİM', 'MESLEK'],
  ['SAVCI', 'MESLEK'],
  ['YAZAR', 'MESLEK'],
  ['MÜDÜR', 'MESLEK'],
  ['MEMUR', 'MESLEK'],
  ['HAKEM', 'MESLEK'],
  // KAVRAM
  ['KORKU', 'KAVRAM'],
  ['SEVGİ', 'KAVRAM'],
  ['SAYGI', 'KAVRAM'],
  ['BARIŞ', 'KAVRAM'],
  ['SAVAŞ', 'KAVRAM'],
  ['ZAFER', 'KAVRAM'],
  ['HAYAL', 'KAVRAM'],
  ['DİLEK', 'KAVRAM'],
  ['FİKİR', 'KAVRAM'],
  ['HEDEF', 'KAVRAM'],
  ['PROJE', 'KAVRAM'],
  // İNSAN
  ['ÇOCUK', 'İNSAN'],
  ['ERKEK', 'İNSAN'],
  ['KADIN', 'İNSAN'],
  ['İNSAN', 'İNSAN'],
  ['TEYZE', 'İNSAN'],
  ['TORUN', 'İNSAN'],
  ['KOMŞU', 'İNSAN'],
  ['BEBEK', 'İNSAN'],
  ['PRENS', 'İNSAN'],
  ['VEZİR', 'İNSAN'],
  // SAYI-BİÇİM
  ['RAKAM', 'SAYI-BİÇİM'],
  ['KESİR', 'SAYI-BİÇİM'],
  ['BÖLÜM', 'SAYI-BİÇİM'],
  ['YÜZDE', 'SAYI-BİÇİM'],
  ['HACİM', 'SAYI-BİÇİM'],
  ['KENAR', 'SAYI-BİÇİM'],
  ['DAİRE', 'SAYI-BİÇİM'],
  ['ÜÇGEN', 'SAYI-BİÇİM'],
  ['ÇİZGİ', 'SAYI-BİÇİM'],
  ['NOKTA', 'SAYI-BİÇİM'],
  ['DOĞRU', 'SAYI-BİÇİM'],
  ['YATAY', 'SAYI-BİÇİM'],
  ['DİKEY', 'SAYI-BİÇİM'],
  ['CEVAP', 'SÖZ'],
  ['CÜMLE', 'SÖZ'],
  ['METİN', 'SÖZ'],
  ['DEYİM', 'SÖZ'],
  // OKUL
  ['SINIF', 'OKUL'],
  ['TAHTA', 'OKUL'],
  ['SİLGİ', 'OKUL'],
  // EV
  ['SALON', 'EV'],
  ['BANYO', 'EV'],
  ['TAVAN', 'EV'],
  ['TABAN', 'EV'],
  ['GARAJ', 'EV'],
  ['PERDE', 'EV'],
  ['KİLİM', 'EV'],
  ['KİLİT', 'EV'],
  ['LAMBA', 'EV']
]

/** Yalnızca kelimeler (hazır tahmin havuzu olarak da kullanılır). */
export const WORDLE_WORDS: readonly string[] = WORDLE_LEXICON.map(([w]) => w)

/** Kelime → kategori. */
export const WORDLE_CATEGORY_BY_WORD: Readonly<Record<string, string>> = WORDLE_LEXICON.reduce(
  (acc, [word, category]) => {
    acc[word] = category
    return acc
  },
  {} as Record<string, string>
)

/** Kategori → kelimeler (üretimde çeşitlilik için). */
export const WORDLE_BY_CATEGORY: Readonly<Record<string, readonly string[]>> = WORDLE_LEXICON.reduce(
  (acc, [word, category]) => {
    const list = acc[category] ?? []
    acc[category] = [...list, word]
    return acc
  },
  {} as Record<string, readonly string[]>
)
