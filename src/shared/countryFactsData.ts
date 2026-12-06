/**
 * v1.5.4 — ÜLKEYİ BİL: ÇEVRIMDIŞI ÜLKE BİLGİLERİ (ÜRETİLMİŞ DOSYA).
 *
 * BU DOSYAYI ELLE DÜZENLEMEYİN. Üreteç: node scripts/country-facts/build.mjs
 *
 * Kaynaklar ve lisanslar (ayrıntılar: assets/data/COUNTRY-FACTS-LICENSE.txt):
 *   • GeoNames countryInfo — CC BY 4.0 (başkent, yüzölçümü, kıta, TLD,
 *     para birimi, telefon kodu, dil, kara komşuları)
 *   • Dünya Bankası WDI, SP.POP.TOTL — nüfus (paket PDDL 1.0 / veri CC BY 4.0),
 *     veri yılı 2025 (ortayıl tahmini)
 *   • Bayrak renkleri: paketteki MIT lisanslı flag-icons görsellerinden
 *     yerel ölçümle türetilmiştir (üçüncü taraf veri YOK)
 *   • Türkçe adlandırma (başkent/para/dil/kıta/bölge) uygulamanın kendi
 *     editoryal çevirisidir.
 *
 * Kaynakların depoya alınma tarihi: 2026-11-28
 * Çalışma zamanında İNTERNET YOKTUR, API çağrısı YOKTUR, maliyet ₺0.
 * Sayısal veriler asla yapay zekâ tarafından ÜRETİLMEZ: tümü bu tablodan.
 */
import type { CountryFact } from './countryFacts'

/** Nüfus verisinin yılı (Dünya Bankası WDI ortayıl tahmini) */
export const FACTS_POPULATION_YEAR = 2025

/** Kaynak verilerin depoya alınma tarihi */
export const FACTS_RETRIEVED = '2026-11-28'

/** Kaynak/lisans özeti (uygulama içinden de gösterilir) */
export const FACTS_LICENSE_SHORT =
  'GeoNames countryInfo (CC BY 4.0) + Dünya Bankası WDI nüfus 2025 (PDDL/CC BY 4.0) + flag-icons (MIT) bayrak renkleri'

export const COUNTRY_FACTS_DATA: Record<string, CountryFact> = {
  "tr": {
  "code": "tr",
  "iso3": "TUR",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Ankara",
  "capitalEn": "Ankara",
  "population": 85878556,
  "populationYear": 2025,
  "areaKm2": 780580,
  "currencyTr": "Türk lirası",
  "currencyEn": "Lira",
  "currencyCode": "TRY",
  "languageTr": "Türkçe",
  "languageEn": "Turkish",
  "languageCode": "tr",
  "callingCode": "90",
  "tld": ".tr",
  "neighbours": 8,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "turkiye",
  "turkey",
  "turk"
  ]
  },
  "us": {
  "code": "us",
  "iso3": "USA",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Kuzey Amerika",
  "regionEn": "Northern America",
  "capitalTr": "Washington",
  "capitalEn": "Washington",
  "population": 341784857,
  "populationYear": 2025,
  "areaKm2": 9629091,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "USD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1",
  "tld": ".us",
  "neighbours": 3,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "blue"
  ],
  "leakRoots": [
  "abd",
  "united",
  "states",
  "amerika",
  "amerikan",
  "united states",
  "washington"
  ]
  },
  "de": {
  "code": "de",
  "iso3": "DEU",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Berlin",
  "capitalEn": "Berlin",
  "population": 83491249,
  "populationYear": 2025,
  "areaKm2": 357021,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Almanca",
  "languageEn": "German",
  "languageCode": "de",
  "callingCode": "49",
  "tld": ".de",
  "neighbours": 9,
  "flagColorsTr": [
  "siyah",
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "black",
  "red",
  "yellow"
  ],
  "leakRoots": [
  "almanya",
  "germany",
  "alman",
  "deutsch"
  ]
  },
  "fr": {
  "code": "fr",
  "iso3": "FRA",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Paris",
  "capitalEn": "Paris",
  "population": 68720337,
  "populationYear": 2025,
  "areaKm2": 547030,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "33",
  "tld": ".fr",
  "neighbours": 8,
  "flagColorsTr": [
  "mavi",
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "white",
  "red"
  ],
  "leakRoots": [
  "fransa",
  "france",
  "fransiz",
  "french"
  ]
  },
  "it": {
  "code": "it",
  "iso3": "ITA",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Roma",
  "capitalEn": "Rome",
  "population": 58915656,
  "populationYear": 2025,
  "areaKm2": 301230,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "İtalyanca",
  "languageEn": "Italian",
  "languageCode": "it",
  "callingCode": "39",
  "tld": ".it",
  "neighbours": 6,
  "flagColorsTr": [
  "yeşil",
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "white",
  "red"
  ],
  "leakRoots": [
  "italya",
  "italy",
  "italyan",
  "italian"
  ]
  },
  "gb": {
  "code": "gb",
  "iso3": "GBR",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Londra",
  "capitalEn": "London",
  "population": 69487000,
  "populationYear": 2025,
  "areaKm2": 244820,
  "currencyTr": "Sterlin",
  "currencyEn": "Pound",
  "currencyCode": "GBP",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "44",
  "tld": ".uk",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "birlesik",
  "krallik",
  "united",
  "kingdom",
  "ingiliz",
  "ingiltere",
  "british",
  "english",
  "birlesik krallik"
  ]
  },
  "es": {
  "code": "es",
  "iso3": "ESP",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Madrid",
  "capitalEn": "Madrid",
  "population": 49355143,
  "populationYear": 2025,
  "areaKm2": 504782,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "34",
  "tld": ".es",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "yellow"
  ],
  "leakRoots": [
  "ispanya",
  "spain",
  "ispanyol",
  "spanish"
  ]
  },
  "br": {
  "code": "br",
  "iso3": "BRA",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Brasilia",
  "capitalEn": "Brasilia",
  "population": 212812405,
  "populationYear": 2025,
  "areaKm2": 8511965,
  "currencyTr": "Real",
  "currencyEn": "Real",
  "currencyCode": "BRL",
  "languageTr": "Portekizce",
  "languageEn": "Portuguese",
  "languageCode": "pt",
  "callingCode": "55",
  "tld": ".br",
  "neighbours": 10,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "mavi"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "blue"
  ],
  "leakRoots": [
  "brezilya",
  "brazil",
  "brasil",
  "brasilia"
  ]
  },
  "jp": {
  "code": "jp",
  "iso3": "JPN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Doğu Asya",
  "regionEn": "Eastern Asia",
  "capitalTr": "Tokyo",
  "capitalEn": "Tokyo",
  "population": 123366734,
  "populationYear": 2025,
  "areaKm2": 377835,
  "currencyTr": "Yen",
  "currencyEn": "Yen",
  "currencyCode": "JPY",
  "languageTr": "Japonca",
  "languageEn": "Japanese",
  "languageCode": "ja",
  "callingCode": "81",
  "tld": ".jp",
  "neighbours": 0,
  "flagColorsTr": [
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "red"
  ],
  "leakRoots": [
  "japonya",
  "japan",
  "japon",
  "nippon"
  ]
  },
  "cn": {
  "code": "cn",
  "iso3": "CHN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Doğu Asya",
  "regionEn": "Eastern Asia",
  "capitalTr": "Pekin",
  "capitalEn": "Beijing",
  "population": 1406585000,
  "populationYear": 2025,
  "areaKm2": 9596960,
  "currencyTr": "Yuan",
  "currencyEn": "Yuan Renminbi",
  "currencyCode": "CNY",
  "languageTr": "Çince",
  "languageEn": "Chinese",
  "languageCode": "zh",
  "callingCode": "86",
  "tld": ".cn",
  "neighbours": 14,
  "flagColorsTr": [
  "kırmızı"
  ],
  "flagColorsEn": [
  "red"
  ],
  "leakRoots": [
  "cin",
  "china",
  "mandarin"
  ]
  },
  "ru": {
  "code": "ru",
  "iso3": "RUS",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Moskova",
  "capitalEn": "Moscow",
  "population": 143513328,
  "populationYear": 2025,
  "areaKm2": 17100000,
  "currencyTr": "Ruble",
  "currencyEn": "Ruble",
  "currencyCode": "RUB",
  "languageTr": "Rusça",
  "languageEn": "Russian",
  "languageCode": "ru",
  "callingCode": "7",
  "tld": ".ru",
  "neighbours": 14,
  "flagColorsTr": [
  "beyaz",
  "mavi",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "blue",
  "red"
  ],
  "leakRoots": [
  "rusya",
  "russia",
  "rus",
  "russian"
  ]
  },
  "nl": {
  "code": "nl",
  "iso3": "NLD",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Amsterdam",
  "capitalEn": "Amsterdam",
  "population": 18087633,
  "populationYear": 2025,
  "areaKm2": 41526,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Felemenkçe",
  "languageEn": "Dutch",
  "languageCode": "nl",
  "callingCode": "31",
  "tld": ".nl",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "hollanda",
  "netherlands",
  "felemenk",
  "dutch"
  ]
  },
  "gr": {
  "code": "gr",
  "iso3": "GRC",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Atina",
  "capitalEn": "Athens",
  "population": 10413962,
  "populationYear": 2025,
  "areaKm2": 131940,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Yunanca",
  "languageEn": "Greek",
  "languageCode": "el",
  "callingCode": "30",
  "tld": ".gr",
  "neighbours": 4,
  "flagColorsTr": [
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "white"
  ],
  "leakRoots": [
  "yunanistan",
  "greece",
  "yunan",
  "grek",
  "helen",
  "greek"
  ]
  },
  "ca": {
  "code": "ca",
  "iso3": "CAN",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Kuzey Amerika",
  "regionEn": "Northern America",
  "capitalTr": "Ottawa",
  "capitalEn": "Ottawa",
  "population": 41651653,
  "populationYear": 2025,
  "areaKm2": 9984670,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "CAD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1",
  "tld": ".ca",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "kanada",
  "canada"
  ]
  },
  "au": {
  "code": "au",
  "iso3": "AUS",
  "continentTr": "Okyanusya",
  "continentEn": "Oceania",
  "regionTr": "",
  "regionEn": "",
  "capitalTr": "Canberra",
  "capitalEn": "Canberra",
  "population": 27614411,
  "populationYear": 2025,
  "areaKm2": 7686850,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "AUD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "61",
  "tld": ".au",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "white",
  "red"
  ],
  "leakRoots": [
  "avustralya",
  "australia"
  ]
  },
  "mx": {
  "code": "mx",
  "iso3": "MEX",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "Meksika Şehri",
  "capitalEn": "Mexico City",
  "population": 131946900,
  "populationYear": 2025,
  "areaKm2": 1972550,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "MXN",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "52",
  "tld": ".mx",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "white"
  ],
  "leakRoots": [
  "meksika",
  "mexico"
  ]
  },
  "ar": {
  "code": "ar",
  "iso3": "ARG",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Buenos Aires",
  "capitalEn": "Buenos Aires",
  "population": 45851378,
  "populationYear": 2025,
  "areaKm2": 2766890,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "ARS",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "54",
  "tld": ".ar",
  "neighbours": 5,
  "flagColorsTr": [
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "white"
  ],
  "leakRoots": [
  "arjantin",
  "argentina"
  ]
  },
  "pt": {
  "code": "pt",
  "iso3": "PRT",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Lizbon",
  "capitalEn": "Lisbon",
  "population": 10804871,
  "populationYear": 2025,
  "areaKm2": 92391,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Portekizce",
  "languageEn": "Portuguese",
  "languageCode": "pt",
  "callingCode": "351",
  "tld": ".pt",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "green"
  ],
  "leakRoots": [
  "portekiz",
  "portugal",
  "portuguese"
  ]
  },
  "pl": {
  "code": "pl",
  "iso3": "POL",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Varşova",
  "capitalEn": "Warsaw",
  "population": 36435861,
  "populationYear": 2025,
  "areaKm2": 312685,
  "currencyTr": "Zloti",
  "currencyEn": "Zloty",
  "currencyCode": "PLN",
  "languageTr": "Lehçe",
  "languageEn": "Polish",
  "languageCode": "pl",
  "callingCode": "48",
  "tld": ".pl",
  "neighbours": 7,
  "flagColorsTr": [
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "red"
  ],
  "leakRoots": [
  "polonya",
  "poland",
  "leh",
  "polish"
  ]
  },
  "se": {
  "code": "se",
  "iso3": "SWE",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Stockholm",
  "capitalEn": "Stockholm",
  "population": 10596620,
  "populationYear": 2025,
  "areaKm2": 449964,
  "currencyTr": "Kron",
  "currencyEn": "Krona",
  "currencyCode": "SEK",
  "languageTr": "İsveççe",
  "languageEn": "Swedish",
  "languageCode": "sv",
  "callingCode": "46",
  "tld": ".se",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "isvec",
  "sweden",
  "swedish"
  ]
  },
  "no": {
  "code": "no",
  "iso3": "NOR",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Oslo",
  "capitalEn": "Oslo",
  "population": 5610870,
  "populationYear": 2025,
  "areaKm2": 324220,
  "currencyTr": "Kron",
  "currencyEn": "Krone",
  "currencyCode": "NOK",
  "languageTr": "Norveççe",
  "languageEn": "Norwegian",
  "languageCode": "no",
  "callingCode": "47",
  "tld": ".no",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "norvec",
  "norway",
  "norwegian"
  ]
  },
  "dk": {
  "code": "dk",
  "iso3": "DNK",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Kopenhag",
  "capitalEn": "Copenhagen",
  "population": 6009169,
  "populationYear": 2025,
  "areaKm2": 43094,
  "currencyTr": "Kron",
  "currencyEn": "Krone",
  "currencyCode": "DKK",
  "languageTr": "Danca",
  "languageEn": "Danish",
  "languageCode": "da",
  "callingCode": "45",
  "tld": ".dk",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "danimarka",
  "denmark",
  "danca",
  "danish"
  ]
  },
  "fi": {
  "code": "fi",
  "iso3": "FIN",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Helsinki",
  "capitalEn": "Helsinki",
  "population": 5646436,
  "populationYear": 2025,
  "areaKm2": 337030,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Fince",
  "languageEn": "Finnish",
  "languageCode": "fi",
  "callingCode": "358",
  "tld": ".fi",
  "neighbours": 3,
  "flagColorsTr": [
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "white",
  "blue"
  ],
  "leakRoots": [
  "finlandiya",
  "finland",
  "fin",
  "suomi",
  "finnish"
  ]
  },
  "ch": {
  "code": "ch",
  "iso3": "CHE",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Bern",
  "capitalEn": "Bern",
  "population": 9092436,
  "populationYear": 2025,
  "areaKm2": 41290,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "CHF",
  "languageTr": "Almanca",
  "languageEn": "German",
  "languageCode": "de",
  "callingCode": "41",
  "tld": ".ch",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "isvicre",
  "switzerland",
  "swiss"
  ]
  },
  "at": {
  "code": "at",
  "iso3": "AUT",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Viyana",
  "capitalEn": "Vienna",
  "population": 9208163,
  "populationYear": 2025,
  "areaKm2": 83858,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Almanca",
  "languageEn": "German",
  "languageCode": "de",
  "callingCode": "43",
  "tld": ".at",
  "neighbours": 8,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "avusturya",
  "austria"
  ]
  },
  "be": {
  "code": "be",
  "iso3": "BEL",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Brüksel",
  "capitalEn": "Brussels",
  "population": 11941781,
  "populationYear": 2025,
  "areaKm2": 30510,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Felemenkçe",
  "languageEn": "Dutch",
  "languageCode": "nl",
  "callingCode": "32",
  "tld": ".be",
  "neighbours": 4,
  "flagColorsTr": [
  "siyah",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "black",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "belcika",
  "belgium"
  ]
  },
  "eg": {
  "code": "eg",
  "iso3": "EGY",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Kuzey Afrika",
  "regionEn": "Northern Africa",
  "capitalTr": "Kahire",
  "capitalEn": "Cairo",
  "population": 118365995,
  "populationYear": 2025,
  "areaKm2": 1001450,
  "currencyTr": "Lira",
  "currencyEn": "Pound",
  "currencyCode": "EGP",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "20",
  "tld": ".eg",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "white"
  ],
  "leakRoots": [
  "misir",
  "egypt"
  ]
  },
  "sa": {
  "code": "sa",
  "iso3": "SAU",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Riyad",
  "capitalEn": "Riyadh",
  "population": 36973555,
  "populationYear": 2025,
  "areaKm2": 1960582,
  "currencyTr": "Riyal",
  "currencyEn": "Rial",
  "currencyCode": "SAR",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "966",
  "tld": ".sa",
  "neighbours": 7,
  "flagColorsTr": [
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "white"
  ],
  "leakRoots": [
  "suudi",
  "arabistan",
  "saudi",
  "arabia"
  ]
  },
  "in": {
  "code": "in",
  "iso3": "IND",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Yeni Delhi",
  "capitalEn": "New Delhi",
  "population": 1463865525,
  "populationYear": 2025,
  "areaKm2": 3287590,
  "currencyTr": "Rupi",
  "currencyEn": "Rupee",
  "currencyCode": "INR",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "91",
  "tld": ".in",
  "neighbours": 6,
  "flagColorsTr": [
  "turuncu",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "orange",
  "green",
  "white"
  ],
  "leakRoots": [
  "hindistan",
  "india",
  "hint",
  "bharat"
  ]
  },
  "kr": {
  "code": "kr",
  "iso3": "KOR",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Doğu Asya",
  "regionEn": "Eastern Asia",
  "capitalTr": "Seul",
  "capitalEn": "Seoul",
  "population": 51684564,
  "populationYear": 2025,
  "areaKm2": 98480,
  "currencyTr": "Won",
  "currencyEn": "Won",
  "currencyCode": "KRW",
  "languageTr": "Korece",
  "languageEn": "Korean",
  "languageCode": "ko",
  "callingCode": "82",
  "tld": ".kr",
  "neighbours": 1,
  "flagColorsTr": [
  "beyaz",
  "siyah",
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "white",
  "black",
  "red",
  "blue"
  ],
  "leakRoots": [
  "guney",
  "kore",
  "south",
  "korea"
  ]
  },
  "kp": {
  "code": "kp",
  "iso3": "PRK",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Doğu Asya",
  "regionEn": "Eastern Asia",
  "capitalTr": "Pyongyang",
  "capitalEn": "Pyongyang",
  "population": 26571036,
  "populationYear": 2025,
  "areaKm2": 120540,
  "currencyTr": "Won",
  "currencyEn": "Won",
  "currencyCode": "KPW",
  "languageTr": "Korece",
  "languageEn": "Korean",
  "languageCode": "ko",
  "callingCode": "850",
  "tld": ".kp",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "kuzey",
  "kore",
  "north",
  "korea"
  ]
  },
  "ir": {
  "code": "ir",
  "iso3": "IRN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Tahran",
  "capitalEn": "Tehran",
  "population": 92417681,
  "populationYear": 2025,
  "areaKm2": 1648000,
  "currencyTr": "Riyal",
  "currencyEn": "Rial",
  "currencyCode": "IRR",
  "languageTr": "Farsça",
  "languageEn": "Persian",
  "languageCode": "fa",
  "callingCode": "98",
  "tld": ".ir",
  "neighbours": 7,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "green"
  ],
  "leakRoots": [
  "iran",
  "fars",
  "persian"
  ]
  },
  "iq": {
  "code": "iq",
  "iso3": "IRQ",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Bağdat",
  "capitalEn": "Baghdad",
  "population": 47020774,
  "populationYear": 2025,
  "areaKm2": 437072,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "IQD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "964",
  "tld": ".iq",
  "neighbours": 6,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "white"
  ],
  "leakRoots": [
  "irak",
  "iraq"
  ]
  },
  "sy": {
  "code": "sy",
  "iso3": "SYR",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Şam",
  "capitalEn": "Damascus",
  "population": 25620427,
  "populationYear": 2025,
  "areaKm2": 185180,
  "currencyTr": "Lira",
  "currencyEn": "Pound",
  "currencyCode": "SYP",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "963",
  "tld": ".sy",
  "neighbours": 5,
  "flagColorsTr": [
  "yeşil",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "black",
  "white"
  ],
  "leakRoots": [
  "suriye",
  "syria"
  ]
  },
  "ye": {
  "code": "ye",
  "iso3": "YEM",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Sana",
  "capitalEn": "Sanaa",
  "population": 41773878,
  "populationYear": 2025,
  "areaKm2": 527970,
  "currencyTr": "Riyal",
  "currencyEn": "Rial",
  "currencyCode": "YER",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "967",
  "tld": ".ye",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "siyah"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "black"
  ],
  "leakRoots": [
  "yemen"
  ]
  },
  "ua": {
  "code": "ua",
  "iso3": "UKR",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Kiev",
  "capitalEn": "Kyiv",
  "population": 38980376,
  "populationYear": 2025,
  "areaKm2": 603700,
  "currencyTr": "Grivna",
  "currencyEn": "Hryvnia",
  "currencyCode": "UAH",
  "languageTr": "Ukraynaca",
  "languageEn": "Ukrainian",
  "languageCode": "uk",
  "callingCode": "380",
  "tld": ".ua",
  "neighbours": 7,
  "flagColorsTr": [
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "ukrayna",
  "ukraine",
  "ukrayn",
  "ukrainian"
  ]
  },
  "vn": {
  "code": "vn",
  "iso3": "VNM",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Hanoi",
  "capitalEn": "Hanoi",
  "population": 101598527,
  "populationYear": 2025,
  "areaKm2": 329560,
  "currencyTr": "Dong",
  "currencyEn": "Dong",
  "currencyCode": "VND",
  "languageTr": "Vietnamca",
  "languageEn": "Vietnamese",
  "languageCode": "vi",
  "callingCode": "84",
  "tld": ".vn",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "yellow"
  ],
  "leakRoots": [
  "vietnam"
  ]
  },
  "ie": {
  "code": "ie",
  "iso3": "IRL",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Dublin",
  "capitalEn": "Dublin",
  "population": 5484367,
  "populationYear": 2025,
  "areaKm2": 70280,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "353",
  "tld": ".ie",
  "neighbours": 1,
  "flagColorsTr": [
  "yeşil",
  "beyaz",
  "turuncu"
  ],
  "flagColorsEn": [
  "green",
  "white",
  "orange"
  ],
  "leakRoots": [
  "irlanda",
  "ireland",
  "irish"
  ]
  },
  "is": {
  "code": "is",
  "iso3": "ISL",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Reykjavik",
  "capitalEn": "Reykjavik",
  "population": 392404,
  "populationYear": 2025,
  "areaKm2": 103000,
  "currencyTr": "Kron",
  "currencyEn": "Krona",
  "currencyCode": "ISK",
  "languageTr": "İzlandaca",
  "languageEn": "Icelandic",
  "languageCode": "is",
  "callingCode": "354",
  "tld": ".is",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "izlanda",
  "iceland"
  ]
  },
  "cz": {
  "code": "cz",
  "iso3": "CZE",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Prag",
  "capitalEn": "Prague",
  "population": 10886878,
  "populationYear": 2025,
  "areaKm2": 78866,
  "currencyTr": "Koruna",
  "currencyEn": "Koruna",
  "currencyCode": "CZK",
  "languageTr": "Çekçe",
  "languageEn": "Czech",
  "languageCode": "cs",
  "callingCode": "420",
  "tld": ".cz",
  "neighbours": 4,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "blue"
  ],
  "leakRoots": [
  "cekya",
  "czechia",
  "cek",
  "bohemya",
  "czech"
  ]
  },
  "hu": {
  "code": "hu",
  "iso3": "HUN",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Budapeşte",
  "capitalEn": "Budapest",
  "population": 9514251,
  "populationYear": 2025,
  "areaKm2": 93030,
  "currencyTr": "Forint",
  "currencyEn": "Forint",
  "currencyCode": "HUF",
  "languageTr": "Macarca",
  "languageEn": "Hungarian",
  "languageCode": "hu",
  "callingCode": "36",
  "tld": ".hu",
  "neighbours": 7,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "green"
  ],
  "leakRoots": [
  "macaristan",
  "hungary",
  "macar",
  "hungarian"
  ]
  },
  "ro": {
  "code": "ro",
  "iso3": "ROU",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Bükreş",
  "capitalEn": "Bucharest",
  "population": 19020271,
  "populationYear": 2025,
  "areaKm2": 237500,
  "currencyTr": "Leu",
  "currencyEn": "Leu",
  "currencyCode": "RON",
  "languageTr": "Rumence",
  "languageEn": "Romanian",
  "languageCode": "ro",
  "callingCode": "40",
  "tld": ".ro",
  "neighbours": 5,
  "flagColorsTr": [
  "mavi",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "romanya",
  "romania",
  "rumen"
  ]
  },
  "bg": {
  "code": "bg",
  "iso3": "BGR",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Sofya",
  "capitalEn": "Sofia",
  "population": 6433302,
  "populationYear": 2025,
  "areaKm2": 110910,
  "currencyTr": "Lev",
  "currencyEn": "Lev",
  "currencyCode": "BGN",
  "languageTr": "Bulgarca",
  "languageEn": "Bulgarian",
  "languageCode": "bg",
  "callingCode": "359",
  "tld": ".bg",
  "neighbours": 5,
  "flagColorsTr": [
  "beyaz",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "green",
  "red"
  ],
  "leakRoots": [
  "bulgaristan",
  "bulgaria",
  "bulgar"
  ]
  },
  "hr": {
  "code": "hr",
  "iso3": "HRV",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Zagreb",
  "capitalEn": "Zagreb",
  "population": 3876200,
  "populationYear": 2025,
  "areaKm2": 56542,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Hırvatça",
  "languageEn": "Croatian",
  "languageCode": "hr",
  "callingCode": "385",
  "tld": ".hr",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "hirvatistan",
  "croatia",
  "hirvat",
  "croat"
  ]
  },
  "rs": {
  "code": "rs",
  "iso3": "SRB",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Belgrad",
  "capitalEn": "Belgrade",
  "population": 6549143,
  "populationYear": 2025,
  "areaKm2": 88361,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "RSD",
  "languageTr": "Sırpça",
  "languageEn": "Serbian",
  "languageCode": "sr",
  "callingCode": "381",
  "tld": ".rs",
  "neighbours": 9,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "blue"
  ],
  "leakRoots": [
  "sirbistan",
  "serbia",
  "sirp",
  "serb"
  ]
  },
  "si": {
  "code": "si",
  "iso3": "SVN",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Lübliyana",
  "capitalEn": "Ljubljana",
  "population": 2130986,
  "populationYear": 2025,
  "areaKm2": 20273,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Slovence",
  "languageEn": "Slovene",
  "languageCode": "sl",
  "callingCode": "386",
  "tld": ".si",
  "neighbours": 4,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "slovenya",
  "slovenia",
  "sloven"
  ]
  },
  "sk": {
  "code": "sk",
  "iso3": "SVK",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Bratislava",
  "capitalEn": "Bratislava",
  "population": 5413813,
  "populationYear": 2025,
  "areaKm2": 48845,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Slovakça",
  "languageEn": "Slovak",
  "languageCode": "sk",
  "callingCode": "421",
  "tld": ".sk",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "slovakya",
  "slovakia",
  "slovak"
  ]
  },
  "ba": {
  "code": "ba",
  "iso3": "BIH",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Saraybosna",
  "capitalEn": "Sarajevo",
  "population": 3140095,
  "populationYear": 2025,
  "areaKm2": 51129,
  "currencyTr": "Konvertibl marka",
  "currencyEn": "Marka",
  "currencyCode": "BAM",
  "languageTr": "Boşnakça",
  "languageEn": "Bosnian",
  "languageCode": "bs",
  "callingCode": "387",
  "tld": ".ba",
  "neighbours": 3,
  "flagColorsTr": [
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "bosna",
  "hersek",
  "bosnia",
  "and",
  "herzegovina",
  "bosnak"
  ]
  },
  "al": {
  "code": "al",
  "iso3": "ALB",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Tiran",
  "capitalEn": "Tirana",
  "population": 2349580,
  "populationYear": 2025,
  "areaKm2": 28748,
  "currencyTr": "Lek",
  "currencyEn": "Lek",
  "currencyCode": "ALL",
  "languageTr": "Arnavutça",
  "languageEn": "Albanian",
  "languageCode": "sq",
  "callingCode": "355",
  "tld": ".al",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "siyah"
  ],
  "flagColorsEn": [
  "red",
  "black"
  ],
  "leakRoots": [
  "arnavutluk",
  "albania",
  "arnavut",
  "albanian"
  ]
  },
  "mk": {
  "code": "mk",
  "iso3": "MKD",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Üsküp",
  "capitalEn": "Skopje",
  "population": 1820909,
  "populationYear": 2025,
  "areaKm2": 25333,
  "currencyTr": "Denar",
  "currencyEn": "Denar",
  "currencyCode": "MKD",
  "languageTr": "Makedonca",
  "languageEn": "Macedonian",
  "languageCode": "mk",
  "callingCode": "389",
  "tld": ".mk",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "yellow"
  ],
  "leakRoots": [
  "kuzey",
  "makedonya",
  "north",
  "macedonia",
  "makedon",
  "macedon"
  ]
  },
  "me": {
  "code": "me",
  "iso3": "MNE",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Podgoritsa",
  "capitalEn": "Podgorica",
  "population": 623129,
  "populationYear": 2025,
  "areaKm2": 14026,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Sırpça",
  "languageEn": "Serbian",
  "languageCode": "sr",
  "callingCode": "382",
  "tld": ".me",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "yellow"
  ],
  "leakRoots": [
  "karadag",
  "montenegro"
  ]
  },
  "lv": {
  "code": "lv",
  "iso3": "LVA",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Riga",
  "capitalEn": "Riga",
  "population": 1847785,
  "populationYear": 2025,
  "areaKm2": 64589,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Letonca",
  "languageEn": "Latvian",
  "languageCode": "lv",
  "callingCode": "371",
  "tld": ".lv",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "letonya",
  "latvia",
  "leton"
  ]
  },
  "lt": {
  "code": "lt",
  "iso3": "LTU",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Vilnius",
  "capitalEn": "Vilnius",
  "population": 2888774,
  "populationYear": 2025,
  "areaKm2": 65200,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Litvanca",
  "languageEn": "Lithuanian",
  "languageCode": "lt",
  "callingCode": "370",
  "tld": ".lt",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "litvanya",
  "lithuania",
  "litvan"
  ]
  },
  "ee": {
  "code": "ee",
  "iso3": "EST",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Kuzey Avrupa",
  "regionEn": "Northern Europe",
  "capitalTr": "Tallin",
  "capitalEn": "Tallinn",
  "population": 1366475,
  "populationYear": 2025,
  "areaKm2": 45226,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Estonca",
  "languageEn": "Estonian",
  "languageCode": "et",
  "callingCode": "372",
  "tld": ".ee",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "black",
  "white"
  ],
  "leakRoots": [
  "estonya",
  "estonia",
  "estonian"
  ]
  },
  "by": {
  "code": "by",
  "iso3": "BLR",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Minsk",
  "capitalEn": "Minsk",
  "population": 9085991,
  "populationYear": 2025,
  "areaKm2": 207600,
  "currencyTr": "Belarus rublesi",
  "currencyEn": "Belarusian ruble",
  "currencyCode": "BYN",
  "languageTr": "Belarusça",
  "languageEn": "Belarusian",
  "languageCode": "be",
  "callingCode": "375",
  "tld": ".by",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "white"
  ],
  "leakRoots": [
  "belarus",
  "beyaz rus"
  ]
  },
  "ge": {
  "code": "ge",
  "iso3": "GEO",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Tiflis",
  "capitalEn": "Tbilisi",
  "population": 3935766,
  "populationYear": 2025,
  "areaKm2": 69700,
  "currencyTr": "Lari",
  "currencyEn": "Lari",
  "currencyCode": "GEL",
  "languageTr": "Gürcüce",
  "languageEn": "Georgian",
  "languageCode": "ka",
  "callingCode": "995",
  "tld": ".ge",
  "neighbours": 4,
  "flagColorsTr": [
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "red"
  ],
  "leakRoots": [
  "gurcistan",
  "georgia",
  "gurcu",
  "georgian"
  ]
  },
  "am": {
  "code": "am",
  "iso3": "ARM",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Erivan",
  "capitalEn": "Yerevan",
  "population": 3086700,
  "populationYear": 2025,
  "areaKm2": 29800,
  "currencyTr": "Dram",
  "currencyEn": "Dram",
  "currencyCode": "AMD",
  "languageTr": "Ermenice",
  "languageEn": "Armenian",
  "languageCode": "hy",
  "callingCode": "374",
  "tld": ".am",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "ermenistan",
  "armenia",
  "ermeni",
  "armenian"
  ]
  },
  "az": {
  "code": "az",
  "iso3": "AZE",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Bakü",
  "capitalEn": "Baku",
  "population": 10246996,
  "populationYear": 2025,
  "areaKm2": 86600,
  "currencyTr": "Manat",
  "currencyEn": "Manat",
  "currencyCode": "AZN",
  "languageTr": "Azerice",
  "languageEn": "Azerbaijani",
  "languageCode": "az",
  "callingCode": "994",
  "tld": ".az",
  "neighbours": 5,
  "flagColorsTr": [
  "turkuaz",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "light blue",
  "green",
  "red"
  ],
  "leakRoots": [
  "azerbaycan",
  "azerbaijan",
  "azeri"
  ]
  },
  "kz": {
  "code": "kz",
  "iso3": "KAZ",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Orta Asya",
  "regionEn": "Central Asia",
  "capitalTr": "Astana",
  "capitalEn": "Astana",
  "population": 20843754,
  "populationYear": 2025,
  "areaKm2": 2717300,
  "currencyTr": "Tenge",
  "currencyEn": "Tenge",
  "currencyCode": "KZT",
  "languageTr": "Kazakça",
  "languageEn": "Kazakh",
  "languageCode": "kk",
  "callingCode": "7",
  "tld": ".kz",
  "neighbours": 5,
  "flagColorsTr": [
  "turkuaz",
  "sarı"
  ],
  "flagColorsEn": [
  "light blue",
  "yellow"
  ],
  "leakRoots": [
  "kazakistan",
  "kazakhstan",
  "kazak"
  ]
  },
  "uz": {
  "code": "uz",
  "iso3": "UZB",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Orta Asya",
  "regionEn": "Central Asia",
  "capitalTr": "Taşkent",
  "capitalEn": "Tashkent",
  "population": 37053428,
  "populationYear": 2025,
  "areaKm2": 447400,
  "currencyTr": "Som",
  "currencyEn": "Som",
  "currencyCode": "UZS",
  "languageTr": "Özbekçe",
  "languageEn": "Uzbek",
  "languageCode": "uz",
  "callingCode": "998",
  "tld": ".uz",
  "neighbours": 5,
  "flagColorsTr": [
  "beyaz",
  "yeşil",
  "turkuaz"
  ],
  "flagColorsEn": [
  "white",
  "green",
  "light blue"
  ],
  "leakRoots": [
  "ozbekistan",
  "uzbekistan",
  "ozbek"
  ]
  },
  "tm": {
  "code": "tm",
  "iso3": "TKM",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Orta Asya",
  "regionEn": "Central Asia",
  "capitalTr": "Aşkabat",
  "capitalEn": "Ashgabat",
  "population": 7618847,
  "populationYear": 2025,
  "areaKm2": 488100,
  "currencyTr": "Manat",
  "currencyEn": "Manat",
  "currencyCode": "TMT",
  "languageTr": "Türkmence",
  "languageEn": "Turkmen",
  "languageCode": "tk",
  "callingCode": "993",
  "tld": ".tm",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "red"
  ],
  "leakRoots": [
  "turkmenistan",
  "turkmen"
  ]
  },
  "kg": {
  "code": "kg",
  "iso3": "KGZ",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Orta Asya",
  "regionEn": "Central Asia",
  "capitalTr": "Bişkek",
  "capitalEn": "Bishkek",
  "population": 7343064,
  "populationYear": 2025,
  "areaKm2": 198500,
  "currencyTr": "Som",
  "currencyEn": "Som",
  "currencyCode": "KGS",
  "languageTr": "Kırgızca",
  "languageEn": "Kyrgyz",
  "languageCode": "ky",
  "callingCode": "996",
  "tld": ".kg",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "yellow"
  ],
  "leakRoots": [
  "kirgizistan",
  "kyrgyzstan",
  "kirgiz"
  ]
  },
  "pk": {
  "code": "pk",
  "iso3": "PAK",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "İslamabad",
  "capitalEn": "Islamabad",
  "population": 255219554,
  "populationYear": 2025,
  "areaKm2": 803940,
  "currencyTr": "Rupi",
  "currencyEn": "Rupee",
  "currencyCode": "PKR",
  "languageTr": "Urduca",
  "languageEn": "Urdu",
  "languageCode": "ur",
  "callingCode": "92",
  "tld": ".pk",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "white"
  ],
  "leakRoots": [
  "pakistan"
  ]
  },
  "af": {
  "code": "af",
  "iso3": "AFG",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Kabil",
  "capitalEn": "Kabul",
  "population": 43844111,
  "populationYear": 2025,
  "areaKm2": 647500,
  "currencyTr": "Afgani",
  "currencyEn": "Afghani",
  "currencyCode": "AFN",
  "languageTr": "Farsça",
  "languageEn": "Persian",
  "languageCode": "fa",
  "callingCode": "93",
  "tld": ".af",
  "neighbours": 6,
  "flagColorsTr": [
  "siyah",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "black",
  "green",
  "red"
  ],
  "leakRoots": [
  "afganistan",
  "afghanistan",
  "afgan"
  ]
  },
  "ae": {
  "code": "ae",
  "iso3": "ARE",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Abu Dabi",
  "capitalEn": "Abu Dhabi",
  "population": 11513149,
  "populationYear": 2025,
  "areaKm2": 82880,
  "currencyTr": "Dirhem",
  "currencyEn": "Dirham",
  "currencyCode": "AED",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "971",
  "tld": ".ae",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "beyaz",
  "siyah"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "white",
  "black"
  ],
  "leakRoots": [
  "birlesik",
  "arap",
  "emirlikleri",
  "united",
  "arab",
  "emirates",
  "emirlik"
  ]
  },
  "qa": {
  "code": "qa",
  "iso3": "QAT",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Doha",
  "capitalEn": "Doha",
  "population": 2972215,
  "populationYear": 2025,
  "areaKm2": 11437,
  "currencyTr": "Riyal",
  "currencyEn": "Rial",
  "currencyCode": "QAR",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "974",
  "tld": ".qa",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "katar",
  "qatar"
  ]
  },
  "kw": {
  "code": "kw",
  "iso3": "KWT",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Kuveyt",
  "capitalEn": "Kuwait City",
  "population": 4865298,
  "populationYear": 2025,
  "areaKm2": 17820,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "KWD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "965",
  "tld": ".kw",
  "neighbours": 2,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "black",
  "white"
  ],
  "leakRoots": [
  "kuveyt",
  "kuwait"
  ]
  },
  "bh": {
  "code": "bh",
  "iso3": "BHR",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Manama",
  "capitalEn": "Manama",
  "population": 1600366,
  "populationYear": 2025,
  "areaKm2": 800,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "BHD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "973",
  "tld": ".bh",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "bahreyn",
  "bahrain"
  ]
  },
  "om": {
  "code": "om",
  "iso3": "OMN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Maskat",
  "capitalEn": "Muscat",
  "population": 5494691,
  "populationYear": 2025,
  "areaKm2": 309500,
  "currencyTr": "Riyal",
  "currencyEn": "Rial",
  "currencyCode": "OMR",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "968",
  "tld": ".om",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "white"
  ],
  "leakRoots": [
  "umman",
  "oman"
  ]
  },
  "jo": {
  "code": "jo",
  "iso3": "JOR",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Amman",
  "capitalEn": "Amman",
  "population": 11520684,
  "populationYear": 2025,
  "areaKm2": 92300,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "JOD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "962",
  "tld": ".jo",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "green",
  "white"
  ],
  "leakRoots": [
  "urdun",
  "jordan"
  ]
  },
  "lb": {
  "code": "lb",
  "iso3": "LBN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Batı Asya (Orta Doğu)",
  "regionEn": "Western Asia",
  "capitalTr": "Beyrut",
  "capitalEn": "Beirut",
  "population": 5849421,
  "populationYear": 2025,
  "areaKm2": 10400,
  "currencyTr": "Lira",
  "currencyEn": "Pound",
  "currencyCode": "LBP",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "961",
  "tld": ".lb",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "green"
  ],
  "leakRoots": [
  "lubnan",
  "lebanon"
  ]
  },
  "ly": {
  "code": "ly",
  "iso3": "LBY",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Kuzey Afrika",
  "regionEn": "Northern Africa",
  "capitalTr": "Trablus",
  "capitalEn": "Tripoli",
  "population": 7458555,
  "populationYear": 2025,
  "areaKm2": 1759540,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "LYD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "218",
  "tld": ".ly",
  "neighbours": 6,
  "flagColorsTr": [
  "siyah",
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "black",
  "red",
  "green"
  ],
  "leakRoots": [
  "libya"
  ]
  },
  "tn": {
  "code": "tn",
  "iso3": "TUN",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Kuzey Afrika",
  "regionEn": "Northern Africa",
  "capitalTr": "Tunus",
  "capitalEn": "Tunis",
  "population": 12348573,
  "populationYear": 2025,
  "areaKm2": 163610,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "TND",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "216",
  "tld": ".tn",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "tunus",
  "tunisia",
  "tunis"
  ]
  },
  "dz": {
  "code": "dz",
  "iso3": "DZA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Kuzey Afrika",
  "regionEn": "Northern Africa",
  "capitalTr": "Cezayir",
  "capitalEn": "Algiers",
  "population": 47435312,
  "populationYear": 2025,
  "areaKm2": 2381740,
  "currencyTr": "Dinar",
  "currencyEn": "Dinar",
  "currencyCode": "DZD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "213",
  "tld": ".dz",
  "neighbours": 7,
  "flagColorsTr": [
  "beyaz",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "green",
  "red"
  ],
  "leakRoots": [
  "cezayir",
  "algeria",
  "ceza",
  "algiers"
  ]
  },
  "ma": {
  "code": "ma",
  "iso3": "MAR",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Kuzey Afrika",
  "regionEn": "Northern Africa",
  "capitalTr": "Rabat",
  "capitalEn": "Rabat",
  "population": 38430770,
  "populationYear": 2025,
  "areaKm2": 446550,
  "currencyTr": "Dirhem",
  "currencyEn": "Dirham",
  "currencyCode": "MAD",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "212",
  "tld": ".ma",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı"
  ],
  "flagColorsEn": [
  "red"
  ],
  "leakRoots": [
  "fas",
  "morocco",
  "marakes"
  ]
  },
  "sd": {
  "code": "sd",
  "iso3": "SDN",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Kuzey Afrika",
  "regionEn": "Northern Africa",
  "capitalTr": "Hartum",
  "capitalEn": "Khartoum",
  "population": 51662147,
  "populationYear": 2025,
  "areaKm2": 1861484,
  "currencyTr": "Lira",
  "currencyEn": "Pound",
  "currencyCode": "SDG",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "249",
  "tld": ".sd",
  "neighbours": 7,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "green",
  "white"
  ],
  "leakRoots": [
  "sudan"
  ]
  },
  "ng": {
  "code": "ng",
  "iso3": "NGA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Abuja",
  "capitalEn": "Abuja",
  "population": 237527782,
  "populationYear": 2025,
  "areaKm2": 923768,
  "currencyTr": "Naira",
  "currencyEn": "Naira",
  "currencyCode": "NGN",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "234",
  "tld": ".ng",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "white"
  ],
  "leakRoots": [
  "nijerya",
  "nigeria"
  ]
  },
  "za": {
  "code": "za",
  "iso3": "ZAF",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Afrika’nın güneyi",
  "regionEn": "Southern Africa",
  "capitalTr": "Pretoria",
  "capitalEn": "Pretoria",
  "population": 64747319,
  "populationYear": 2025,
  "areaKm2": 1219912,
  "currencyTr": "Rand",
  "currencyEn": "Rand",
  "currencyCode": "ZAR",
  "languageTr": "Zuluca",
  "languageEn": "Zulu",
  "languageCode": "zu",
  "callingCode": "27",
  "tld": ".za",
  "neighbours": 6,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "guney",
  "afrika",
  "south",
  "africa",
  "guney afrika",
  "south africa"
  ]
  },
  "ke": {
  "code": "ke",
  "iso3": "KEN",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Nairobi",
  "capitalEn": "Nairobi",
  "population": 57532493,
  "populationYear": 2025,
  "areaKm2": 582650,
  "currencyTr": "Şilin",
  "currencyEn": "Shilling",
  "currencyCode": "KES",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "254",
  "tld": ".ke",
  "neighbours": 5,
  "flagColorsTr": [
  "siyah",
  "kırmızı",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "black",
  "red",
  "green",
  "white"
  ],
  "leakRoots": [
  "kenya"
  ]
  },
  "et": {
  "code": "et",
  "iso3": "ETH",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Addis Ababa",
  "capitalEn": "Addis Ababa",
  "population": 135472051,
  "populationYear": 2025,
  "areaKm2": 1127127,
  "currencyTr": "Birr",
  "currencyEn": "Birr",
  "currencyCode": "ETB",
  "languageTr": "Amharca",
  "languageEn": "Amharic",
  "languageCode": "am",
  "callingCode": "251",
  "tld": ".et",
  "neighbours": 6,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "sarı",
  "mavi"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "yellow",
  "blue"
  ],
  "leakRoots": [
  "etiyopya",
  "ethiopia",
  "habes"
  ]
  },
  "th": {
  "code": "th",
  "iso3": "THA",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Bangkok",
  "capitalEn": "Bangkok",
  "population": 71619863,
  "populationYear": 2025,
  "areaKm2": 514000,
  "currencyTr": "Baht",
  "currencyEn": "Baht",
  "currencyCode": "THB",
  "languageTr": "Tayca",
  "languageEn": "Thai",
  "languageCode": "th",
  "callingCode": "66",
  "tld": ".th",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "tayland",
  "thailand",
  "tay",
  "thai",
  "siyam"
  ]
  },
  "id": {
  "code": "id",
  "iso3": "IDN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Cakarta",
  "capitalEn": "Jakarta",
  "population": 285721236,
  "populationYear": 2025,
  "areaKm2": 1919440,
  "currencyTr": "Rupi",
  "currencyEn": "Rupiah",
  "currencyCode": "IDR",
  "languageTr": "Endonezce",
  "languageEn": "Indonesian",
  "languageCode": "id",
  "callingCode": "62",
  "tld": ".id",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "endonezya",
  "indonesia",
  "endonez"
  ]
  },
  "my": {
  "code": "my",
  "iso3": "MYS",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Kuala Lumpur",
  "capitalEn": "Kuala Lumpur",
  "population": 35977838,
  "populationYear": 2025,
  "areaKm2": 329750,
  "currencyTr": "Ringgit",
  "currencyEn": "Ringgit",
  "currencyCode": "MYR",
  "languageTr": "Malayca",
  "languageEn": "Malay",
  "languageCode": "ms",
  "callingCode": "60",
  "tld": ".my",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "malezya",
  "malaysia",
  "malay"
  ]
  },
  "ph": {
  "code": "ph",
  "iso3": "PHL",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Manila",
  "capitalEn": "Manila",
  "population": 116786962,
  "populationYear": 2025,
  "areaKm2": 300000,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "PHP",
  "languageTr": "Filipince",
  "languageEn": "Filipino",
  "languageCode": "tl",
  "callingCode": "63",
  "tld": ".ph",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "filipinler",
  "philippines",
  "filipin",
  "philippine",
  "tagalog"
  ]
  },
  "sg": {
  "code": "sg",
  "iso3": "SGP",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Singapur",
  "capitalEn": "Singapore",
  "population": 6111175,
  "populationYear": 2025,
  "areaKm2": 736,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "SGD",
  "languageTr": "Çince (Mandarin)",
  "languageEn": "Mandarin Chinese",
  "languageCode": "cmn",
  "callingCode": "65",
  "tld": ".sg",
  "neighbours": 0,
  "flagColorsTr": [
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "red"
  ],
  "leakRoots": [
  "singapur",
  "singapore"
  ]
  },
  "nz": {
  "code": "nz",
  "iso3": "NZL",
  "continentTr": "Okyanusya",
  "continentEn": "Oceania",
  "regionTr": "",
  "regionEn": "",
  "capitalTr": "Wellington",
  "capitalEn": "Wellington",
  "population": 5324700,
  "populationYear": 2025,
  "areaKm2": 268680,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "NZD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "64",
  "tld": ".nz",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "yeni",
  "zelanda",
  "new",
  "zealand",
  "yeni zelanda",
  "maori"
  ]
  },
  "cl": {
  "code": "cl",
  "iso3": "CHL",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Santiago",
  "capitalEn": "Santiago",
  "population": 19859921,
  "populationYear": 2025,
  "areaKm2": 756950,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "CLP",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "56",
  "tld": ".cl",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "sili",
  "chile"
  ]
  },
  "pe": {
  "code": "pe",
  "iso3": "PER",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Lima",
  "capitalEn": "Lima",
  "population": 34576665,
  "populationYear": 2025,
  "areaKm2": 1285220,
  "currencyTr": "Sol",
  "currencyEn": "Sol",
  "currencyCode": "PEN",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "51",
  "tld": ".pe",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "peru"
  ]
  },
  "co": {
  "code": "co",
  "iso3": "COL",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Bogota",
  "capitalEn": "Bogota",
  "population": 53425635,
  "populationYear": 2025,
  "areaKm2": 1138910,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "COP",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "57",
  "tld": ".co",
  "neighbours": 5,
  "flagColorsTr": [
  "sarı",
  "mavi",
  "kırmızı"
  ],
  "flagColorsEn": [
  "yellow",
  "blue",
  "red"
  ],
  "leakRoots": [
  "kolombiya",
  "colombia"
  ]
  },
  "ve": {
  "code": "ve",
  "iso3": "VEN",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Karakas",
  "capitalEn": "Caracas",
  "population": 28516896,
  "populationYear": 2025,
  "areaKm2": 912050,
  "currencyTr": "Bolivar",
  "currencyEn": "Bolivar Soberano",
  "currencyCode": "VES",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "58",
  "tld": ".ve",
  "neighbours": 3,
  "flagColorsTr": [
  "sarı",
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "yellow",
  "red",
  "blue"
  ],
  "leakRoots": [
  "venezuela"
  ]
  },
  "ec": {
  "code": "ec",
  "iso3": "ECU",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Kito",
  "capitalEn": "Quito",
  "population": 18289896,
  "populationYear": 2025,
  "areaKm2": 256370,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "USD",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "593",
  "tld": ".ec",
  "neighbours": 2,
  "flagColorsTr": [
  "sarı",
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "yellow",
  "red",
  "blue"
  ],
  "leakRoots": [
  "ekvador",
  "ecuador"
  ]
  },
  "bo": {
  "code": "bo",
  "iso3": "BOL",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Sucre",
  "capitalEn": "Sucre",
  "population": 12581843,
  "populationYear": 2025,
  "areaKm2": 1098580,
  "currencyTr": "Boliviano",
  "currencyEn": "Boliviano",
  "currencyCode": "BOB",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "591",
  "tld": ".bo",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "yellow"
  ],
  "leakRoots": [
  "bolivya",
  "bolivia"
  ]
  },
  "uy": {
  "code": "uy",
  "iso3": "URY",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Montevideo",
  "capitalEn": "Montevideo",
  "population": 3384688,
  "populationYear": 2025,
  "areaKm2": 176220,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "UYU",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "598",
  "tld": ".uy",
  "neighbours": 2,
  "flagColorsTr": [
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "white",
  "blue"
  ],
  "leakRoots": [
  "uruguay"
  ]
  },
  "py": {
  "code": "py",
  "iso3": "PRY",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Asunsion",
  "capitalEn": "Asuncion",
  "population": 7013078,
  "populationYear": 2025,
  "areaKm2": 406750,
  "currencyTr": "Guarani",
  "currencyEn": "Guarani",
  "currencyCode": "PYG",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "595",
  "tld": ".py",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "paraguay"
  ]
  },
  "cu": {
  "code": "cu",
  "iso3": "CUB",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Havana",
  "capitalEn": "Havana",
  "population": 10937203,
  "populationYear": 2025,
  "areaKm2": 110860,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "CUP",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "53",
  "tld": ".cu",
  "neighbours": 1,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "kuba",
  "cuba"
  ]
  },
  "jm": {
  "code": "jm",
  "iso3": "JAM",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Kingston",
  "capitalEn": "Kingston",
  "population": 2837077,
  "populationYear": 2025,
  "areaKm2": 10991,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "JMD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 876",
  "tld": ".jm",
  "neighbours": 0,
  "flagColorsTr": [
  "sarı",
  "yeşil",
  "siyah"
  ],
  "flagColorsEn": [
  "yellow",
  "green",
  "black"
  ],
  "leakRoots": [
  "jamaika",
  "jamaica"
  ]
  },
  "mn": {
  "code": "mn",
  "iso3": "MNG",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Doğu Asya",
  "regionEn": "Eastern Asia",
  "capitalTr": "Ulan Bator",
  "capitalEn": "Ulaanbaatar",
  "population": 3568978,
  "populationYear": 2025,
  "areaKm2": 1565000,
  "currencyTr": "Tugrik",
  "currencyEn": "Tugrik",
  "currencyCode": "MNT",
  "languageTr": "Moğolca",
  "languageEn": "Mongolian",
  "languageCode": "mn",
  "callingCode": "976",
  "tld": ".mn",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "mogolistan",
  "mongolia",
  "mogol",
  "mongol"
  ]
  },
  "np": {
  "code": "np",
  "iso3": "NPL",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Katmandu",
  "capitalEn": "Kathmandu",
  "population": 29618118,
  "populationYear": 2025,
  "areaKm2": 140800,
  "currencyTr": "Rupi",
  "currencyEn": "Rupee",
  "currencyCode": "NPR",
  "languageTr": "Nepalce",
  "languageEn": "Nepali",
  "languageCode": "ne",
  "callingCode": "977",
  "tld": ".np",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "nepal"
  ]
  },
  "bd": {
  "code": "bd",
  "iso3": "BGD",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Dakka",
  "capitalEn": "Dhaka",
  "population": 175686899,
  "populationYear": 2025,
  "areaKm2": 144000,
  "currencyTr": "Taka",
  "currencyEn": "Taka",
  "currencyCode": "BDT",
  "languageTr": "Bengalce",
  "languageEn": "Bengali",
  "languageCode": "bn",
  "callingCode": "880",
  "tld": ".bd",
  "neighbours": 2,
  "flagColorsTr": [
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "red"
  ],
  "leakRoots": [
  "banglades",
  "bangladesh",
  "bengal"
  ]
  },
  "lk": {
  "code": "lk",
  "iso3": "LKA",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Kolombo",
  "capitalEn": "Colombo",
  "population": 21756000,
  "populationYear": 2025,
  "areaKm2": 65610,
  "currencyTr": "Rupi",
  "currencyEn": "Rupee",
  "currencyCode": "LKR",
  "languageTr": "Sinhalece",
  "languageEn": "Sinhala",
  "languageCode": "si",
  "callingCode": "94",
  "tld": ".lk",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "sarı",
  "yeşil",
  "turuncu"
  ],
  "flagColorsEn": [
  "red",
  "yellow",
  "green",
  "orange"
  ],
  "leakRoots": [
  "sri",
  "lanka",
  "seylan",
  "ceylon"
  ]
  },
  "kh": {
  "code": "kh",
  "iso3": "KHM",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Phnom Penh",
  "capitalEn": "Phnom Penh",
  "population": 17847982,
  "populationYear": 2025,
  "areaKm2": 181040,
  "currencyTr": "Riel",
  "currencyEn": "Riels",
  "currencyCode": "KHR",
  "languageTr": "Kmerce",
  "languageEn": "Khmer",
  "languageCode": "km",
  "callingCode": "855",
  "tld": ".kh",
  "neighbours": 3,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "kambocya",
  "cambodia",
  "kmer",
  "kamboc"
  ]
  },
  "la": {
  "code": "la",
  "iso3": "LAO",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Vientiane",
  "capitalEn": "Vientiane",
  "population": 7873046,
  "populationYear": 2025,
  "areaKm2": 236800,
  "currencyTr": "Kip",
  "currencyEn": "Kip",
  "currencyCode": "LAK",
  "languageTr": "Laoca",
  "languageEn": "Lao",
  "languageCode": "lo",
  "callingCode": "856",
  "tld": ".la",
  "neighbours": 5,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "laos",
  "lao"
  ]
  },
  "mm": {
  "code": "mm",
  "iso3": "MMR",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Naypyidaw",
  "capitalEn": "Nay Pyi Taw",
  "population": 54850648,
  "populationYear": 2025,
  "areaKm2": 678500,
  "currencyTr": "Kyat",
  "currencyEn": "Kyat",
  "currencyCode": "MMK",
  "languageTr": "Burmaca",
  "languageEn": "Burmese",
  "languageCode": "my",
  "callingCode": "95",
  "tld": ".mm",
  "neighbours": 5,
  "flagColorsTr": [
  "sarı",
  "kırmızı",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "yellow",
  "red",
  "green",
  "white"
  ],
  "leakRoots": [
  "myanmar",
  "burma"
  ]
  },
  "bn": {
  "code": "bn",
  "iso3": "BRN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Bandar Seri Begavan",
  "capitalEn": "Bandar Seri Begawan",
  "population": 466330,
  "populationYear": 2025,
  "areaKm2": 5770,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "BND",
  "languageTr": "Malayca",
  "languageEn": "Malay",
  "languageCode": "ms",
  "callingCode": "673",
  "tld": ".bn",
  "neighbours": 1,
  "flagColorsTr": [
  "sarı",
  "beyaz",
  "siyah",
  "kırmızı"
  ],
  "flagColorsEn": [
  "yellow",
  "white",
  "black",
  "red"
  ],
  "leakRoots": [
  "brunei"
  ]
  },
  "pg": {
  "code": "pg",
  "iso3": "PNG",
  "continentTr": "Okyanusya",
  "continentEn": "Oceania",
  "regionTr": "Melanezya",
  "regionEn": "Melanesia",
  "capitalTr": "Port Moresby",
  "capitalEn": "Port Moresby",
  "population": 10762817,
  "populationYear": 2025,
  "areaKm2": 462840,
  "currencyTr": "Kina",
  "currencyEn": "Kina",
  "currencyCode": "PGK",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "675",
  "tld": ".pg",
  "neighbours": 1,
  "flagColorsTr": [
  "siyah",
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "black",
  "red",
  "yellow"
  ],
  "leakRoots": [
  "papua",
  "yeni",
  "gine",
  "new",
  "guinea"
  ]
  },
  "fj": {
  "code": "fj",
  "iso3": "FJI",
  "continentTr": "Okyanusya",
  "continentEn": "Oceania",
  "regionTr": "Melanezya",
  "regionEn": "Melanesia",
  "capitalTr": "Suva",
  "capitalEn": "Suva",
  "population": 933154,
  "populationYear": 2025,
  "areaKm2": 18270,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "FJD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "679",
  "tld": ".fj",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "white"
  ],
  "leakRoots": [
  "fiji"
  ]
  },
  "mg": {
  "code": "mg",
  "iso3": "MDG",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Antananarivo",
  "capitalEn": "Antananarivo",
  "population": 32740678,
  "populationYear": 2025,
  "areaKm2": 587040,
  "currencyTr": "Ariary",
  "currencyEn": "Ariary",
  "currencyCode": "MGA",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "261",
  "tld": ".mg",
  "neighbours": 0,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "green"
  ],
  "leakRoots": [
  "madagaskar",
  "madagascar",
  "malgas",
  "malagasy"
  ]
  },
  "mr": {
  "code": "mr",
  "iso3": "MRT",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Nuakşot",
  "capitalEn": "Nouakchott",
  "population": 5315065,
  "populationYear": 2025,
  "areaKm2": 1030700,
  "currencyTr": "Ugiya",
  "currencyEn": "Ouguiya",
  "currencyCode": "MRU",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "222",
  "tld": ".mr",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "red"
  ],
  "leakRoots": [
  "moritanya",
  "mauritania"
  ]
  },
  "ml": {
  "code": "ml",
  "iso3": "MLI",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Bamako",
  "capitalEn": "Bamako",
  "population": 25198821,
  "populationYear": 2025,
  "areaKm2": 1240000,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "223",
  "tld": ".ml",
  "neighbours": 7,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "mali"
  ]
  },
  "ne": {
  "code": "ne",
  "iso3": "NER",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Niamey",
  "capitalEn": "Niamey",
  "population": 27917831,
  "populationYear": 2025,
  "areaKm2": 1267000,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "227",
  "tld": ".ne",
  "neighbours": 7,
  "flagColorsTr": [
  "turuncu",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "orange",
  "green",
  "white"
  ],
  "leakRoots": [
  "nijer",
  "niger"
  ]
  },
  "td": {
  "code": "td",
  "iso3": "TCD",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Encemine",
  "capitalEn": "N'Djamena",
  "population": 21003705,
  "populationYear": 2025,
  "areaKm2": 1284000,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XAF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "235",
  "tld": ".td",
  "neighbours": 6,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "yellow"
  ],
  "leakRoots": [
  "cad",
  "chad"
  ]
  },
  "gh": {
  "code": "gh",
  "iso3": "GHA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Akra",
  "capitalEn": "Accra",
  "population": 35064272,
  "populationYear": 2025,
  "areaKm2": 239460,
  "currencyTr": "Cedi",
  "currencyEn": "Cedi",
  "currencyCode": "GHS",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "233",
  "tld": ".gh",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "yellow"
  ],
  "leakRoots": [
  "gana",
  "ghana"
  ]
  },
  "sn": {
  "code": "sn",
  "iso3": "SEN",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Dakar",
  "capitalEn": "Dakar",
  "population": 18931966,
  "populationYear": 2025,
  "areaKm2": 196190,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "221",
  "tld": ".sn",
  "neighbours": 5,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "sarı"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "yellow"
  ],
  "leakRoots": [
  "senegal"
  ]
  },
  "ci": {
  "code": "ci",
  "iso3": "CIV",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Yamusukro",
  "capitalEn": "Yamoussoukro",
  "population": 32711547,
  "populationYear": 2025,
  "areaKm2": 322460,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "225",
  "tld": ".ci",
  "neighbours": 5,
  "flagColorsTr": [
  "turuncu",
  "beyaz",
  "yeşil"
  ],
  "flagColorsEn": [
  "orange",
  "white",
  "green"
  ],
  "leakRoots": [
  "fildisi",
  "sahili",
  "ivory",
  "coast"
  ]
  },
  "cm": {
  "code": "cm",
  "iso3": "CMR",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Yaunde",
  "capitalEn": "Yaounde",
  "population": 29879337,
  "populationYear": 2025,
  "areaKm2": 475440,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XAF",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "237",
  "tld": ".cm",
  "neighbours": 6,
  "flagColorsTr": [
  "sarı",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "yellow",
  "green",
  "red"
  ],
  "leakRoots": [
  "kamerun",
  "cameroon"
  ]
  },
  "ao": {
  "code": "ao",
  "iso3": "AGO",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Luanda",
  "capitalEn": "Luanda",
  "population": 39040039,
  "populationYear": 2025,
  "areaKm2": 1246700,
  "currencyTr": "Kvanza",
  "currencyEn": "Kwanza",
  "currencyCode": "AOA",
  "languageTr": "Portekizce",
  "languageEn": "Portuguese",
  "languageCode": "pt",
  "callingCode": "244",
  "tld": ".ao",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "siyah"
  ],
  "flagColorsEn": [
  "red",
  "black"
  ],
  "leakRoots": [
  "angola"
  ]
  },
  "mz": {
  "code": "mz",
  "iso3": "MOZ",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Maputo",
  "capitalEn": "Maputo",
  "population": 35631653,
  "populationYear": 2025,
  "areaKm2": 801590,
  "currencyTr": "Metikal",
  "currencyEn": "Metical",
  "currencyCode": "MZN",
  "languageTr": "Portekizce",
  "languageEn": "Portuguese",
  "languageCode": "pt",
  "callingCode": "258",
  "tld": ".mz",
  "neighbours": 6,
  "flagColorsTr": [
  "sarı",
  "yeşil",
  "kırmızı",
  "siyah"
  ],
  "flagColorsEn": [
  "yellow",
  "green",
  "red",
  "black"
  ],
  "leakRoots": [
  "mozambik",
  "mozambique"
  ]
  },
  "zw": {
  "code": "zw",
  "iso3": "ZWE",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Harare",
  "capitalEn": "Harare",
  "population": 16950795,
  "populationYear": 2025,
  "areaKm2": 390580,
  "currencyTr": "ZiG (altın)",
  "currencyEn": "Zimbabwe Gold",
  "currencyCode": "ZWG",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "263",
  "tld": ".zw",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "white",
  "red"
  ],
  "leakRoots": [
  "zimbabve",
  "zimbabwe"
  ]
  },
  "zm": {
  "code": "zm",
  "iso3": "ZMB",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Lusaka",
  "capitalEn": "Lusaka",
  "population": 21913874,
  "populationYear": 2025,
  "areaKm2": 752614,
  "currencyTr": "Kvaça",
  "currencyEn": "Kwacha",
  "currencyCode": "ZMW",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "260",
  "tld": ".zm",
  "neighbours": 7,
  "flagColorsTr": [
  "yeşil",
  "turuncu",
  "siyah",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "orange",
  "black",
  "red"
  ],
  "leakRoots": [
  "zambiya",
  "zambia"
  ]
  },
  "bw": {
  "code": "bw",
  "iso3": "BWA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Afrika’nın güneyi",
  "regionEn": "Southern Africa",
  "capitalTr": "Gaborone",
  "capitalEn": "Gaborone",
  "population": 2562122,
  "populationYear": 2025,
  "areaKm2": 600370,
  "currencyTr": "Pula",
  "currencyEn": "Pula",
  "currencyCode": "BWP",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "267",
  "tld": ".bw",
  "neighbours": 3,
  "flagColorsTr": [
  "turkuaz",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "light blue",
  "black",
  "white"
  ],
  "leakRoots": [
  "botsvana",
  "botswana",
  "tswana"
  ]
  },
  "na": {
  "code": "na",
  "iso3": "NAM",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Afrika’nın güneyi",
  "regionEn": "Southern Africa",
  "capitalTr": "Windhoek",
  "capitalEn": "Windhoek",
  "population": 3092816,
  "populationYear": 2025,
  "areaKm2": 825418,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "NAD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "264",
  "tld": ".na",
  "neighbours": 4,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "blue",
  "white"
  ],
  "leakRoots": [
  "namibya",
  "namibia"
  ]
  },
  "tz": {
  "code": "tz",
  "iso3": "TZA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Dodoma",
  "capitalEn": "Dodoma",
  "population": 70545865,
  "populationYear": 2025,
  "areaKm2": 945087,
  "currencyTr": "Şilin",
  "currencyEn": "Shilling",
  "currencyCode": "TZS",
  "languageTr": "Svahili",
  "languageEn": "Swahili",
  "languageCode": "sw",
  "callingCode": "255",
  "tld": ".tz",
  "neighbours": 8,
  "flagColorsTr": [
  "siyah",
  "yeşil",
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "black",
  "green",
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "tanzanya",
  "tanzania"
  ]
  },
  "ug": {
  "code": "ug",
  "iso3": "UGA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Kampala",
  "capitalEn": "Kampala",
  "population": 51384894,
  "populationYear": 2025,
  "areaKm2": 236040,
  "currencyTr": "Şilin",
  "currencyEn": "Shilling",
  "currencyCode": "UGX",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "256",
  "tld": ".ug",
  "neighbours": 5,
  "flagColorsTr": [
  "sarı",
  "siyah",
  "turuncu"
  ],
  "flagColorsEn": [
  "yellow",
  "black",
  "orange"
  ],
  "leakRoots": [
  "uganda"
  ]
  },
  "so": {
  "code": "so",
  "iso3": "SOM",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Mogadişu",
  "capitalEn": "Mogadishu",
  "population": 19654739,
  "populationYear": 2025,
  "areaKm2": 637657,
  "currencyTr": "Şilin",
  "currencyEn": "Shilling",
  "currencyCode": "SOS",
  "languageTr": "Somalice",
  "languageEn": "Somali",
  "languageCode": "so",
  "callingCode": "252",
  "tld": ".so",
  "neighbours": 3,
  "flagColorsTr": [
  "mavi"
  ],
  "flagColorsEn": [
  "blue"
  ],
  "leakRoots": [
  "somali",
  "somalia"
  ]
  },
  "dj": {
  "code": "dj",
  "iso3": "DJI",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Cibuti",
  "capitalEn": "Djibouti",
  "population": 1184076,
  "populationYear": 2025,
  "areaKm2": 23000,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "DJF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "253",
  "tld": ".dj",
  "neighbours": 3,
  "flagColorsTr": [
  "mavi",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "green",
  "white"
  ],
  "leakRoots": [
  "cibuti",
  "djibouti"
  ]
  },
  "er": {
  "code": "er",
  "iso3": "ERI",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Asmara",
  "capitalEn": "Asmara",
  "population": 3607003,
  "populationYear": 2025,
  "areaKm2": 121320,
  "currencyTr": "Nakfa",
  "currencyEn": "Nakfa",
  "currencyCode": "ERN",
  "languageTr": "Afarca",
  "languageEn": "Afar",
  "languageCode": "aa",
  "callingCode": "291",
  "tld": ".er",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "eritre",
  "eritrea"
  ]
  },
  "ga": {
  "code": "ga",
  "iso3": "GAB",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Librevil",
  "capitalEn": "Libreville",
  "population": 2593130,
  "populationYear": 2025,
  "areaKm2": 267667,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XAF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "241",
  "tld": ".ga",
  "neighbours": 3,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "mavi"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "blue"
  ],
  "leakRoots": [
  "gabon"
  ]
  },
  "cg": {
  "code": "cg",
  "iso3": "COG",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Brazzaville",
  "capitalEn": "Brazzaville",
  "population": 6484437,
  "populationYear": 2025,
  "areaKm2": 342000,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XAF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "242",
  "tld": ".cg",
  "neighbours": 5,
  "flagColorsTr": [
  "sarı",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "yellow",
  "green",
  "red"
  ],
  "leakRoots": [
  "kongo",
  "republic",
  "the",
  "congo"
  ]
  },
  "rw": {
  "code": "rw",
  "iso3": "RWA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Kigali",
  "capitalEn": "Kigali",
  "population": 14569341,
  "populationYear": 2025,
  "areaKm2": 26338,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "RWF",
  "languageTr": "Kinyarwanda",
  "languageEn": "Kinyarwanda",
  "languageCode": "rw",
  "callingCode": "250",
  "tld": ".rw",
  "neighbours": 4,
  "flagColorsTr": [
  "mavi",
  "sarı",
  "yeşil"
  ],
  "flagColorsEn": [
  "blue",
  "yellow",
  "green"
  ],
  "leakRoots": [
  "ruanda",
  "rwanda",
  "ruandaca"
  ]
  },
  "bi": {
  "code": "bi",
  "iso3": "BDI",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Gitega",
  "capitalEn": "Gitega",
  "population": 14390003,
  "populationYear": 2025,
  "areaKm2": 27830,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "BIF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "257",
  "tld": ".bi",
  "neighbours": 3,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "green"
  ],
  "leakRoots": [
  "burundi",
  "rundi"
  ]
  },
  "mw": {
  "code": "mw",
  "iso3": "MWI",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Lilongve",
  "capitalEn": "Lilongwe",
  "population": 22216120,
  "populationYear": 2025,
  "areaKm2": 118480,
  "currencyTr": "Kvaça",
  "currencyEn": "Kwacha",
  "currencyCode": "MWK",
  "languageTr": "Çevaca",
  "languageEn": "Chichewa",
  "languageCode": "ny",
  "callingCode": "265",
  "tld": ".mw",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "yeşil",
  "siyah"
  ],
  "flagColorsEn": [
  "red",
  "green",
  "black"
  ],
  "leakRoots": [
  "malavi",
  "malawi"
  ]
  },
  "gn": {
  "code": "gn",
  "iso3": "GIN",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Konakri",
  "capitalEn": "Conakry",
  "population": 15099727,
  "populationYear": 2025,
  "areaKm2": 245857,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "GNF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "224",
  "tld": ".gn",
  "neighbours": 6,
  "flagColorsTr": [
  "kırmızı",
  "sarı",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "yellow",
  "green"
  ],
  "leakRoots": [
  "gine",
  "guinea"
  ]
  },
  "bj": {
  "code": "bj",
  "iso3": "BEN",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Porto-Novo",
  "capitalEn": "Porto-Novo",
  "population": 14814460,
  "populationYear": 2025,
  "areaKm2": 112620,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "229",
  "tld": ".bj",
  "neighbours": 4,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "benin"
  ]
  },
  "tg": {
  "code": "tg",
  "iso3": "TGO",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Lome",
  "capitalEn": "Lome",
  "population": 8591626,
  "populationYear": 2025,
  "areaKm2": 56785,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "228",
  "tld": ".tg",
  "neighbours": 3,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "togo"
  ]
  },
  "sl": {
  "code": "sl",
  "iso3": "SLE",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Fritavn",
  "capitalEn": "Freetown",
  "population": 8819794,
  "populationYear": 2025,
  "areaKm2": 71740,
  "currencyTr": "Leone",
  "currencyEn": "Leone",
  "currencyCode": "SLE",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "232",
  "tld": ".sl",
  "neighbours": 2,
  "flagColorsTr": [
  "yeşil",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "blue",
  "white"
  ],
  "leakRoots": [
  "sierra",
  "leone",
  "sierra leone"
  ]
  },
  "lr": {
  "code": "lr",
  "iso3": "LBR",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Monrovia",
  "capitalEn": "Monrovia",
  "population": 5731206,
  "populationYear": 2025,
  "areaKm2": 111370,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "LRD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "231",
  "tld": ".lr",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "liberya",
  "liberia"
  ]
  },
  "gm": {
  "code": "gm",
  "iso3": "GMB",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Bancul",
  "capitalEn": "Banjul",
  "population": 2822093,
  "populationYear": 2025,
  "areaKm2": 11300,
  "currencyTr": "Dalasi",
  "currencyEn": "Dalasi",
  "currencyCode": "GMD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "220",
  "tld": ".gm",
  "neighbours": 1,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "yeşil",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "green",
  "white"
  ],
  "leakRoots": [
  "gambiya",
  "gambia"
  ]
  },
  "bf": {
  "code": "bf",
  "iso3": "BFA",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Vagadugu",
  "capitalEn": "Ouagadougou",
  "population": 24074580,
  "populationYear": 2025,
  "areaKm2": 274200,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XOF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "226",
  "tld": ".bf",
  "neighbours": 6,
  "flagColorsTr": [
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "green"
  ],
  "leakRoots": [
  "burkina",
  "faso"
  ]
  },
  "cf": {
  "code": "cf",
  "iso3": "CAF",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Bangui",
  "capitalEn": "Bangui",
  "population": 5513282,
  "populationYear": 2025,
  "areaKm2": 622984,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XAF",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "236",
  "tld": ".cf",
  "neighbours": 6,
  "flagColorsTr": [
  "sarı",
  "beyaz",
  "yeşil",
  "mavi"
  ],
  "flagColorsEn": [
  "yellow",
  "white",
  "green",
  "blue"
  ],
  "leakRoots": [
  "orta",
  "afrika",
  "cumhuriyeti",
  "central",
  "african",
  "republic",
  "orta afrika"
  ]
  },
  "ss": {
  "code": "ss",
  "iso3": "SSD",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Juba",
  "capitalEn": "Juba",
  "population": 12188788,
  "populationYear": 2025,
  "areaKm2": 644329,
  "currencyTr": "Lira",
  "currencyEn": "Pound",
  "currencyCode": "SSP",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "211",
  "tld": ".ss",
  "neighbours": 6,
  "flagColorsTr": [
  "mavi",
  "siyah",
  "yeşil",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "black",
  "green",
  "red"
  ],
  "leakRoots": [
  "guney",
  "sudan",
  "south",
  "guney sudan",
  "south sudan"
  ]
  },
  "ls": {
  "code": "ls",
  "iso3": "LSO",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Afrika’nın güneyi",
  "regionEn": "Southern Africa",
  "capitalTr": "Maseru",
  "capitalEn": "Maseru",
  "population": 2363325,
  "populationYear": 2025,
  "areaKm2": 30355,
  "currencyTr": "Loti",
  "currencyEn": "Loti",
  "currencyCode": "LSL",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "266",
  "tld": ".ls",
  "neighbours": 1,
  "flagColorsTr": [
  "beyaz",
  "mavi",
  "yeşil"
  ],
  "flagColorsEn": [
  "white",
  "blue",
  "green"
  ],
  "leakRoots": [
  "lesotho",
  "sotho"
  ]
  },
  "sz": {
  "code": "sz",
  "iso3": "SWZ",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Afrika’nın güneyi",
  "regionEn": "Southern Africa",
  "capitalTr": "Mbabane",
  "capitalEn": "Mbabane",
  "population": 1256174,
  "populationYear": 2025,
  "areaKm2": 17363,
  "currencyTr": "Lilangeni",
  "currencyEn": "Lilangeni",
  "currencyCode": "SZL",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "268",
  "tld": ".sz",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "kırmızı",
  "sarı",
  "siyah"
  ],
  "flagColorsEn": [
  "blue",
  "red",
  "yellow",
  "black"
  ],
  "leakRoots": [
  "esvatini",
  "eswatini",
  "swazi"
  ]
  },
  "ad": {
  "code": "ad",
  "iso3": "AND",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Andorra la Vella",
  "capitalEn": "Andorra la Vella",
  "population": 82904,
  "populationYear": 2025,
  "areaKm2": 468,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Katalanca",
  "languageEn": "Catalan",
  "languageCode": "ca",
  "callingCode": "376",
  "tld": ".ad",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "sarı",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "yellow",
  "blue"
  ],
  "leakRoots": [
  "andorra"
  ]
  },
  "li": {
  "code": "li",
  "iso3": "LIE",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Vaduz",
  "capitalEn": "Vaduz",
  "population": 41024,
  "populationYear": 2025,
  "areaKm2": 160,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "CHF",
  "languageTr": "Almanca",
  "languageEn": "German",
  "languageCode": "de",
  "callingCode": "423",
  "tld": ".li",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "blue"
  ],
  "leakRoots": [
  "lihtenstayn",
  "liechtenstein"
  ]
  },
  "mc": {
  "code": "mc",
  "iso3": "MCO",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Monako",
  "capitalEn": "Monaco",
  "population": 38341,
  "populationYear": 2025,
  "areaKm2": 1.95,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Fransızca",
  "languageEn": "French",
  "languageCode": "fr",
  "callingCode": "377",
  "tld": ".mc",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "monako",
  "monaco"
  ]
  },
  "sm": {
  "code": "sm",
  "iso3": "SMR",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "San Marino",
  "capitalEn": "San Marino",
  "population": 34109,
  "populationYear": 2025,
  "areaKm2": 61.2,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "İtalyanca",
  "languageEn": "Italian",
  "languageCode": "it",
  "callingCode": "378",
  "tld": ".sm",
  "neighbours": 1,
  "flagColorsTr": [
  "beyaz",
  "turkuaz"
  ],
  "flagColorsEn": [
  "white",
  "light blue"
  ],
  "leakRoots": [
  "san",
  "marino",
  "san marino"
  ]
  },
  "mt": {
  "code": "mt",
  "iso3": "MLT",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Güney Avrupa",
  "regionEn": "Southern Europe",
  "capitalTr": "Valetta",
  "capitalEn": "Valletta",
  "population": 579704,
  "populationYear": 2025,
  "areaKm2": 316,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Maltaca",
  "languageEn": "Maltese",
  "languageCode": "mt",
  "callingCode": "356",
  "tld": ".mt",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "white"
  ],
  "leakRoots": [
  "malta"
  ]
  },
  "lu": {
  "code": "lu",
  "iso3": "LUX",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Batı Avrupa",
  "regionEn": "Western Europe",
  "capitalTr": "Lüksemburg",
  "capitalEn": "Luxembourg",
  "population": 686970,
  "populationYear": 2025,
  "areaKm2": 2586,
  "currencyTr": "Euro",
  "currencyEn": "Euro",
  "currencyCode": "EUR",
  "languageTr": "Lüksemburgca",
  "languageEn": "Luxembourgish",
  "languageCode": "lb",
  "callingCode": "352",
  "tld": ".lu",
  "neighbours": 3,
  "flagColorsTr": [
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "luksemburg",
  "luxembourg"
  ]
  },
  "md": {
  "code": "md",
  "iso3": "MDA",
  "continentTr": "Avrupa",
  "continentEn": "Europe",
  "regionTr": "Doğu Avrupa",
  "regionEn": "Eastern Europe",
  "capitalTr": "Kişinev",
  "capitalEn": "Chisinau",
  "population": 2360527,
  "populationYear": 2025,
  "areaKm2": 33843,
  "currencyTr": "Leu",
  "currencyEn": "Leu",
  "currencyCode": "MDL",
  "languageTr": "Rumence",
  "languageEn": "Romanian",
  "languageCode": "ro",
  "callingCode": "373",
  "tld": ".md",
  "neighbours": 2,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "sarı",
  "turuncu"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "yellow",
  "orange"
  ],
  "leakRoots": [
  "moldova",
  "moldov"
  ]
  },
  "gq": {
  "code": "gq",
  "iso3": "GNQ",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Malabo",
  "capitalEn": "Malabo",
  "population": 1938431,
  "populationYear": 2025,
  "areaKm2": 28051,
  "currencyTr": "CFA frangı",
  "currencyEn": "Franc",
  "currencyCode": "XAF",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "240",
  "tld": ".gq",
  "neighbours": 2,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "beyaz",
  "mavi"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "white",
  "blue"
  ],
  "leakRoots": [
  "ekvator",
  "ginesi",
  "equatorial",
  "guinea",
  "ekvator ginesi",
  "equatorial guinea"
  ]
  },
  "km": {
  "code": "km",
  "iso3": "COM",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Moroni",
  "capitalEn": "Moroni",
  "population": 882847,
  "populationYear": 2025,
  "areaKm2": 2170,
  "currencyTr": "Frang",
  "currencyEn": "Franc",
  "currencyCode": "KMF",
  "languageTr": "Arapça",
  "languageEn": "Arabic",
  "languageCode": "ar",
  "callingCode": "269",
  "tld": ".km",
  "neighbours": 0,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "blue",
  "white"
  ],
  "leakRoots": [
  "komorlar",
  "comoros",
  "komor"
  ]
  },
  "bz": {
  "code": "bz",
  "iso3": "BLZ",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "Belmopan",
  "capitalEn": "Belmopan",
  "population": 422924,
  "populationYear": 2025,
  "areaKm2": 22966,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "BZD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "501",
  "tld": ".bz",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "beyaz",
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "blue",
  "white",
  "red",
  "green"
  ],
  "leakRoots": [
  "belize"
  ]
  },
  "gy": {
  "code": "gy",
  "iso3": "GUY",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Georgetown",
  "capitalEn": "Georgetown",
  "population": 835986,
  "populationYear": 2025,
  "areaKm2": 214970,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "GYD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "592",
  "tld": ".gy",
  "neighbours": 3,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "sarı",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "yellow",
  "white"
  ],
  "leakRoots": [
  "guyana"
  ]
  },
  "sr": {
  "code": "sr",
  "iso3": "SUR",
  "continentTr": "Güney Amerika",
  "continentEn": "South America",
  "regionTr": "Güney Amerika",
  "regionEn": "South America",
  "capitalTr": "Paramaribo",
  "capitalEn": "Paramaribo",
  "population": 639850,
  "populationYear": 2025,
  "areaKm2": 163270,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "SRD",
  "languageTr": "Felemenkçe",
  "languageEn": "Dutch",
  "languageCode": "nl",
  "callingCode": "597",
  "tld": ".sr",
  "neighbours": 3,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "beyaz"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "white"
  ],
  "leakRoots": [
  "surinam",
  "suriname"
  ]
  },
  "tt": {
  "code": "tt",
  "iso3": "TTO",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Port of Spain",
  "capitalEn": "Port of Spain",
  "population": 1367764,
  "populationYear": 2025,
  "areaKm2": 5128,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "TTD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 868",
  "tld": ".tt",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "white"
  ],
  "leakRoots": [
  "trinidad",
  "tobago",
  "and"
  ]
  },
  "bs": {
  "code": "bs",
  "iso3": "BHS",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Nassau",
  "capitalEn": "Nassau",
  "population": 403033,
  "populationYear": 2025,
  "areaKm2": 13940,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "BSD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 242",
  "tld": ".bs",
  "neighbours": 0,
  "flagColorsTr": [
  "turkuaz",
  "siyah",
  "sarı"
  ],
  "flagColorsEn": [
  "light blue",
  "black",
  "yellow"
  ],
  "leakRoots": [
  "bahamalar",
  "bahamas",
  "bahama"
  ]
  },
  "bb": {
  "code": "bb",
  "iso3": "BRB",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Bridgetown",
  "capitalEn": "Bridgetown",
  "population": 282623,
  "populationYear": 2025,
  "areaKm2": 431,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "BBD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 246",
  "tld": ".bb",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "barbados"
  ]
  },
  "do": {
  "code": "do",
  "iso3": "DOM",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Santo Domingo",
  "capitalEn": "Santo Domingo",
  "population": 11520487,
  "populationYear": 2025,
  "areaKm2": 48730,
  "currencyTr": "Peso",
  "currencyEn": "Peso",
  "currencyCode": "DOP",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "1 809",
  "tld": ".do",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "white"
  ],
  "leakRoots": [
  "dominik",
  "cumhuriyeti",
  "dominican",
  "republic"
  ]
  },
  "ht": {
  "code": "ht",
  "iso3": "HTI",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Port-au-Prince",
  "capitalEn": "Port-au-Prince",
  "population": 11906095,
  "populationYear": 2025,
  "areaKm2": 27750,
  "currencyTr": "Gurd",
  "currencyEn": "Gourde",
  "currencyCode": "HTG",
  "languageTr": "Haiti Kreyolü",
  "languageEn": "Haitian Creole",
  "languageCode": "ht",
  "callingCode": "509",
  "tld": ".ht",
  "neighbours": 1,
  "flagColorsTr": [
  "mavi",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "red"
  ],
  "leakRoots": [
  "haiti"
  ]
  },
  "ni": {
  "code": "ni",
  "iso3": "NIC",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "Managua",
  "capitalEn": "Managua",
  "population": 7007502,
  "populationYear": 2025,
  "areaKm2": 129494,
  "currencyTr": "Kordoba",
  "currencyEn": "Cordoba",
  "currencyCode": "NIO",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "505",
  "tld": ".ni",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "white"
  ],
  "leakRoots": [
  "nikaragua",
  "nicaragua"
  ]
  },
  "cr": {
  "code": "cr",
  "iso3": "CRI",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "San Jose",
  "capitalEn": "San Jose",
  "population": 5152950,
  "populationYear": 2025,
  "areaKm2": 51100,
  "currencyTr": "Kolon",
  "currencyEn": "Colon",
  "currencyCode": "CRC",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "506",
  "tld": ".cr",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "white",
  "red"
  ],
  "leakRoots": [
  "kosta",
  "rika",
  "costa",
  "rica",
  "kosta rika",
  "costa rica"
  ]
  },
  "pa": {
  "code": "pa",
  "iso3": "PAN",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "Panama",
  "capitalEn": "Panama City",
  "population": 4571189,
  "populationYear": 2025,
  "areaKm2": 78200,
  "currencyTr": "Balboa",
  "currencyEn": "Balboa",
  "currencyCode": "PAB",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "507",
  "tld": ".pa",
  "neighbours": 2,
  "flagColorsTr": [
  "beyaz",
  "mavi",
  "kırmızı"
  ],
  "flagColorsEn": [
  "white",
  "blue",
  "red"
  ],
  "leakRoots": [
  "panama"
  ]
  },
  "gt": {
  "code": "gt",
  "iso3": "GTM",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "Guatemala",
  "capitalEn": "Guatemala City",
  "population": 18687881,
  "populationYear": 2025,
  "areaKm2": 108890,
  "currencyTr": "Quetzal",
  "currencyEn": "Quetzal",
  "currencyCode": "GTQ",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "502",
  "tld": ".gt",
  "neighbours": 4,
  "flagColorsTr": [
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "white"
  ],
  "leakRoots": [
  "guatemala"
  ]
  },
  "hn": {
  "code": "hn",
  "iso3": "HND",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "Tegucigalpa",
  "capitalEn": "Tegucigalpa",
  "population": 11005850,
  "populationYear": 2025,
  "areaKm2": 112090,
  "currencyTr": "Lempira",
  "currencyEn": "Lempira",
  "currencyCode": "HNL",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "504",
  "tld": ".hn",
  "neighbours": 3,
  "flagColorsTr": [
  "turkuaz",
  "beyaz"
  ],
  "flagColorsEn": [
  "light blue",
  "white"
  ],
  "leakRoots": [
  "honduras"
  ]
  },
  "sv": {
  "code": "sv",
  "iso3": "SLV",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Orta Amerika",
  "regionEn": "Central America",
  "capitalTr": "San Salvador",
  "capitalEn": "San Salvador",
  "population": 6365503,
  "populationYear": 2025,
  "areaKm2": 21040,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "USD",
  "languageTr": "İspanyolca",
  "languageEn": "Spanish",
  "languageCode": "es",
  "callingCode": "503",
  "tld": ".sv",
  "neighbours": 2,
  "flagColorsTr": [
  "mavi",
  "beyaz"
  ],
  "flagColorsEn": [
  "blue",
  "white"
  ],
  "leakRoots": [
  "salvador"
  ]
  },
  "ag": {
  "code": "ag",
  "iso3": "ATG",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "St. John's",
  "capitalEn": "St. John's",
  "population": 94209,
  "populationYear": 2025,
  "areaKm2": 443,
  "currencyTr": "Doğu Karayip doları",
  "currencyEn": "Dollar",
  "currencyCode": "XCD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 268",
  "tld": ".ag",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "antigua",
  "barbuda",
  "and"
  ]
  },
  "lc": {
  "code": "lc",
  "iso3": "LCA",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Castries",
  "capitalEn": "Castries",
  "population": 180149,
  "populationYear": 2025,
  "areaKm2": 616,
  "currencyTr": "Doğu Karayip doları",
  "currencyEn": "Dollar",
  "currencyCode": "XCD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 758",
  "tld": ".lc",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "sarı"
  ],
  "flagColorsEn": [
  "blue",
  "yellow"
  ],
  "leakRoots": [
  "saint",
  "lucia"
  ]
  },
  "gd": {
  "code": "gd",
  "iso3": "GRD",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "St. George's",
  "capitalEn": "St. George's",
  "population": 117303,
  "populationYear": 2025,
  "areaKm2": 344,
  "currencyTr": "Doğu Karayip doları",
  "currencyEn": "Dollar",
  "currencyCode": "XCD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 473",
  "tld": ".gd",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "sarı",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "yellow",
  "green"
  ],
  "leakRoots": [
  "grenada"
  ]
  },
  "dm": {
  "code": "dm",
  "iso3": "DMA",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Roseau",
  "capitalEn": "Roseau",
  "population": 65871,
  "populationYear": 2025,
  "areaKm2": 754,
  "currencyTr": "Doğu Karayip doları",
  "currencyEn": "Dollar",
  "currencyCode": "XCD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 767",
  "tld": ".dm",
  "neighbours": 0,
  "flagColorsTr": [
  "yeşil",
  "kırmızı",
  "sarı",
  "siyah"
  ],
  "flagColorsEn": [
  "green",
  "red",
  "yellow",
  "black"
  ],
  "leakRoots": [
  "dominika",
  "dominica"
  ]
  },
  "kn": {
  "code": "kn",
  "iso3": "KNA",
  "continentTr": "Kuzey Amerika",
  "continentEn": "North America",
  "regionTr": "Karayipler",
  "regionEn": "Caribbean",
  "capitalTr": "Basseterre",
  "capitalEn": "Basseterre",
  "population": 46922,
  "populationYear": 2025,
  "areaKm2": 261,
  "currencyTr": "Doğu Karayip doları",
  "currencyEn": "Dollar",
  "currencyCode": "XCD",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "1 869",
  "tld": ".kn",
  "neighbours": 0,
  "flagColorsTr": [
  "siyah",
  "kırmızı",
  "yeşil",
  "sarı"
  ],
  "flagColorsEn": [
  "black",
  "red",
  "green",
  "yellow"
  ],
  "leakRoots": [
  "saint",
  "kitts",
  "nevis",
  "and"
  ]
  },
  "st": {
  "code": "st",
  "iso3": "STP",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Orta Afrika",
  "regionEn": "Middle Africa",
  "capitalTr": "Sao Tome",
  "capitalEn": "Sao Tome",
  "population": 240254,
  "populationYear": 2025,
  "areaKm2": 1001,
  "currencyTr": "Dobra",
  "currencyEn": "Dobra",
  "currencyCode": "STN",
  "languageTr": "Portekizce",
  "languageEn": "Portuguese",
  "languageCode": "pt",
  "callingCode": "239",
  "tld": ".st",
  "neighbours": 0,
  "flagColorsTr": [
  "yeşil",
  "sarı",
  "kırmızı"
  ],
  "flagColorsEn": [
  "green",
  "yellow",
  "red"
  ],
  "leakRoots": [
  "sao",
  "tome",
  "prinsipe",
  "and",
  "principe",
  "sao tome"
  ]
  },
  "sc": {
  "code": "sc",
  "iso3": "SYC",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Victoria",
  "capitalEn": "Victoria",
  "population": 122730,
  "populationYear": 2025,
  "areaKm2": 455,
  "currencyTr": "Rupi",
  "currencyEn": "Rupee",
  "currencyCode": "SCR",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "248",
  "tld": ".sc",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "sarı",
  "beyaz"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "yellow",
  "white"
  ],
  "leakRoots": [
  "seyseller",
  "seychelles",
  "seysel"
  ]
  },
  "mu": {
  "code": "mu",
  "iso3": "MUS",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Doğu Afrika",
  "regionEn": "Eastern Africa",
  "capitalTr": "Port Louis",
  "capitalEn": "Port Louis",
  "population": 1243741,
  "populationYear": 2025,
  "areaKm2": 2040,
  "currencyTr": "Rupi",
  "currencyEn": "Rupee",
  "currencyCode": "MUR",
  "languageTr": "İngilizce",
  "languageEn": "English",
  "languageCode": "en",
  "callingCode": "230",
  "tld": ".mu",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "mavi",
  "sarı",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "blue",
  "yellow",
  "green"
  ],
  "leakRoots": [
  "mauritius",
  "morityus"
  ]
  },
  "mv": {
  "code": "mv",
  "iso3": "MDV",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Male",
  "capitalEn": "Male",
  "population": 529676,
  "populationYear": 2025,
  "areaKm2": 300,
  "currencyTr": "Rufiyaa",
  "currencyEn": "Rufiyaa",
  "currencyCode": "MVR",
  "languageTr": "Divehi",
  "languageEn": "Dhivehi",
  "languageCode": "dv",
  "callingCode": "960",
  "tld": ".mv",
  "neighbours": 0,
  "flagColorsTr": [
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "red",
  "green"
  ],
  "leakRoots": [
  "maldivler",
  "maldives",
  "maldiv"
  ]
  },
  "bt": {
  "code": "bt",
  "iso3": "BTN",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Güney Asya",
  "regionEn": "Southern Asia",
  "capitalTr": "Timbu",
  "capitalEn": "Thimphu",
  "population": 796682,
  "populationYear": 2025,
  "areaKm2": 38390,
  "currencyTr": "Ngultrum",
  "currencyEn": "Ngultrum",
  "currencyCode": "BTN",
  "languageTr": "Dzongka",
  "languageEn": "Dzongkha",
  "languageCode": "dz",
  "callingCode": "975",
  "tld": ".bt",
  "neighbours": 2,
  "flagColorsTr": [
  "sarı",
  "turuncu",
  "beyaz"
  ],
  "flagColorsEn": [
  "yellow",
  "orange",
  "white"
  ],
  "leakRoots": [
  "butan",
  "bhutan",
  "dzongka"
  ]
  },
  "tl": {
  "code": "tl",
  "iso3": "TLS",
  "continentTr": "Okyanusya",
  "continentEn": "Oceania",
  "regionTr": "Güneydoğu Asya",
  "regionEn": "South-Eastern Asia",
  "capitalTr": "Dili",
  "capitalEn": "Dili",
  "population": 1418517,
  "populationYear": 2025,
  "areaKm2": 15007,
  "currencyTr": "Dolar",
  "currencyEn": "Dollar",
  "currencyCode": "USD",
  "languageTr": "Tetumca",
  "languageEn": "Tetum",
  "languageCode": "tet",
  "callingCode": "670",
  "tld": ".tl",
  "neighbours": 1,
  "flagColorsTr": [
  "kırmızı",
  "siyah",
  "sarı"
  ],
  "flagColorsEn": [
  "red",
  "black",
  "yellow"
  ],
  "leakRoots": [
  "dogu",
  "timor",
  "east",
  "tetum"
  ]
  },
  "tj": {
  "code": "tj",
  "iso3": "TJK",
  "continentTr": "Asya",
  "continentEn": "Asia",
  "regionTr": "Orta Asya",
  "regionEn": "Central Asia",
  "capitalTr": "Duşanbe",
  "capitalEn": "Dushanbe",
  "population": 10786734,
  "populationYear": 2025,
  "areaKm2": 143100,
  "currencyTr": "Somoni",
  "currencyEn": "Somoni",
  "currencyCode": "TJS",
  "languageTr": "Tacikçe",
  "languageEn": "Tajik",
  "languageCode": "tg",
  "callingCode": "992",
  "tld": ".tj",
  "neighbours": 4,
  "flagColorsTr": [
  "beyaz",
  "kırmızı",
  "yeşil"
  ],
  "flagColorsEn": [
  "white",
  "red",
  "green"
  ],
  "leakRoots": [
  "tacikistan",
  "tajikistan",
  "tacik"
  ]
  },
  "cv": {
  "code": "cv",
  "iso3": "CPV",
  "continentTr": "Afrika",
  "continentEn": "Africa",
  "regionTr": "Batı Afrika",
  "regionEn": "Western Africa",
  "capitalTr": "Praia",
  "capitalEn": "Praia",
  "population": 527326,
  "populationYear": 2025,
  "areaKm2": 4033,
  "currencyTr": "Esküdo",
  "currencyEn": "Escudo",
  "currencyCode": "CVE",
  "languageTr": "Portekizce",
  "languageEn": "Portuguese",
  "languageCode": "pt",
  "callingCode": "238",
  "tld": ".cv",
  "neighbours": 0,
  "flagColorsTr": [
  "mavi",
  "beyaz",
  "kırmızı"
  ],
  "flagColorsEn": [
  "blue",
  "white",
  "red"
  ],
  "leakRoots": [
  "cape",
  "verde",
  "cape verde",
  "yesil burun",
  "cabo verde"
  ]
  }
  }
