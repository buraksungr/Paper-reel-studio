#!/usr/bin/env node
/**
 * v1.5.4 — ÜLKEYİ BİL: ÇEVRIMDIŞI ÜLKE BİLGİLERİ ÜRETECİ.
 *
 * Bu betik YALNIZCA GELİŞTİRME zamanında çalışır (bayrak PNG'lerini üreten
 * scripts/sync-flags.mjs ile aynı mantık). Ürün derlemesi (build:all) bu
 * betiğe BAĞIMLI DEĞİLDİR: ürettiği `src/shared/countryFactsData.ts` depoda
 * saklanır, böylece uygulama internetsiz ve ₺0 çalışır.
 *
 * KAYNAKLAR (hepsi serbestçe kullanılabilir/dağıtılabilir lisanslıdır):
 *   1) data/country-facts/geonames-countryInfo.tsv
 *        GeoNames.org countryInfo — CC BY 4.0 (atıf gerekir)
 *        Alanlar: başkent, yüzölçümü, kıta, TLD, para birimi, telefon kodu,
 *                 diller, kara komşuları, ISO3.
 *        Not: GeoNames nüfus sütunu kullanılmaz (bayat); nüfus 2. kaynaktan.
 *   2) data/country-facts/worldbank-population-2025.csv
 *        Dünya Bankası, World Development Indicators, SP.POP.TOTL (2025
 *        ortası tahminleri) — paket PDDL 1.0 (kamu malı), temel veri CC BY 4.0
 *        (Datahub `datasets/population` üzerinden). Veri yılı: 2025.
 *   3) assets/flags/<kod>.png — MIT lisanslı flag-icons (v1.5.0'dan beri
 *        pakette). BAYRAK RENKLERİ bu görsellerden YEREL OLARAK ölçülür
 *        (üçüncü taraf veri yok): pikseller adlandırılmış renk kovalarına
 *        ayrılır, kapsamı ≥ %6 olan renkler listelenir.
 *   4) Türkçe adlandırma katmanı (başkent/para/dil/kıta/bölge) bu betiğin
 *        içindeki tablolardadır — uygulamanın kendi editoryal çevirisidir.
 *
 * Lisans + kaynak bilgisi paketle birlikte dağıtılır:
 *   assets/data/COUNTRY-FACTS-LICENSE.txt
 *
 * Çalıştırma:  node scripts/country-facts/build.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const GEONAMES = join(ROOT, 'data/country-facts/geonames-countryInfo.tsv')
const WB_POP = join(ROOT, 'data/country-facts/worldbank-population-2025.csv')
const FLAGS_DIR = join(ROOT, 'assets/flags')
const OUT_TS = join(ROOT, 'src/shared/countryFactsData.ts')

/** Nüfus veri yılı (Dünya Bankası WDI, ortayıl tahmini) */
export const POPULATION_YEAR = 2025
/** Kaynakların depoya alındığı tarih */
export const RETRIEVED = '2026-11-28'

/* ------------------------------------------------------------------ */
/* 1) Kıta / bölge (UN geoscheme temelli editoryal eşleme)              */
/* ------------------------------------------------------------------ */

const CONTINENT_TR = {
  EU: 'Avrupa',
  AS: 'Asya',
  AF: 'Afrika',
  NA: 'Kuzey Amerika',
  SA: 'Güney Amerika',
  OC: 'Okyanusya',
  AN: 'Antarktika'
}
const CONTINENT_EN = {
  EU: 'Europe',
  AS: 'Asia',
  AF: 'Africa',
  NA: 'North America',
  SA: 'South America',
  OC: 'Oceania',
  AN: 'Antarctica'
}

const REGIONS = {
  northEurope: { tr: 'Kuzey Avrupa', en: 'Northern Europe' },
  westEurope: { tr: 'Batı Avrupa', en: 'Western Europe' },
  southEurope: { tr: 'Güney Avrupa', en: 'Southern Europe' },
  eastEurope: { tr: 'Doğu Avrupa', en: 'Eastern Europe' },
  westAsia: { tr: 'Batı Asya (Orta Doğu)', en: 'Western Asia' },
  centralAsia: { tr: 'Orta Asya', en: 'Central Asia' },
  southAsia: { tr: 'Güney Asya', en: 'Southern Asia' },
  eastAsia: { tr: 'Doğu Asya', en: 'Eastern Asia' },
  seAsia: { tr: 'Güneydoğu Asya', en: 'South-Eastern Asia' },
  northAfrica: { tr: 'Kuzey Afrika', en: 'Northern Africa' },
  westAfrica: { tr: 'Batı Afrika', en: 'Western Africa' },
  middleAfrica: { tr: 'Orta Afrika', en: 'Middle Africa' },
  eastAfrica: { tr: 'Doğu Afrika', en: 'Eastern Africa' },
  southAfrica: { tr: 'Afrika\u2019nın güneyi', en: 'Southern Africa' },
  caribbean: { tr: 'Karayipler', en: 'Caribbean' },
  centralAmerica: { tr: 'Orta Amerika', en: 'Central America' },
  southAmerica: { tr: 'Güney Amerika', en: 'South America' },
  northAmerica: { tr: 'Kuzey Amerika', en: 'Northern America' },
  melanesia: { tr: 'Melanezya', en: 'Melanesia' },
  micronesia: { tr: 'Mikronezya', en: 'Micronesia' },
  polynesia: { tr: 'Polinezya', en: 'Polynesia' }
}

/**
 * Bölge ataması: her bölge EN AZ iki katalog ülkesi içerir — böylece
 * "BÖLGE" ipucu tek başına ülkeyi ele vermez (sızıntı kuralı).
 * Avustralya/Yeni Zelanda için bölge YOKTUR (tek ülkelik bölge olurdu) →
 * ipucu motoru o ülkelerde kıta ile yetinir.
 */
const REGION_BY_CODE = {
  /* Kuzey Avrupa */ gb: 'northEurope', ie: 'northEurope', is: 'northEurope', no: 'northEurope',
  se: 'northEurope', dk: 'northEurope', fi: 'northEurope', ee: 'northEurope', lv: 'northEurope',
  lt: 'northEurope',
  /* Batı Avrupa */ fr: 'westEurope', de: 'westEurope', nl: 'westEurope', be: 'westEurope',
  lu: 'westEurope', ch: 'westEurope', at: 'westEurope', li: 'westEurope', mc: 'westEurope',
  /* Güney Avrupa */ pt: 'southEurope', es: 'southEurope', it: 'southEurope', gr: 'southEurope',
  mt: 'southEurope', sm: 'southEurope', ad: 'southEurope', hr: 'southEurope', si: 'southEurope',
  ba: 'southEurope', rs: 'southEurope', me: 'southEurope', mk: 'southEurope', al: 'southEurope',
  /* Doğu Avrupa */ pl: 'eastEurope', cz: 'eastEurope', sk: 'eastEurope', hu: 'eastEurope',
  ro: 'eastEurope', bg: 'eastEurope', ua: 'eastEurope', by: 'eastEurope', md: 'eastEurope',
  ru: 'eastEurope',
  /* Batı Asya */ tr: 'westAsia', ge: 'westAsia', am: 'westAsia', az: 'westAsia', sy: 'westAsia',
  lb: 'westAsia', iq: 'westAsia', jo: 'westAsia', sa: 'westAsia', kw: 'westAsia', bh: 'westAsia',
  qa: 'westAsia', ae: 'westAsia', om: 'westAsia', ye: 'westAsia', ir: 'westAsia',
  /* Orta Asya */ kz: 'centralAsia', uz: 'centralAsia', tm: 'centralAsia', kg: 'centralAsia',
  tj: 'centralAsia',
  /* Güney Asya */ in: 'southAsia', pk: 'southAsia', bd: 'southAsia', lk: 'southAsia',
  np: 'southAsia', bt: 'southAsia', mv: 'southAsia', af: 'southAsia',
  /* Doğu Asya */ cn: 'eastAsia', jp: 'eastAsia', kr: 'eastAsia', kp: 'eastAsia', mn: 'eastAsia',
  /* Güneydoğu Asya */ th: 'seAsia', vn: 'seAsia', my: 'seAsia', sg: 'seAsia', id: 'seAsia',
  ph: 'seAsia', kh: 'seAsia', la: 'seAsia', mm: 'seAsia', bn: 'seAsia', tl: 'seAsia',
  /* Kuzey Afrika */ eg: 'northAfrica', ly: 'northAfrica', tn: 'northAfrica', dz: 'northAfrica',
  ma: 'northAfrica', sd: 'northAfrica',
  /* Batı Afrika */ ng: 'westAfrica', gh: 'westAfrica', ci: 'westAfrica', sn: 'westAfrica',
  ml: 'westAfrica', ne: 'westAfrica', bf: 'westAfrica', gn: 'westAfrica', sl: 'westAfrica',
  lr: 'westAfrica', tg: 'westAfrica', bj: 'westAfrica', gm: 'westAfrica', mr: 'westAfrica',
  cv: 'westAfrica',
  /* Orta Afrika */ cd: 'middleAfrica', cg: 'middleAfrica', cm: 'middleAfrica', cf: 'middleAfrica',
  td: 'middleAfrica', ga: 'middleAfrica', gq: 'middleAfrica', st: 'middleAfrica', ao: 'middleAfrica',
  /* Doğu Afrika */ ke: 'eastAfrica', tz: 'eastAfrica', ug: 'eastAfrica', et: 'eastAfrica',
  so: 'eastAfrica', dj: 'eastAfrica', er: 'eastAfrica', rw: 'eastAfrica', bi: 'eastAfrica',
  mg: 'eastAfrica', mu: 'eastAfrica', sc: 'eastAfrica', km: 'eastAfrica', mw: 'eastAfrica',
  zm: 'eastAfrica', zw: 'eastAfrica', mz: 'eastAfrica', ss: 'eastAfrica',
  /* Afrika'nın güneyi */ za: 'southAfrica', na: 'southAfrica', bw: 'southAfrica', ls: 'southAfrica',
  sz: 'southAfrica',
  /* Karayipler */ cu: 'caribbean', jm: 'caribbean', ht: 'caribbean', do: 'caribbean',
  tt: 'caribbean', bs: 'caribbean', bb: 'caribbean', ag: 'caribbean', lc: 'caribbean',
  gd: 'caribbean', dm: 'caribbean', kn: 'caribbean',
  /* Orta Amerika */ mx: 'centralAmerica', gt: 'centralAmerica', bz: 'centralAmerica',
  sv: 'centralAmerica', hn: 'centralAmerica', ni: 'centralAmerica', cr: 'centralAmerica',
  pa: 'centralAmerica',
  /* Güney Amerika */ br: 'southAmerica', ar: 'southAmerica', cl: 'southAmerica', pe: 'southAmerica',
  co: 'southAmerica', ve: 'southAmerica', ec: 'southAmerica', bo: 'southAmerica',
  uy: 'southAmerica', py: 'southAmerica', gy: 'southAmerica', sr: 'southAmerica',
  /* Kuzey Amerika */ us: 'northAmerica', ca: 'northAmerica',
  /* Okyanusya */ pg: 'melanesia', fj: 'melanesia'
}

/* ------------------------------------------------------------------ */
/* 2) Türkçe başkent adları (editoryal katman)                          */
/* ------------------------------------------------------------------ */

const CAPITAL_TR = {
  tr: 'Ankara', us: 'Washington', de: 'Berlin', fr: 'Paris', it: 'Roma', gb: 'Londra',
  es: 'Madrid', br: 'Brasilia', jp: 'Tokyo', cn: 'Pekin', ru: 'Moskova', nl: 'Amsterdam',
  gr: 'Atina', ca: 'Ottawa', au: 'Canberra', mx: 'Meksika Şehri', ar: 'Buenos Aires',
  pt: 'Lizbon', pl: 'Varşova', se: 'Stockholm', no: 'Oslo', dk: 'Kopenhag', fi: 'Helsinki',
  ch: 'Bern', at: 'Viyana', be: 'Brüksel', eg: 'Kahire', sa: 'Riyad', in: 'Yeni Delhi',
  kr: 'Seul', kp: 'Pyongyang', ir: 'Tahran', iq: 'Bağdat', sy: 'Şam', ye: 'Sana',
  ua: 'Kiev', vn: 'Hanoi', ie: 'Dublin', is: 'Reykjavik', cz: 'Prag', hu: 'Budapeşte',
  ro: 'Bükreş', bg: 'Sofya', hr: 'Zagreb', rs: 'Belgrad', si: 'Lübliyana', sk: 'Bratislava',
  ba: 'Saraybosna', al: 'Tiran', mk: 'Üsküp', me: 'Podgoritsa', lv: 'Riga', lt: 'Vilnius',
  ee: 'Tallin', by: 'Minsk', ge: 'Tiflis', am: 'Erivan', az: 'Bakü', kz: 'Astana',
  uz: 'Taşkent', tm: 'Aşkabat', kg: 'Bişkek', pk: 'İslamabad', af: 'Kabil',
  ae: 'Abu Dabi', qa: 'Doha', kw: 'Kuveyt', bh: 'Manama', om: 'Maskat', jo: 'Amman',
  lb: 'Beyrut', ly: 'Trablus', tn: 'Tunus', dz: 'Cezayir', ma: 'Rabat', sd: 'Hartum',
  ng: 'Abuja', za: 'Pretoria', ke: 'Nairobi', et: 'Addis Ababa', th: 'Bangkok',
  id: 'Cakarta', my: 'Kuala Lumpur', ph: 'Manila', sg: 'Singapur', nz: 'Wellington',
  cl: 'Santiago', pe: 'Lima', co: 'Bogota', ve: 'Karakas', ec: 'Kito', bo: 'Sucre',
  uy: 'Montevideo', py: 'Asunsion', cu: 'Havana', jm: 'Kingston', mn: 'Ulan Bator',
  np: 'Katmandu', bd: 'Dakka', lk: 'Kolombo', kh: 'Phnom Penh', la: 'Vientiane',
  mm: 'Naypyidaw', bn: 'Bandar Seri Begavan', pg: 'Port Moresby', fj: 'Suva',
  mg: 'Antananarivo', mr: 'Nuakşot', ml: 'Bamako', ne: 'Niamey', td: 'Encemine',
  gh: 'Akra', sn: 'Dakar', ci: 'Yamusukro', cm: 'Yaunde', ao: 'Luanda', mz: 'Maputo',
  zw: 'Harare', zm: 'Lusaka', bw: 'Gaborone', na: 'Windhoek', tz: 'Dodoma', ug: 'Kampala',
  so: 'Mogadişu', dj: 'Cibuti', er: 'Asmara', ga: 'Librevil', cg: 'Brazzaville',
  rw: 'Kigali', bi: 'Gitega', mw: 'Lilongve', gn: 'Konakri', bj: 'Porto-Novo',
  tg: 'Lome', sl: 'Fritavn', lr: 'Monrovia', gm: 'Bancul', bf: 'Vagadugu', cf: 'Bangui',
  ss: 'Juba', ls: 'Maseru', sz: 'Mbabane', ad: 'Andorra la Vella', li: 'Vaduz',
  mc: 'Monako', sm: 'San Marino', mt: 'Valetta', lu: 'Lüksemburg', md: 'Kişinev',
  gq: 'Malabo', km: 'Moroni', bz: 'Belmopan', gy: 'Georgetown', sr: 'Paramaribo',
  tt: 'Port of Spain', bs: 'Nassau', bb: 'Bridgetown', do: 'Santo Domingo',
  ht: 'Port-au-Prince', ni: 'Managua', cr: 'San Jose', pa: 'Panama', gt: 'Guatemala',
  hn: 'Tegucigalpa', sv: 'San Salvador', ag: "St. John's", lc: 'Castries',
  gd: "St. George's", dm: 'Roseau', kn: 'Basseterre', st: 'Sao Tome', sc: 'Victoria',
  mu: 'Port Louis', mv: 'Male', bt: 'Timbu', tl: 'Dili', tj: 'Duşanbe', cv: 'Praia'
}

/* ------------------------------------------------------------------ */
/* 3) Türkçe para birimi adları (yalın ad — ülke adı İÇERMEZ)           */
/* ------------------------------------------------------------------ */

const CURRENCY_TR = {
  ALL: 'Lek', AFN: 'Afgani', DZD: 'Dinar', AOA: 'Kvanza', ARS: 'Peso', AMD: 'Dram',
  AUD: 'Dolar', AZN: 'Manat', BSD: 'Dolar', BHD: 'Dinar', BDT: 'Taka', BBD: 'Dolar',
  BYN: 'Belarus rublesi', BZD: 'Dolar', BTN: 'Ngultrum', BOB: 'Boliviano', BWP: 'Pula',
  BRL: 'Real', BND: 'Dolar', BGN: 'Lev', BIF: 'Frang', KHR: 'Riel', XAF: 'CFA frangı',
  CAD: 'Dolar', CVE: 'Esküdo', CLP: 'Peso', CNY: 'Yuan', COP: 'Peso', KMF: 'Frang',
  CRC: 'Kolon', CUP: 'Peso', CZK: 'Koruna', DKK: 'Kron', DJF: 'Frang', DOP: 'Peso',
  XCD: 'Doğu Karayip doları', EGP: 'Lira', ERN: 'Nakfa', ETB: 'Birr', EUR: 'Euro',
  FJD: 'Dolar', GMD: 'Dalasi', GEL: 'Lari', GHS: 'Cedi', GTQ: 'Quetzal', GNF: 'Frang',
  GYD: 'Dolar', HTG: 'Gurd', HNL: 'Lempira', HUF: 'Forint', ISK: 'Kron', INR: 'Rupi',
  IDR: 'Rupi', IRR: 'Riyal', IQD: 'Dinar', JMD: 'Dolar', JPY: 'Yen', JOD: 'Dinar',
  KZT: 'Tenge', KES: 'Şilin', KPW: 'Won', KRW: 'Won', KWD: 'Dinar', KGS: 'Som',
  LAK: 'Kip', LBP: 'Lira', LSL: 'Loti', LRD: 'Dolar', LYD: 'Dinar', MGA: 'Ariary',
  MWK: 'Kvaça', MYR: 'Ringgit', MVR: 'Rufiyaa', MRU: 'Ugiya', MUR: 'Rupi', MXN: 'Peso',
  MDL: 'Leu', MNT: 'Tugrik', MAD: 'Dirhem', MZN: 'Metikal', MMK: 'Kyat', NAD: 'Dolar',
  NPR: 'Rupi', NZD: 'Dolar', NIO: 'Kordoba', NGN: 'Naira', NOK: 'Kron', OMR: 'Riyal',
  PKR: 'Rupi', PAB: 'Balboa', PGK: 'Kina', PYG: 'Guarani', PEN: 'Sol', PHP: 'Peso',
  PLN: 'Zloti', QAR: 'Riyal', RON: 'Leu', RUB: 'Ruble', RWF: 'Frang', SAR: 'Riyal',
  RSD: 'Dinar', SCR: 'Rupi', SLE: 'Leone', SGD: 'Dolar', SOS: 'Şilin', ZAR: 'Rand',
  SSP: 'Lira', LKR: 'Rupi', SDG: 'Lira', SRD: 'Dolar', SZL: 'Lilangeni', SEK: 'Kron',
  CHF: 'Frang', SYP: 'Lira', TJS: 'Somoni', TZS: 'Şilin', THB: 'Baht', TTD: 'Dolar',
  TND: 'Dinar', TRY: 'Türk lirası', TMT: 'Manat', UGX: 'Şilin', UAH: 'Grivna',
  AED: 'Dirhem', GBP: 'Sterlin', USD: 'Dolar', UYU: 'Peso', UZS: 'Som', VES: 'Bolivar',
  VND: 'Dong', XOF: 'CFA frangı', YER: 'Riyal', ZMW: 'Kvaça', ZWG: 'ZiG (altın)',
  MKD: 'Denar', BAM: 'Konvertibl marka'
}

/* ------------------------------------------------------------------ */
/* 4) Türkçe dil adları (ISO 639-1 / GeoNames dil kodu → ad)            */
/* ------------------------------------------------------------------ */

const LANGUAGE_TR = {
  aa: 'Afarca', af: 'Afrikanca', ak: 'Akanca', am: 'Amharca', ar: 'Arapça', az: 'Azerice',
  be: 'Belarusça', bem: 'Bemba', ber: 'Berberice', bg: 'Bulgarca', bho: 'Bhojpuri',
  bi: 'Bislama', bm: 'Bambaraca', bn: 'Bengalce', bs: 'Boşnakça', ca: 'Katalanca',
  cab: 'Garifuna', cmn: 'Çince (Mandarin)', cs: 'Çekçe', cy: 'Galce', da: 'Danca',
  de: 'Almanca', dv: 'Divehi', dz: 'Dzongka', ee: 'Ewece', el: 'Yunanca', en: 'İngilizce',
  es: 'İspanyolca', et: 'Estonca', eu: 'Baskça', fa: 'Farsça', fi: 'Fince', fj: 'Fijice',
  fr: 'Fransızca', frp: 'Arpitanca', fuc: 'Pularca', fy: 'Frizce', ga: 'İrlandaca',
  gd: 'İskoç Galcesi', gn: 'Guaranice', ha: 'Hausaca', he: 'İbranice', hi: 'Hintçe',
  hns: 'Sarnami Hintçesi', ho: 'Hiri Motu', hr: 'Hırvatça', ht: 'Haiti Kreyolü',
  hu: 'Macarca', hy: 'Ermenice', id: 'Endonezce', is: 'İzlandaca', it: 'İtalyanca',
  ja: 'Japonca', ka: 'Gürcüce', kg: 'Kikongo', kk: 'Kazakça', km: 'Kmerce', ku: 'Kürtçe',
  ky: 'Kırgızca', lb: 'Lüksemburgca', lg: 'Luganda', lo: 'Laoca', lt: 'Litvanca',
  lv: 'Letonca', men: 'Mendece', mg: 'Malgaşça', mi: 'Maorice', mk: 'Makedonca',
  mn: 'Moğolca', mni: 'Manipuri', mnk: 'Mandinka', mos: 'Mossi', ms: 'Malayca',
  mt: 'Maltaca', mwl: 'Mirandaca', my: 'Burmaca', nb: 'Norveççe', ne: 'Nepalce',
  nl: 'Felemenkçe', no: 'Norveççe', nr: 'Güney Ndebele', nso: 'Kuzey Sotho',
  ny: 'Çevaca', pap: 'Papiamento', pl: 'Lehçe', ps: 'Peştuca', pt: 'Portekizce',
  qu: 'Keçuva', rm: 'Romanşça', rn: 'Kirundi', ro: 'Rumence', ru: 'Rusça', rw: 'Kinyarwanda',
  se: 'Kuzey Samice', sg: 'Sangoca', sh: 'Sırp-Hırvatça', si: 'Sinhalece', sk: 'Slovakça',
  sl: 'Slovence', sm: 'Samoaca', sn: 'Şonaca', so: 'Somalice', sq: 'Arnavutça',
  sr: 'Sırpça', ss: 'Siswati', st: 'Sesotho', sv: 'İsveççe', sw: 'Svahili', ta: 'Tamilce',
  te: 'Teluguca', tet: 'Tetumca', tg: 'Tacikçe', th: 'Tayca', tk: 'Türkmence', tl: 'Filipince',
  tn: 'Setsvana', to: 'Tongaca', tr: 'Türkçe', ts: 'Tsonga', tt: 'Tatarca', tvl: 'Tuvaluca',
  ug: 'Uygurca', uk: 'Ukraynaca', ur: 'Urduca', uz: 'Özbekçe', ve: 'Venda', vi: 'Vietnamca',
  wo: 'Wolofça', xh: 'Xhosa', yao: 'Yao', yue: 'Kantonca', zh: 'Çince', zu: 'Zuluca',
  diq: 'Zazaca', av: 'Avarca', ckb: 'Kürtçe (Sorani)', gil: 'Kiribatice', haw: 'Hawaii dili',
  la: 'Latince', niu: 'Niuece', smi: 'Sami', ty: 'Tahitice', wls: 'Wallis dili',
  fud: 'Futunaca', ko: 'Korece', ln: 'Lingalaca', ktu: 'Kituba', lua: 'Luba-Kasai',
  swc: 'Kongo Svahilicesi', ace: 'Açece', ban: 'Balice', bik: 'Bikolce',
  ceb: 'Sebuano', hil: 'Hiligaynon', ilo: 'Ilokano', pam: 'Pampanga',
  pag: 'Pangasinanca', war: 'Varayca', zdj: 'Komorca', kmb: 'Kimbundu',
  umb: 'Umbundu', kqn: 'Kaonde', lun: 'Lunda', lue: 'Luvale', nyk: 'Nyakyusa',
  suk: 'Sukuma', xsm: 'Kasemce', dyu: 'Diulaca', fuf: 'Pularca'
}

/* İngilizce dil adları (ISO 639-1 → ad) — EN modunda ekranda görünür */
const LANGUAGE_EN = {
  aa: 'Afar', af: 'Afrikaans', ak: 'Akan', am: 'Amharic', ar: 'Arabic', az: 'Azerbaijani',
  be: 'Belarusian', bem: 'Bemba', ber: 'Berber', bg: 'Bulgarian', bho: 'Bhojpuri',
  bm: 'Bambara', bn: 'Bengali', bs: 'Bosnian', ca: 'Catalan', cab: 'Garifuna',
  cmn: 'Mandarin Chinese', cs: 'Czech', cy: 'Welsh', da: 'Danish', de: 'German',
  dv: 'Dhivehi', dz: 'Dzongkha', ee: 'Ewe', el: 'Greek', en: 'English', es: 'Spanish',
  et: 'Estonian', eu: 'Basque', fa: 'Persian', fi: 'Finnish', fj: 'Fijian',
  fr: 'French', frp: 'Arpitan', fuc: 'Pulaar', fy: 'Frisian', ga: 'Irish', gd: 'Scottish Gaelic',
  gn: 'Guarani', ha: 'Hausa', he: 'Hebrew', hi: 'Hindi', hns: 'Sarnami Hindustani',
  ho: 'Hiri Motu', hr: 'Croatian', ht: 'Haitian Creole', hu: 'Hungarian', hy: 'Armenian',
  id: 'Indonesian', is: 'Icelandic', it: 'Italian', ja: 'Japanese', ka: 'Georgian',
  kg: 'Kikongo', kk: 'Kazakh', km: 'Khmer', ko: 'Korean', ku: 'Kurdish', ky: 'Kyrgyz',
  la: 'Latin', lb: 'Luxembourgish', lg: 'Luganda', ln: 'Lingala', lo: 'Lao',
  lt: 'Lithuanian', lv: 'Latvian', men: 'Mende', mg: 'Malagasy', mi: 'Maori',
  mk: 'Macedonian', mn: 'Mongolian', mni: 'Manipuri', mnk: 'Mandinka', mos: 'Mossi',
  ms: 'Malay', mt: 'Maltese', mwl: 'Mirandese', my: 'Burmese', nb: 'Norwegian',
  ne: 'Nepali', nl: 'Dutch', no: 'Norwegian', nr: 'Southern Ndebele', nso: 'Northern Sotho',
  ny: 'Chichewa', pap: 'Papiamento', pl: 'Polish', ps: 'Pashto', pt: 'Portuguese',
  qu: 'Quechua', rm: 'Romansh', rn: 'Kirundi', ro: 'Romanian', ru: 'Russian',
  rw: 'Kinyarwanda', se: 'Northern Sami', sg: 'Sango', sh: 'Serbo-Croatian',
  si: 'Sinhala', sk: 'Slovak', sl: 'Slovene', sm: 'Samoan', sn: 'Shona', so: 'Somali',
  sq: 'Albanian', sr: 'Serbian', ss: 'Swati', st: 'Sesotho', sv: 'Swedish',
  sw: 'Swahili', ta: 'Tamil', te: 'Telugu', tet: 'Tetum', tg: 'Tajik', th: 'Thai',
  tk: 'Turkmen', tl: 'Filipino', tn: 'Tswana', to: 'Tongan', tr: 'Turkish', ts: 'Tsonga',
  tt: 'Tatar', ug: 'Uyghur', uk: 'Ukrainian', ur: 'Urdu', uz: 'Uzbek', ve: 'Venda',
  vi: 'Vietnamese', wo: 'Wolof', xh: 'Xhosa', yao: 'Yao', yue: 'Cantonese',
  zh: 'Chinese', zu: 'Zulu', diq: 'Zaza', av: 'Avar', ckb: 'Kurdish (Sorani)',
  gil: 'Gilbertese', haw: 'Hawaiian', niu: 'Niuean', ty: 'Tahitian', wls: 'Wallisian',
  fud: 'Futunan', ktu: 'Kituba', lua: 'Luba-Kasai', swc: 'Congo Swahili',
  ln: 'Lingala', ace: 'Achinese', ban: 'Balinese', bik: 'Bikol', ceb: 'Cebuano',
  hil: 'Hiligaynon', ilo: 'Ilocano', pam: 'Pampanga', pag: 'Pangasinan',
  war: 'Waray', zdj: 'Comorian', nqo: 'N\'Ko', kmb: 'Kimbundu', umb: 'Umbundu',
  kqn: 'Kaonde', lun: 'Lunda', lue: 'Luvale', nyk: 'Nyakyusa', suk: 'Sukuma',
  ssw: 'Swati', tsn: 'Tswana', xsm: 'Kasem', dyu: 'Dyula', fuf: 'Pular',
  emi: 'Mussau', gil2: 'Gilbertese'
}

/* ------------------------------------------------------------------ */
/* 5) SIZINTI KÖKLERİ — ülke adından türeyen ek kökler                  */
/* ------------------------------------------------------------------ */

/**
 * İpucu metninde geçerse ülkeyi ele veren EK kökler (demonim/dil sıfatı/
 * başkent-yakın kök). Ülke adının kendisi (TR+EN) zaten otomatik denetlenir;
 * bu tablo adı birebir İÇERMEYEN türevleri yakalar:
 *   Hindistan → "Hintçe"/"Hint rupisi", Tayland → "Tayland bahtı"/"Tayca",
 *   Brezilya → "Brasilia", Cezayir → "Algiers", Butan → "Dzongka"…
 */
const LEAK_ROOTS_EXTRA = {
  tr: ['turk', 'turkiye'],
  de: ['alman', 'deutsch'],
  fr: ['fransiz', 'french'],
  it: ['italyan', 'italian'],
  gb: ['ingiliz', 'ingiltere', 'british', 'english', 'birlesik krallik'],
  es: ['ispanyol', 'spanish'],
  pt: ['portekiz', 'portuguese'],
  br: ['brezilya', 'brazil', 'brasil', 'brasilia'],
  jp: ['japon', 'japan', 'nippon'],
  cn: ['cin', 'china', 'mandarin'],
  ru: ['rus', 'russian'],
  nl: ['hollanda', 'felemenk', 'dutch'],
  gr: ['yunan', 'grek', 'helen', 'greek'],
  in: ['hint', 'india', 'bharat'],
  kr: ['kore', 'korea'],
  kp: ['kore', 'korea'],
  ir: ['iran', 'fars', 'persian'],
  th: ['tay', 'thai', 'siyam'],
  vn: ['vietnam'],
  id: ['endonez', 'indonesia'],
  my: ['malay', 'malaysia'],
  ph: ['filipin', 'philippine', 'tagalog'],
  kh: ['kmer', 'kamboc', 'cambodia'],
  la: ['lao', 'laos'],
  mm: ['burma', 'myanmar'],
  bt: ['dzongka', 'butan', 'bhutan'],
  mv: ['divehi', 'maldiv', 'maldives'],
  tl: ['tetum', 'timor'],
  bd: ['bengal', 'banglades'],
  lk: ['seylan', 'ceylon'],
  mn: ['mogol', 'mongol'],
  np: ['nepal'],
  fi: ['fin', 'suomi', 'finnish'],
  se: ['isvec', 'swedish'],
  no: ['norvec', 'norwegian'],
  dk: ['danimarka', 'danca', 'danish'],
  is: ['izlanda', 'iceland'],
  pl: ['leh', 'polonya', 'polish'],
  hu: ['macar', 'hungarian'],
  cz: ['cek', 'bohemya', 'czech'],
  sk: ['slovak'],
  si: ['sloven'],
  ro: ['rumen', 'romanya'],
  bg: ['bulgar'],
  rs: ['sirp', 'serb'],
  hr: ['hirvat', 'croat'],
  ba: ['bosnak', 'bosna'],
  al: ['arnavut', 'albanian'],
  mk: ['makedon', 'macedon'],
  me: ['karadag', 'montenegro'],
  ua: ['ukrayn', 'ukrainian'],
  by: ['belarus', 'beyaz rus'],
  ge: ['gurcu', 'georgian'],
  am: ['ermeni', 'armenian'],
  az: ['azeri', 'azerbaycan'],
  kz: ['kazak'],
  uz: ['ozbek'],
  tm: ['turkmen'],
  kg: ['kirgiz'],
  tj: ['tacik'],
  af: ['afgan'],
  pk: ['pakistan'],
  dz: ['ceza', 'algeria', 'algiers'],
  tn: ['tunus', 'tunisia', 'tunis'],
  ma: ['fas', 'morocco', 'marakes'],
  eg: ['misir', 'egypt'],
  sa: ['suudi', 'arabistan', 'saudi'],
  ng: ['nijerya', 'nigeria'],
  ne: ['nijer', 'niger'],
  so: ['somali'],
  mg: ['malgas', 'madagaskar', 'malagasy'],
  et: ['habes', 'etiyopya', 'ethiopia'],
  ke: ['kenya'],
  tz: ['tanzanya'],
  ug: ['uganda'],
  rw: ['ruanda', 'ruandaca'],
  bi: ['burundi', 'rundi'],
  bw: ['botsvana', 'tswana'],
  ls: ['lesotho', 'sotho'],
  sz: ['esvatini', 'swazi'],
  zw: ['zimbabve', 'zimbabwe'],
  zm: ['zambiya', 'zambia'],
  mz: ['mozambik', 'mozambique'],
  ao: ['angola'],
  cg: ['kongo', 'congo'],
  cf: ['orta afrika'],
  za: ['guney afrika', 'south africa'],
  nz: ['yeni zelanda', 'maori', 'zealand'],
  au: ['avustralya', 'australia'],
  mx: ['meksika', 'mexico'],
  gt: ['guatemala'],
  pa: ['panama'],
  kw: ['kuveyt', 'kuwait'],
  sg: ['singapur', 'singapore'],
  dj: ['cibuti', 'djibouti'],
  lu: ['luksemburg', 'luxembourg'],
  mc: ['monako', 'monaco'],
  sm: ['san marino'],
  ad: ['andorra'],
  st: ['sao tome', 'principe', 'prinsipe'],
  km: ['komor', 'comoros'],
  sc: ['seysel', 'seychelles'],
  mu: ['mauritius', 'morityus'],
  cv: ['cape verde', 'yesil burun', 'cabo verde'],
  gq: ['ekvator ginesi', 'equatorial guinea'],
  gn: ['gine', 'guinea'],
  sl: ['sierra leone'],
  do: ['dominik'],
  dm: ['dominika', 'dominica'],
  tt: ['trinidad', 'tobago'],
  ag: ['antigua', 'barbuda'],
  kn: ['kitts', 'nevis'],
  bs: ['bahama'],
  gy: ['guyana'],
  sr: ['surinam', 'suriname'],
  bo: ['bolivya', 'bolivia'],
  co: ['kolombiya', 'colombia'],
  cl: ['sili', 'chile'],
  ar: ['arjantin', 'argentina'],
  uy: ['uruguay'],
  py: ['paraguay'],
  pe: ['peru'],
  ec: ['ekvador', 'ecuador'],
  ve: ['venezuela'],
  cu: ['kuba', 'cuba'],
  jm: ['jamaika', 'jamaica'],
  ht: ['haiti'],
  ni: ['nikaragua', 'nicaragua'],
  hn: ['honduras'],
  sv: ['salvador'],
  cr: ['kosta rika', 'costa rica'],
  bz: ['belize'],
  mt: ['malta'],
  ie: ['irlanda', 'irish'],
  ch: ['isvicre', 'swiss'],
  at: ['avusturya', 'austria'],
  be: ['belcika', 'belgium'],
  ee: ['estonya', 'estonian'],
  lv: ['letonya', 'leton'],
  lt: ['litvanya', 'litvan'],
  md: ['moldova', 'moldov'],
  bn: ['brunei'],
  fj: ['fiji'],
  pg: ['papua'],
  mr: ['moritanya', 'mauritania'],
  ml: ['mali'],
  td: ['cad', 'chad'],
  bf: ['burkina'],
  ci: ['fildisi'],
  sn: ['senegal'],
  gm: ['gambiya', 'gambia'],
  gh: ['gana', 'ghana'],
  tg: ['togo'],
  bj: ['benin'],
  lr: ['liberya', 'liberia'],
  cm: ['kamerun', 'cameroon'],
  ga: ['gabon'],
  mw: ['malavi', 'malawi'],
  er: ['eritre', 'eritrea'],
  ss: ['guney sudan', 'south sudan'],
  sd: ['sudan'],
  ly: ['libya', 'libya'],
  om: ['umman', 'oman'],
  qa: ['katar', 'qatar'],
  bh: ['bahreyn', 'bahrain'],
  jo: ['urdun', 'jordan'],
  lb: ['lubnan', 'lebanon'],
  ye: ['yemen'],
  iq: ['irak', 'iraq'],
  sy: ['suriye', 'syria'],
  ae: ['emirlik'],
  il: ['israil', 'israil'],
  us: ['amerika', 'amerikan', 'united states', 'washington'],
  ca: ['kanada', 'canada'],
  li: ['lihtenstayn', 'liechtenstein'],
  mv: ['maldiv'],
  va: ['vatikan']
}

/**
 * GeoNames kaynak düzeltmeleri (editoryal, tarihli):
 *  - kz: Nur-Sultan adı Eylül 2022'de resmen ASTANA'ya döndü.
 *  - gq: "Ciudad de la Paz" planlanan yeni başkenttir; devlet kurumlarının
 *        bulunduğu fiilî başkent MALABO'dur (quiz cevabı olarak Malabo).
 */
const CORRECTIONS = {
  kz: { capitalEn: 'Astana' },
  gq: { capitalEn: 'Malabo' }
}

/* ------------------------------------------------------------------ */
/* Yardımcılar                                                          */
/* ------------------------------------------------------------------ */

/** Türkçe katlama: büyük/küçük harf + diakritik duyarsız (leakCheck.foldTr ile aynı) */
function foldTr(text) {
  return String(text ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function parseGeonames(text) {
  const out = {}
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const f = line.replace(/\r$/, '').split('\t')
    if (f.length < 18) continue
    out[f[0].toLowerCase()] = {
      iso2: f[0].toLowerCase(),
      iso3: f[1],
      nameEn: f[4],
      capitalEn: f[5],
      areaKm2: Number(f[6]) || 0,
      continent: f[8],
      tld: f[9],
      currencyCode: f[10],
      currencyEn: f[11],
      phone: f[12],
      languages: f[15].split(',').map((s) => s.trim()).filter(Boolean),
      neighbours: f[17].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    }
  }
  return out
}

function parsePopulationCsv(text) {
  const out = {}
  const lines = text.split(/\r?\n/).filter(Boolean)
  for (const line of lines.slice(1)) {
    const [code, year, value] = line.split(',')
    if (!code || !value) continue
    out[code.toUpperCase()] = { year: Number(year), value: Number(value) }
  }
  return out
}

/* ---- bayrak renkleri: paketteki PNG'lerden YEREL ölçüm ---- */

const COLOR_BUCKETS = [
  // v <= 0.16 → doygunluğa bakılmadan siyah (bayrak siyahı #000001 olabilir)
  { tr: 'siyah', en: 'black', test: (h, s, v) => v <= 0.16 },
  { tr: 'beyaz', en: 'white', test: (h, s, v) => v > 0.86 && s < 0.14 },
  { tr: 'gri', en: 'grey', test: (h, s, v) => s < 0.14 },
  { tr: 'kahverengi', en: 'brown', test: (h, s, v) => h < 45 && s >= 0.35 && v < 0.45 },
  // koyu bordo (örn. Katar #8D1B3D) h≈342 olsa da KIRMIZIDIR (v <= 0.6)
  { tr: 'kırmızı', en: 'red', test: (h, s, v) => h < 12 || h >= 345 || (h >= 330 && v <= 0.6) },
  { tr: 'turuncu', en: 'orange', test: (h, s, v) => h >= 12 && h < 38 },
  { tr: 'sarı', en: 'yellow', test: (h, s, v) => h >= 38 && h < 68 },
  { tr: 'yeşil', en: 'green', test: (h, s, v) => h >= 68 && h < 170 },
  { tr: 'turkuaz', en: 'light blue', test: (h, s, v) => h >= 170 && h < 196 },
  { tr: 'mavi', en: 'blue', test: (h, s, v) => h >= 196 && h < 258 },
  { tr: 'lacivert', en: 'navy', test: (h, s, v) => h >= 258 && h < 275 },
  { tr: 'mor', en: 'purple', test: (h, s, v) => h >= 275 && h < 315 },
  { tr: 'pembe', en: 'pink', test: (h, s, v) => h >= 315 && h < 345 && v > 0.6 }
]

function toHsv(r, g, b) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  const s = max === 0 ? 0 : d / max
  return { h, s, v: max }
}

function classify(r, g, b) {
  const { h, s, v } = toHsv(r, g, b)
  for (const bucket of COLOR_BUCKETS) {
    if (bucket.test(h, s, v)) return bucket
  }
  return COLOR_BUCKETS[COLOR_BUCKETS.length - 1]
}

/** Bir bayrak PNG'sinin baskın renkleri (kapsam ≥ %6, en çok 4 renk) */
function flagColors(file) {
  const png = PNG.sync.read(Buffer.isBuffer(file) ? file : Buffer.from(file))
  const counts = new Map()
  let total = 0
  const step = Math.max(1, Math.floor(png.width / 240))
  for (let y = 0; y < png.height; y += step) {
    for (let x = 0; x < png.width; x += step) {
      const i = (png.width * y + x) << 2
      const a = png.data[i + 3] ?? 255
      if (a < 40) continue // saydam piksel (bayrakta yok)
      const bucket = classify(png.data[i], png.data[i + 1], png.data[i + 2])
      counts.set(bucket.tr, (counts.get(bucket.tr) ?? 0) + 1)
      total++
    }
  }
  if (!total) return { tr: [], en: [] }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const keep = sorted.filter(([, n]) => n / total >= 0.06).slice(0, 4)
  const tr = keep.map(([name]) => name)
  const en = keep.map(([name]) => COLOR_BUCKETS.find((b) => b.tr === name)?.en ?? name)
  return { tr, en }
}

/* ------------------------------------------------------------------ */
/* Ana akış                                                             */
/* ------------------------------------------------------------------ */

async function loadCatalog() {
  const src = await readFile(join(ROOT, 'src/shared/flags.ts'), 'utf8')
  const out = []
  const re = /\{ code: '([a-z]{2})', country: '([^']+)', countryEn: '([^']+)'/g
  let m
  while ((m = re.exec(src)) !== null) out.push({ code: m[1], country: m[2], countryEn: m[3] })
  return out
}

async function main() {
  const catalog = await loadCatalog()
  const gn = parseGeonames(await readFile(GEONAMES, 'utf8'))
  const pop = parsePopulationCsv(await readFile(WB_POP, 'utf8'))

  const rows = []
  const problems = []
  for (const entry of catalog) {
    const raw = gn[entry.code]
    if (!raw) {
      problems.push(`${entry.code}: GeoNames kaydı yok`)
      continue
    }
    const popRow = pop[raw.iso3.toUpperCase()]
    if (!popRow) problems.push(`${entry.code}: nüfus kaydı yok (${raw.iso3})`)
    const corr = CORRECTIONS[entry.code] ?? {}
    const capitalEn = corr.capitalEn ?? raw.capitalEn
    const capitalTr = CAPITAL_TR[entry.code] ?? capitalEn
    const region = REGION_BY_CODE[entry.code]
    const currencyTr = CURRENCY_TR[raw.currencyCode] ?? raw.currencyEn
    const langCodes = raw.languages.map((l) => l.split('-')[0]).filter(Boolean)
    const langTr = LANGUAGE_TR[langCodes[0]] ?? ''
    if (!langTr) problems.push(`${entry.code}: dil adı yok (${langCodes[0]})`)
    const colors = flagColors(await readFile(join(FLAGS_DIR, `${entry.code}.png`)))
    const phone = String(raw.phone || '')
      .split(' and ')[0]
      .trim()
      .replace(/^\+/, '')
      .replace(/-/g, ' ')

    rows.push({
      code: entry.code,
      iso3: raw.iso3,
      continentTr: CONTINENT_TR[raw.continent] ?? raw.continent,
      continentEn: CONTINENT_EN[raw.continent] ?? raw.continent,
      regionTr: region ? REGIONS[region].tr : '',
      regionEn: region ? REGIONS[region].en : '',
      capitalTr,
      capitalEn,
      population: popRow ? popRow.value : 0,
      populationYear: popRow ? popRow.year : POPULATION_YEAR,
      areaKm2: raw.areaKm2,
      currencyTr,
      currencyEn: raw.currencyEn,
      currencyCode: raw.currencyCode,
      languageTr: langTr,
      languageEn: LANGUAGE_EN[langCodes[0]] ?? langTr,
      languageCode: langCodes[0] ?? '',
      callingCode: phone,
      tld: raw.tld,
      neighbours: raw.neighbours.length,
      flagColorsTr: colors.tr,
      flagColorsEn: colors.en,
      leakRoots: [...new Set([...foldTr(entry.country).split(' '), ...foldTr(entry.countryEn).split(' '), ...(LEAK_ROOTS_EXTRA[entry.code] ?? [])].filter((r) => r.length >= 3))]
    })
  }

  // bölge tek ülkeli olamaz: en az iki katalog ülkesi paylaşmalı
  const regionCount = new Map()
  for (const r of rows) if (r.regionTr) regionCount.set(r.regionTr, (regionCount.get(r.regionTr) ?? 0) + 1)
  for (const r of rows) {
    if (r.regionTr && (regionCount.get(r.regionTr) ?? 0) < 2) {
      problems.push(`${r.code}: bölge tek ülkelik (${r.regionTr}) → bölge silindi`)
      r.regionTr = ''
      r.regionEn = ''
    }
  }

  const ts = `/**
 * v1.5.4 — ÜLKEYİ BİL: ÇEVRIMDIŞI ÜLKE BİLGİLERİ (ÜRETİLMİŞ DOSYA).
 *
 * BU DOSYAYI ELLE DÜZENLEMEYİN. Üreteç: node scripts/country-facts/build.mjs
 *
 * Kaynaklar ve lisanslar (ayrıntılar: assets/data/COUNTRY-FACTS-LICENSE.txt):
 *   • GeoNames countryInfo — CC BY 4.0 (başkent, yüzölçümü, kıta, TLD,
 *     para birimi, telefon kodu, dil, kara komşuları)
 *   • Dünya Bankası WDI, SP.POP.TOTL — nüfus (paket PDDL 1.0 / veri CC BY 4.0),
 *     veri yılı ${POPULATION_YEAR} (ortayıl tahmini)
 *   • Bayrak renkleri: paketteki MIT lisanslı flag-icons görsellerinden
 *     yerel ölçümle türetilmiştir (üçüncü taraf veri YOK)
 *   • Türkçe adlandırma (başkent/para/dil/kıta/bölge) uygulamanın kendi
 *     editoryal çevirisidir.
 *
 * Kaynakların depoya alınma tarihi: ${RETRIEVED}
 * Çalışma zamanında İNTERNET YOKTUR, API çağrısı YOKTUR, maliyet ₺0.
 * Sayısal veriler asla yapay zekâ tarafından ÜRETİLMEZ: tümü bu tablodan.
 */
import type { CountryFact } from './countryFacts'

/** Nüfus verisinin yılı (Dünya Bankası WDI ortayıl tahmini) */
export const FACTS_POPULATION_YEAR = ${POPULATION_YEAR}

/** Kaynak verilerin depoya alınma tarihi */
export const FACTS_RETRIEVED = '${RETRIEVED}'

/** Kaynak/lisans özeti (uygulama içinden de gösterilir) */
export const FACTS_LICENSE_SHORT =
  'GeoNames countryInfo (CC BY 4.0) + Dünya Bankası WDI nüfus ${POPULATION_YEAR} (PDDL/CC BY 4.0) + flag-icons (MIT) bayrak renkleri'

export const COUNTRY_FACTS_DATA: Record<string, CountryFact> = ${JSON.stringify(
    Object.fromEntries(rows.map((r) => [r.code, r])),
    null,
    1
  ).replace(/\n\s*/g, '\n  ')}
`
  await mkdir(dirname(OUT_TS), { recursive: true })
  await writeFile(OUT_TS, ts, 'utf8')

  console.log(`✓ ${rows.length} ülke → src/shared/countryFactsData.ts`)
  if (problems.length) {
    console.log(`! ${problems.length} not:`)
    for (const p of problems.slice(0, 40)) console.log('   -', p)
  }
  // sızıntı denetimi: üretilen kök sayıları
  const noRoots = rows.filter((r) => r.leakRoots.length === 0)
  if (noRoots.length) console.log('! köksüz ülkeler:', noRoots.map((r) => r.code).join(','))
}

await main()
