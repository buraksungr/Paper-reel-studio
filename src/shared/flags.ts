/**
 * Bayrak Tanı (flag) — ÇEVRIMDIŞI ülke kataloğu + yerel üretim.
 *
 * BAYRAK GÖRSELLERİ PAKETE GÖMÜLÜDÜR: `assets/flags/<kod>.png` dosyaları
 * build sırasında MIT lisanslı `flag-icons` kütüphanesinin SVG'lerinden
 * YÜKSEK ÇÖZÜNÜRLÜKTE (1200×900) rasterleştirilerek üretilir ve kurulum
 * paketine kopyalanır. Lisans metni `assets/flags/LICENSE.flag-icons`
 * dosyasında paketle birlikte dağıtılır. Çalışma zamanında İNTERNET YOKTUR,
 * ücretli API çağrısı YOKTUR (₺0).
 *
 * Yalnızca RESMİ ÜLKE bayrakları kullanılır: hiçbir logo, marka, amblem,
 * takım/arması veya telifli çizim içermez. Alt-ülke (eyalet/bölge) bayrakları
 * ve tartışmalı bölgeler katalogda yer almaz.
 */
import type { ClueEffect, Difficulty, FlagItem } from './types'

export const FLAG_TEMPLATE = 'flag' as const

/** Katalog kaydı: kod, Türkçe ad, İngilizce ad, bilinirlik kademesi, benzer bayraklar */
export interface CountryEntry {
  /** ISO 3166-1 alpha-2 (küçük harf) — assets/flags/<kod>.png */
  code: string
  country: string
  countryEn: string
  /** 1 = çok bilinen, 2 = bilinen, 3 = az bilinen, 4 = çok az bilinen / benzer */
  tier: 1 | 2 | 3 | 4
  /** Karıştırılması muhtemel bayraklar (Zor/Ultra Zor havuzunda öncelikli) */
  lookalikes?: string[]
}

export const COUNTRIES: CountryEntry[] = [
  /* ---- kademe 1: çok bilinen ---- */
  { code: 'tr', country: 'Türkiye', countryEn: 'Turkey', tier: 1 },
  { code: 'us', country: 'ABD', countryEn: 'United States', tier: 1 },
  { code: 'de', country: 'Almanya', countryEn: 'Germany', tier: 1 },
  { code: 'fr', country: 'Fransa', countryEn: 'France', tier: 1, lookalikes: ['nl', 'ru', 'it'] },
  { code: 'it', country: 'İtalya', countryEn: 'Italy', tier: 1, lookalikes: ['fr', 'ie', 'ci'] },
  { code: 'gb', country: 'Birleşik Krallık', countryEn: 'United Kingdom', tier: 1, lookalikes: ['au', 'nz'] },
  { code: 'es', country: 'İspanya', countryEn: 'Spain', tier: 1 },
  { code: 'br', country: 'Brezilya', countryEn: 'Brazil', tier: 1 },
  { code: 'jp', country: 'Japonya', countryEn: 'Japan', tier: 1 },
  { code: 'cn', country: 'Çin', countryEn: 'China', tier: 1, lookalikes: ['vn'] },
  { code: 'ru', country: 'Rusya', countryEn: 'Russia', tier: 1, lookalikes: ['nl', 'fr'] },
  { code: 'nl', country: 'Hollanda', countryEn: 'Netherlands', tier: 1, lookalikes: ['lu', 'ru', 'fr'] },
  { code: 'gr', country: 'Yunanistan', countryEn: 'Greece', tier: 1, lookalikes: ['uy', 'ar'] },
  { code: 'ca', country: 'Kanada', countryEn: 'Canada', tier: 1 },
  { code: 'au', country: 'Avustralya', countryEn: 'Australia', tier: 1, lookalikes: ['nz', 'gb'] },
  { code: 'mx', country: 'Meksika', countryEn: 'Mexico', tier: 1 },
  { code: 'ar', country: 'Arjantin', countryEn: 'Argentina', tier: 1, lookalikes: ['uy', 'ni', 'hn', 'sv'] },
  { code: 'pt', country: 'Portekiz', countryEn: 'Portugal', tier: 1 },
  { code: 'pl', country: 'Polonya', countryEn: 'Poland', tier: 1, lookalikes: ['mc', 'id'] },
  { code: 'se', country: 'İsveç', countryEn: 'Sweden', tier: 1, lookalikes: ['no', 'dk', 'fi', 'is'] },
  { code: 'no', country: 'Norveç', countryEn: 'Norway', tier: 1, lookalikes: ['se', 'dk', 'is', 'fi'] },
  { code: 'dk', country: 'Danimarka', countryEn: 'Denmark', tier: 1, lookalikes: ['se', 'no', 'is', 'fi'] },
  { code: 'fi', country: 'Finlandiya', countryEn: 'Finland', tier: 1, lookalikes: ['se', 'no', 'dk', 'is'] },
  { code: 'ch', country: 'İsviçre', countryEn: 'Switzerland', tier: 1 },
  { code: 'at', country: 'Avusturya', countryEn: 'Austria', tier: 1 },
  { code: 'be', country: 'Belçika', countryEn: 'Belgium', tier: 1, lookalikes: ['de'] },
  { code: 'eg', country: 'Mısır', countryEn: 'Egypt', tier: 1, lookalikes: ['iq', 'ye', 'sy'] },
  { code: 'sa', country: 'Suudi Arabistan', countryEn: 'Saudi Arabia', tier: 1 },
  { code: 'in', country: 'Hindistan', countryEn: 'India', tier: 1, lookalikes: ['ie', 'ci'] },
  { code: 'kr', country: 'Güney Kore', countryEn: 'South Korea', tier: 1, lookalikes: ['kp'] },
  { code: 'kp', country: 'Kuzey Kore', countryEn: 'North Korea', tier: 1, lookalikes: ['kr'] },
  { code: 'ir', country: 'İran', countryEn: 'Iran', tier: 1 },
  { code: 'iq', country: 'Irak', countryEn: 'Iraq', tier: 1, lookalikes: ['sy', 'ye', 'eg'] },
  { code: 'sy', country: 'Suriye', countryEn: 'Syria', tier: 1, lookalikes: ['iq', 'ye', 'eg'] },
  { code: 'ye', country: 'Yemen', countryEn: 'Yemen', tier: 1, lookalikes: ['iq', 'sy', 'eg'] },
  { code: 'ua', country: 'Ukrayna', countryEn: 'Ukraine', tier: 1 },
  { code: 'vn', country: 'Vietnam', countryEn: 'Vietnam', tier: 2, lookalikes: ['cn'] },

  /* ---- kademe 2: bilinen ---- */
  { code: 'ie', country: 'İrlanda', countryEn: 'Ireland', tier: 2, lookalikes: ['ci', 'it', 'in'] },
  { code: 'is', country: 'İzlanda', countryEn: 'Iceland', tier: 2, lookalikes: ['no', 'se', 'dk', 'fi'] },
  { code: 'cz', country: 'Çekya', countryEn: 'Czechia', tier: 2, lookalikes: ['sk', 'ph'] },
  { code: 'hu', country: 'Macaristan', countryEn: 'Hungary', tier: 2, lookalikes: ['it', 'bg', 'tj'] },
  { code: 'ro', country: 'Romanya', countryEn: 'Romania', tier: 2, lookalikes: ['td', 'md', 'ad'] },
  { code: 'bg', country: 'Bulgaristan', countryEn: 'Bulgaria', tier: 2, lookalikes: ['hu', 'it'] },
  { code: 'hr', country: 'Hırvatistan', countryEn: 'Croatia', tier: 2 },
  { code: 'rs', country: 'Sırbistan', countryEn: 'Serbia', tier: 2 },
  { code: 'si', country: 'Slovenya', countryEn: 'Slovenia', tier: 2 },
  { code: 'sk', country: 'Slovakya', countryEn: 'Slovakia', tier: 2, lookalikes: ['cz'] },
  { code: 'ba', country: 'Bosna Hersek', countryEn: 'Bosnia and Herzegovina', tier: 2 },
  { code: 'al', country: 'Arnavutluk', countryEn: 'Albania', tier: 2 },
  { code: 'mk', country: 'Kuzey Makedonya', countryEn: 'North Macedonia', tier: 2 },
  { code: 'me', country: 'Karadağ', countryEn: 'Montenegro', tier: 2 },
  { code: 'lv', country: 'Letonya', countryEn: 'Latvia', tier: 2 },
  { code: 'lt', country: 'Litvanya', countryEn: 'Lithuania', tier: 2 },
  { code: 'ee', country: 'Estonya', countryEn: 'Estonia', tier: 2 },
  { code: 'by', country: 'Belarus', countryEn: 'Belarus', tier: 2 },
  { code: 'ge', country: 'Gürcistan', countryEn: 'Georgia', tier: 2 },
  { code: 'am', country: 'Ermenistan', countryEn: 'Armenia', tier: 2 },
  { code: 'az', country: 'Azerbaycan', countryEn: 'Azerbaijan', tier: 2 },
  { code: 'kz', country: 'Kazakistan', countryEn: 'Kazakhstan', tier: 2 },
  { code: 'uz', country: 'Özbekistan', countryEn: 'Uzbekistan', tier: 2 },
  { code: 'tm', country: 'Türkmenistan', countryEn: 'Turkmenistan', tier: 2 },
  { code: 'kg', country: 'Kırgızistan', countryEn: 'Kyrgyzstan', tier: 2 },
  { code: 'pk', country: 'Pakistan', countryEn: 'Pakistan', tier: 2 },
  { code: 'af', country: 'Afganistan', countryEn: 'Afghanistan', tier: 2 },
  { code: 'ae', country: 'Birleşik Arap Emirlikleri', countryEn: 'United Arab Emirates', tier: 2, lookalikes: ['jo', 'kw'] },
  { code: 'qa', country: 'Katar', countryEn: 'Qatar', tier: 2, lookalikes: ['bh'] },
  { code: 'kw', country: 'Kuveyt', countryEn: 'Kuwait', tier: 2, lookalikes: ['ae', 'jo'] },
  { code: 'bh', country: 'Bahreyn', countryEn: 'Bahrain', tier: 2, lookalikes: ['qa'] },
  { code: 'om', country: 'Umman', countryEn: 'Oman', tier: 2 },
  { code: 'jo', country: 'Ürdün', countryEn: 'Jordan', tier: 2, lookalikes: ['ae', 'kw'] },
  { code: 'lb', country: 'Lübnan', countryEn: 'Lebanon', tier: 2 },
  { code: 'ly', country: 'Libya', countryEn: 'Libya', tier: 2 },
  { code: 'tn', country: 'Tunus', countryEn: 'Tunisia', tier: 2 },
  { code: 'dz', country: 'Cezayir', countryEn: 'Algeria', tier: 2 },
  { code: 'ma', country: 'Fas', countryEn: 'Morocco', tier: 2 },
  { code: 'sd', country: 'Sudan', countryEn: 'Sudan', tier: 2 },
  { code: 'ng', country: 'Nijerya', countryEn: 'Nigeria', tier: 2 },
  { code: 'za', country: 'Güney Afrika', countryEn: 'South Africa', tier: 2 },
  { code: 'ke', country: 'Kenya', countryEn: 'Kenya', tier: 2 },
  { code: 'et', country: 'Etiyopya', countryEn: 'Ethiopia', tier: 2 },
  { code: 'th', country: 'Tayland', countryEn: 'Thailand', tier: 2, lookalikes: ['cr', 'nl'] },
  { code: 'id', country: 'Endonezya', countryEn: 'Indonesia', tier: 2, lookalikes: ['mc', 'pl'] },
  { code: 'my', country: 'Malezya', countryEn: 'Malaysia', tier: 2 },
  { code: 'ph', country: 'Filipinler', countryEn: 'Philippines', tier: 2, lookalikes: ['cz', 'cu'] },
  { code: 'sg', country: 'Singapur', countryEn: 'Singapore', tier: 2 },
  { code: 'nz', country: 'Yeni Zelanda', countryEn: 'New Zealand', tier: 2, lookalikes: ['au', 'gb'] },
  { code: 'cl', country: 'Şili', countryEn: 'Chile', tier: 2 },
  { code: 'pe', country: 'Peru', countryEn: 'Peru', tier: 2 },
  { code: 'co', country: 'Kolombiya', countryEn: 'Colombia', tier: 2, lookalikes: ['ec', 've'] },
  { code: 've', country: 'Venezuela', countryEn: 'Venezuela', tier: 2, lookalikes: ['co', 'ec'] },
  { code: 'ec', country: 'Ekvador', countryEn: 'Ecuador', tier: 2, lookalikes: ['co', 've'] },
  { code: 'bo', country: 'Bolivya', countryEn: 'Bolivia', tier: 2 },
  { code: 'uy', country: 'Uruguay', countryEn: 'Uruguay', tier: 2, lookalikes: ['ar', 'gr'] },
  { code: 'py', country: 'Paraguay', countryEn: 'Paraguay', tier: 2 },
  { code: 'cu', country: 'Küba', countryEn: 'Cuba', tier: 2, lookalikes: ['ph'] },
  { code: 'jm', country: 'Jamaika', countryEn: 'Jamaica', tier: 2 },

  /* ---- kademe 3: az bilinen ---- */
  { code: 'mn', country: 'Moğolistan', countryEn: 'Mongolia', tier: 3 },
  { code: 'np', country: 'Nepal', countryEn: 'Nepal', tier: 3 },
  { code: 'bd', country: 'Bangladeş', countryEn: 'Bangladesh', tier: 3 },
  { code: 'lk', country: 'Sri Lanka', countryEn: 'Sri Lanka', tier: 3 },
  { code: 'kh', country: 'Kamboçya', countryEn: 'Cambodia', tier: 3 },
  { code: 'la', country: 'Laos', countryEn: 'Laos', tier: 3 },
  { code: 'mm', country: 'Myanmar', countryEn: 'Myanmar', tier: 3 },
  { code: 'bn', country: 'Brunei', countryEn: 'Brunei', tier: 3 },
  { code: 'pg', country: 'Papua Yeni Gine', countryEn: 'Papua New Guinea', tier: 3 },
  { code: 'fj', country: 'Fiji', countryEn: 'Fiji', tier: 3 },
  { code: 'mg', country: 'Madagaskar', countryEn: 'Madagascar', tier: 3 },
  { code: 'mr', country: 'Moritanya', countryEn: 'Mauritania', tier: 3 },
  { code: 'ml', country: 'Mali', countryEn: 'Mali', tier: 3 },
  { code: 'ne', country: 'Nijer', countryEn: 'Niger', tier: 3 },
  { code: 'td', country: 'Çad', countryEn: 'Chad', tier: 3, lookalikes: ['ro', 'md'] },
  { code: 'gh', country: 'Gana', countryEn: 'Ghana', tier: 3 },
  { code: 'sn', country: 'Senegal', countryEn: 'Senegal', tier: 3 },
  { code: 'ci', country: 'Fildişi Sahili', countryEn: 'Ivory Coast', tier: 3, lookalikes: ['ie', 'it', 'in'] },
  { code: 'cm', country: 'Kamerun', countryEn: 'Cameroon', tier: 3 },
  { code: 'ao', country: 'Angola', countryEn: 'Angola', tier: 3 },
  { code: 'mz', country: 'Mozambik', countryEn: 'Mozambique', tier: 3 },
  { code: 'zw', country: 'Zimbabve', countryEn: 'Zimbabwe', tier: 3 },
  { code: 'zm', country: 'Zambiya', countryEn: 'Zambia', tier: 3 },
  { code: 'bw', country: 'Botsvana', countryEn: 'Botswana', tier: 3 },
  { code: 'na', country: 'Namibya', countryEn: 'Namibia', tier: 3 },
  { code: 'tz', country: 'Tanzanya', countryEn: 'Tanzania', tier: 3 },
  { code: 'ug', country: 'Uganda', countryEn: 'Uganda', tier: 3 },
  { code: 'so', country: 'Somali', countryEn: 'Somalia', tier: 3 },
  { code: 'dj', country: 'Cibuti', countryEn: 'Djibouti', tier: 3 },
  { code: 'er', country: 'Eritre', countryEn: 'Eritrea', tier: 3 },
  { code: 'ga', country: 'Gabon', countryEn: 'Gabon', tier: 3 },
  { code: 'cg', country: 'Kongo', countryEn: 'Republic of the Congo', tier: 3 },
  { code: 'rw', country: 'Ruanda', countryEn: 'Rwanda', tier: 3 },
  { code: 'bi', country: 'Burundi', countryEn: 'Burundi', tier: 3 },
  { code: 'mw', country: 'Malavi', countryEn: 'Malawi', tier: 3 },
  { code: 'gn', country: 'Gine', countryEn: 'Guinea', tier: 3 },
  { code: 'bj', country: 'Benin', countryEn: 'Benin', tier: 3 },
  { code: 'tg', country: 'Togo', countryEn: 'Togo', tier: 3 },
  { code: 'sl', country: 'Sierra Leone', countryEn: 'Sierra Leone', tier: 3 },
  { code: 'lr', country: 'Liberya', countryEn: 'Liberia', tier: 3, lookalikes: ['us'] },
  { code: 'gm', country: 'Gambiya', countryEn: 'Gambia', tier: 3 },
  { code: 'bf', country: 'Burkina Faso', countryEn: 'Burkina Faso', tier: 3 },
  { code: 'cf', country: 'Orta Afrika Cumhuriyeti', countryEn: 'Central African Republic', tier: 3 },
  { code: 'ss', country: 'Güney Sudan', countryEn: 'South Sudan', tier: 3 },
  { code: 'ls', country: 'Lesotho', countryEn: 'Lesotho', tier: 3 },
  { code: 'sz', country: 'Esvatini', countryEn: 'Eswatini', tier: 3 },

  /* ---- kademe 4: çok az bilinen + birbirine benzeyen bayraklar ---- */
  { code: 'ad', country: 'Andorra', countryEn: 'Andorra', tier: 4, lookalikes: ['ro', 'md', 'ch'] },
  { code: 'li', country: 'Lihtenştayn', countryEn: 'Liechtenstein', tier: 4, lookalikes: ['ht'] },
  { code: 'mc', country: 'Monako', countryEn: 'Monaco', tier: 4, lookalikes: ['id', 'pl'] },
  { code: 'sm', country: 'San Marino', countryEn: 'San Marino', tier: 4 },
  { code: 'mt', country: 'Malta', countryEn: 'Malta', tier: 4 },
  { code: 'lu', country: 'Lüksemburg', countryEn: 'Luxembourg', tier: 4, lookalikes: ['nl', 'ru', 'fr'] },
  { code: 'md', country: 'Moldova', countryEn: 'Moldova', tier: 4, lookalikes: ['ro', 'ad', 'td'] },
  { code: 'gq', country: 'Ekvator Ginesi', countryEn: 'Equatorial Guinea', tier: 4 },
  { code: 'km', country: 'Komorlar', countryEn: 'Comoros', tier: 4 },
  { code: 'bz', country: 'Belize', countryEn: 'Belize', tier: 4 },
  { code: 'gy', country: 'Guyana', countryEn: 'Guyana', tier: 4 },
  { code: 'sr', country: 'Surinam', countryEn: 'Suriname', tier: 4 },
  { code: 'tt', country: 'Trinidad ve Tobago', countryEn: 'Trinidad and Tobago', tier: 4 },
  { code: 'bs', country: 'Bahamalar', countryEn: 'Bahamas', tier: 4 },
  { code: 'bb', country: 'Barbados', countryEn: 'Barbados', tier: 4 },
  { code: 'do', country: 'Dominik Cumhuriyeti', countryEn: 'Dominican Republic', tier: 4 },
  { code: 'ht', country: 'Haiti', countryEn: 'Haiti', tier: 4, lookalikes: ['li'] },
  { code: 'ni', country: 'Nikaragua', countryEn: 'Nicaragua', tier: 4, lookalikes: ['ar', 'uy', 'hn', 'sv'] },
  { code: 'cr', country: 'Kosta Rika', countryEn: 'Costa Rica', tier: 4, lookalikes: ['th', 'nl'] },
  { code: 'pa', country: 'Panama', countryEn: 'Panama', tier: 4 },
  { code: 'gt', country: 'Guatemala', countryEn: 'Guatemala', tier: 4, lookalikes: ['sv', 'ni', 'hn'] },
  { code: 'hn', country: 'Honduras', countryEn: 'Honduras', tier: 4, lookalikes: ['sv', 'ni', 'gt'] },
  { code: 'sv', country: 'El Salvador', countryEn: 'El Salvador', tier: 4, lookalikes: ['ni', 'hn', 'gt'] },
  { code: 'ag', country: 'Antigua ve Barbuda', countryEn: 'Antigua and Barbuda', tier: 4 },
  { code: 'lc', country: 'Saint Lucia', countryEn: 'Saint Lucia', tier: 4 },
  { code: 'gd', country: 'Grenada', countryEn: 'Grenada', tier: 4 },
  { code: 'dm', country: 'Dominika', countryEn: 'Dominica', tier: 4 },
  { code: 'kn', country: 'Saint Kitts ve Nevis', countryEn: 'Saint Kitts and Nevis', tier: 4 },
  { code: 'st', country: 'Sao Tome ve Prinsipe', countryEn: 'Sao Tome and Principe', tier: 4 },
  { code: 'sc', country: 'Seyşeller', countryEn: 'Seychelles', tier: 4 },
  { code: 'mu', country: 'Mauritius', countryEn: 'Mauritius', tier: 4 },
  { code: 'mv', country: 'Maldivler', countryEn: 'Maldives', tier: 4 },
  { code: 'bt', country: 'Butan', countryEn: 'Bhutan', tier: 4 },
  { code: 'tl', country: 'Doğu Timor', countryEn: 'East Timor', tier: 4 },
  { code: 'tj', country: 'Tacikistan', countryEn: 'Tajikistan', tier: 4, lookalikes: ['hu'] },
  { code: 'cv', country: 'Cape Verde', countryEn: 'Cape Verde', tier: 4 }
]

export const COUNTRY_BY_CODE: Record<string, CountryEntry> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code.toLocaleLowerCase('en-US'), c])
)

/** Bayrak dosya yolu (paket içi, statik sunucudan servis edilir) */
export function flagAssetPath(code: string): string {
  return `flags/${String(code || '').toLocaleLowerCase('en-US')}.png`
}

/** Zorluk → kademe havuzu (Zor/Ultra Zor: az bilinen + benzer bayraklar) */
export function flagPool(difficulty: Difficulty | string): CountryEntry[] {
  const d = String(difficulty || 'kolay').toLocaleLowerCase('tr-TR')
  const tiers: Record<string, number[]> = {
    kolay: [1],
    orta: [1, 2],
    zor: [2, 3, 4],
    'ultra zor': [3, 4]
  }
  const wanted = tiers[d] ?? [1, 2]
  return COUNTRIES.filter((c) => wanted.includes(c.tier))
}

/** Benzer bayrak zincirleri: aynı havuzda karışabilecek kodları önce seçer */
function lookalikeChain(pool: CountryEntry[], seedEntry: CountryEntry): CountryEntry[] {
  const chain: CountryEntry[] = []
  const byCode = new Map(pool.map((c) => [c.code, c]))
  for (const code of seedEntry.lookalikes ?? []) {
    const entry = byCode.get(code)
    if (entry && !chain.includes(entry)) chain.push(entry)
  }
  return chain
}

/** Ünlü Tanı efektleri yeniden kullanılır: nokta baskı / pikselli / yakın kesit */
const EFFECT_CYCLE: ClueEffect[] = ['halftone', 'pixel', 'zoom']

/**
 * Yerel bayrak üretimi (API/internet yok).
 * @param count    istenen bayrak sayısı
 * @param difficulty havuz seçimi
 * @param avoidCodes tekrar etmemesi gereken ülke kodları (Kullanıldı + Pin)
 */
export function generateFlagItems(
  count: number,
  difficulty: Difficulty | string,
  avoidCodes: string[] = [],
  seed = Date.now()
): FlagItem[] {
  const want = Math.max(1, Math.min(12, Math.floor(count)))
  const avoid = new Set((avoidCodes || []).map((c) => String(c || '').toLocaleLowerCase('en-US')).filter(Boolean))
  const d = String(difficulty || 'kolay').toLocaleLowerCase('tr-TR')
  const preferLookalikes = d === 'zor' || d === 'ultra zor'
  let pool = flagPool(difficulty).filter((c) => !avoid.has(c.code))
  if (!pool.length) {
    // havuz tükendiyse tüm kataloğa düş (asla sessizce eksik üretme)
    pool = COUNTRIES.filter((c) => !avoid.has(c.code))
  }
  if (!pool.length) pool = COUNTRIES.slice()

  const out: FlagItem[] = []
  const used = new Set<string>()
  // deterministik-olmayan ama tekrar etmeyen seçim: her turda havuzdan çıkar
  const bag = pool.slice()
  // zorluk kademelerinde benzer bayrak zincirlerini öne al
  if (preferLookalikes && bag.length) {
    bag.sort((a, b) => {
      const la = a.lookalikes?.length ?? 0
      const lb = b.lookalikes?.length ?? 0
      if (la !== lb) return lb - la
      if (a.tier !== b.tier) return b.tier - a.tier
      return a.country.localeCompare(b.country, 'tr')
    })
    // aynı görünen bayrakları ardışık olmaması için karıştır ama benzerleri grupla
    const head = bag.filter((c) => (c.lookalikes?.length ?? 0) > 0)
    const tail = bag.filter((c) => (c.lookalikes?.length ?? 0) === 0)
    shuffleInPlace(head, seed)
    shuffleInPlace(tail, seed + 7)
    bag.length = 0
    bag.push(...head, ...tail)
  } else {
    shuffleInPlace(bag, seed)
  }

  let guard = 0
  while (out.length < want && guard < want * 12 + 60) {
    guard++
    const next = bag.length ? bag.shift()! : pool[(guard + seed) % pool.length]
    if (!next || used.has(next.code)) continue
    // benzer zincir: aynı gruptan bir bayrak daha ekle (kafa karıştırıcı olsun)
    used.add(next.code)
    out.push({
      id: `flag-${out.length + 1}-${next.code}`,
      code: next.code,
      country: next.country,
      countryEn: next.countryEn,
      effect: EFFECT_CYCLE[(out.length + (seed % 3)) % EFFECT_CYCLE.length]
    })
    if (preferLookalikes && out.length < want) {
      for (const mate of lookalikeChain(pool.filter((c) => !used.has(c.code)), next)) {
        if (out.length >= want) break
        used.add(mate.code)
        out.push({
          id: `flag-${out.length + 1}-${mate.code}`,
          code: mate.code,
          country: mate.country,
          countryEn: mate.countryEn,
          effect: EFFECT_CYCLE[(out.length + (seed % 3)) % EFFECT_CYCLE.length]
        })
      }
    }
  }
  return out.slice(0, want)
}

function shuffleInPlace<T>(arr: T[], seed: number): T[] {
  let s = Math.abs(seed) % 2147483647 || 1
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647
    const j = s % (i + 1)
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/** Ülke adından (TR/EN, büyük-küçük harf ve Türkçe karakter duyarsız) kod bulur */
export function countryCodeFromName(name: string): string | null {
  const needle = normalizeTrKey(String(name || ''))
  if (!needle) return null
  const direct = COUNTRIES.find((c) => normalizeTrKey(c.code) === needle)
  if (direct) return direct.code
  const hit = COUNTRIES.find(
    (c) => normalizeTrKey(c.country) === needle || normalizeTrKey(c.countryEn) === needle
  )
  if (hit) return hit.code
  // kısmi eşleşme (örn. "ABD" yerine "Amerika", "UK" yerine "Birleşik Krallık")
  const partial = COUNTRIES.find((c) => {
    const a = normalizeTrKey(c.country)
    const b = normalizeTrKey(c.countryEn)
    return (a.length > 2 && (a.includes(needle) || needle.includes(a))) || (b.length > 2 && (b.includes(needle) || needle.includes(b)))
  })
  return partial ? partial.code : null
}

const ALIASES: Record<string, string> = {
  amerika: 'us',
  birlesikdevletler: 'us',
  usa: 'us',
  ingiltere: 'gb',
  birlesikkrallik: 'gb',
  uk: 'gb',
  britanya: 'gb',
  cekcumhuriyeti: 'cz',
  cekoslovakya: 'cz',
  makedonya: 'mk',
  karadag: 'me',
  bogdan: 'ro',
  hollandakralligi: 'nl',
  cinhalkcumhuriyeti: 'cn',
  cin: 'cn',
  guneykore: 'kr',
  kuzeykore: 'kp',
  misirarapcumhuriyeti: 'eg',
  iranislamcumhuriyeti: 'ir',
  rusyafederasyonu: 'ru',
  almanyafederalcumhuriyeti: 'de',
  fransacumhuriyeti: 'fr',
  italyacumhuriyeti: 'it',
  isvicrekonfederasyonu: 'ch',
  dogutimor: 'tl',
  timorleste: 'tl',
  yesilburunadaları: 'cv',
  yesilburunadalari: 'cv',
  capeverde: 'cv'
}

/** Türkçe karakterleri sadeleştirir + küçük harf (eşleştirme anahtarı) */
export function normalizeTrKey(value: string): string {
  return String(value || '')
    .toLocaleLowerCase('tr-TR')
    .replaceAll('ı', 'i')
    .replaceAll('i̇', 'i')
    .replaceAll('ş', 's')
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
    .replaceAll('â', 'a')
    .replaceAll('î', 'i')
    .replaceAll('û', 'u')
    .replace(/[^a-z0-9]/g, '')
}

/** Takma adlar dahil ülke adı/kodu çözümleme (Template Yükle için) */
export function resolveCountry(raw: string): CountryEntry | null {
  const key = normalizeTrKey(raw)
  if (!key) return null
  const alias = ALIASES[key]
  if (alias && COUNTRY_BY_CODE[alias]) return COUNTRY_BY_CODE[alias]
  const code = countryCodeFromName(raw)
  return code ? COUNTRY_BY_CODE[code] ?? null : null
}
