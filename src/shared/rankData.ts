/**
 * v1.6.0 — BÜYÜKTEN KÜÇÜĞE SIRALA: ÇEVRIMDIŞI VERİ KÜMESİ.
 *
 * TAMAMEN YERELDİR (₺0): yapay zekâ YOK, internet YOK. Bu yüzden sıralanacak
 * değerler TAHMİN DEĞİL, elle derlenmiş ve genel kabul görmüş ölçülerdir
 * (nüfus, yüzölçümü, yükseklik, çap, yoğunluk, erime noktası, sabitler…).
 *
 * DOĞRULUK İLKESİ: SIRA KODDA HESAPLANIR. Bu dosyada yalnızca `value`
 * (karşılaştırılan sayı) ve `display` (ekranda açılan gösterim) durur; hangi
 * satırın kaçıncı olacağı `shared/rank.ts` içinde değerlerden türetilir ve
 * birbirine çok yakın değerler (belirsiz sıralama) REDDEDİLİR. Böylece
 * dosyada yanlış bir `rank` yazılsa bile videoya asla ulaşamaz.
 *
 * Tartışmalı/kesin olmayan ölçüler bilinçli olarak DIŞARIDA bırakılmıştır
 * (ör. "nehir uzunluğu", "şehir nüfusu" tanıma göre değişir).
 *
 * Biçim: [yönerge, yön, birim, [ [ad, değer, gösterim], … ]]
 */
import type { RankDirection } from './types'

export type RankSeedRow = readonly [string, number, string]
export type RankSeed = readonly [string, RankDirection, string, ReadonlyArray<RankSeedRow>]

/** Genel kabul görmüş kaynaklar (künye/denetim için; videoda gösterilmez). */
export const RANK_DATA_SOURCES =
  'Nüfus ve yüzölçümü: BM/Dünya Bankası 2024-2025 tahminleri ve resmî istatistik kurumları (TÜİK). ' +
  'Fiziksel ölçüler (dağ, göl, ada, gezegen, çöl): ansiklopedik genel kabul görmüş değerler. ' +
  'Malzeme özellikleri: standart el kitabı değerleri. Matematik sabitleri: kesin değerler.'

/** Veri kümesinin depoya alınma tarihi. */
export const RANK_DATA_RETRIEVED = '2026-11-28'

export const RANK_SEEDS: ReadonlyArray<RankSeed> = [
  [
    'Bu ülkeleri nüfusuna göre sırala',
    'desc',
    'nüfus',
    [
      ['Hindistan', 1441000000, '1,44 milyar'],
      ['Çin', 1419000000, '1,42 milyar'],
      ['ABD', 347000000, '347 milyon'],
      ['Endonezya', 283000000, '283 milyon']
    ]
  ],
  [
    'Bu illeri nüfusuna göre sırala',
    'desc',
    'il nüfusu',
    [
      ['İstanbul', 15700000, '15,7 milyon'],
      ['Ankara', 5900000, '5,9 milyon'],
      ['İzmir', 4500000, '4,5 milyon'],
      ['Bursa', 3200000, '3,2 milyon']
    ]
  ],
  [
    'Bu Avrupa ülkelerini nüfusuna göre sırala',
    'desc',
    'nüfus',
    [
      ['Rusya', 144000000, '144 milyon'],
      ['Almanya', 84000000, '84 milyon'],
      ['Fransa', 68000000, '68 milyon'],
      ['İtalya', 59000000, '59 milyon']
    ]
  ],
  [
    'Bu ülkeleri yüzölçümüne göre sırala',
    'desc',
    'yüzölçümü',
    [
      ['Rusya', 17100000, '17,1 milyon km²'],
      ['Kanada', 9980000, '9,98 milyon km²'],
      ['ABD', 9830000, '9,83 milyon km²'],
      ['Brezilya', 8510000, '8,51 milyon km²']
    ]
  ],
  [
    'Bu ülkeleri yüzölçümüne göre sırala',
    'desc',
    'yüzölçümü',
    [
      ['Türkiye', 783000, '783 bin km²'],
      ['İspanya', 506000, '506 bin km²'],
      ['Almanya', 357000, '357 bin km²'],
      ['İtalya', 301000, '301 bin km²']
    ]
  ],
  [
    'Bu dağları yüksekliğine göre sırala',
    'desc',
    'yükseklik',
    [
      ['Everest', 8849, '8.849 m'],
      ['Ağrı Dağı', 5137, '5.137 m'],
      ['Mont Blanc', 4808, '4.808 m'],
      ['Uludağ', 2543, '2.543 m']
    ]
  ],
  [
    'Bu Türkiye dağlarını yüksekliğine göre sırala',
    'desc',
    'yükseklik',
    [
      ['Ağrı Dağı', 5137, '5.137 m'],
      ['Süphan Dağı', 4058, '4.058 m'],
      ['Erciyes Dağı', 3917, '3.917 m'],
      ['Uludağ', 2543, '2.543 m']
    ]
  ],
  [
    'Bunları hızına göre sırala',
    'desc',
    'hız',
    [
      ['Ses (havada)', 1235, '1.235 km/s'],
      ['Yolcu uçağı', 900, '900 km/s'],
      ['Formula 1 aracı', 370, '370 km/s'],
      ['Hızlı tren', 320, '320 km/s']
    ]
  ],
  [
    'Bu hayvanları koşu hızına göre sırala',
    'desc',
    'hız',
    [
      ['Çita', 100, '100 km/s'],
      ['At', 70, '70 km/s'],
      ['Tazı', 60, '60 km/s'],
      ['İnsan (rekor)', 44, '44 km/s']
    ]
  ],
  [
    'Bu gezegenleri çapına göre sırala',
    'desc',
    'çap',
    [
      ['Jüpiter', 139820, '139.820 km'],
      ['Satürn', 116460, '116.460 km'],
      ['Dünya', 12742, '12.742 km'],
      ['Mars', 6779, '6.779 km']
    ]
  ],
  [
    'Bu gök cisimlerini çapına göre sırala',
    'desc',
    'çap',
    [
      ['Güneş', 1392700, '1,39 milyon km'],
      ['Jüpiter', 139820, '139.820 km'],
      ['Dünya', 12742, '12.742 km'],
      ['Ay', 3475, '3.475 km']
    ]
  ],
  [
    'Bu yapıları yüksekliğine göre sırala',
    'desc',
    'yükseklik',
    [
      ['Burj Khalifa', 828, '828 m'],
      ['Shanghai Tower', 632, '632 m'],
      ['Mekke Saat Kulesi', 601, '601 m'],
      ['One World Trade', 541, '541 m']
    ]
  ],
  [
    'Bu kuleleri yüksekliğine göre sırala',
    'desc',
    'yükseklik',
    [
      ['Eyfel Kulesi', 330, '330 m'],
      ['Big Ben', 96, '96 m'],
      ['Galata Kulesi', 67, '67 m'],
      ['Pisa Kulesi', 56, '56 m']
    ]
  ],
  [
    'Bu maddeleri yoğunluğuna göre sırala',
    'desc',
    'yoğunluk',
    [
      ['Altın', 19.3, '19,3 g/cm³'],
      ['Demir', 7.9, '7,9 g/cm³'],
      ['Alüminyum', 2.7, '2,7 g/cm³'],
      ['Su', 1.0, '1,0 g/cm³']
    ]
  ],
  [
    'Bu metalleri erime noktasına göre sırala',
    'desc',
    'erime noktası',
    [
      ['Tungsten', 3422, '3.422 °C'],
      ['Demir', 1538, '1.538 °C'],
      ['Altın', 1064, '1.064 °C'],
      ['Alüminyum', 660, '660 °C']
    ]
  ],
  [
    'Bu gölleri yüzölçümüne göre sırala',
    'desc',
    'alan',
    [
      ['Hazar Gölü', 371000, '371 bin km²'],
      ['Superior Gölü', 82100, '82 bin km²'],
      ['Victoria Gölü', 68800, '69 bin km²'],
      ['Baykal Gölü', 31700, '32 bin km²']
    ]
  ],
  [
    'Bu adaları yüzölçümüne göre sırala',
    'desc',
    'alan',
    [
      ['Grönland', 2166000, '2,17 milyon km²'],
      ['Yeni Gine', 785000, '785 bin km²'],
      ['Borneo', 743000, '743 bin km²'],
      ['Madagaskar', 587000, '587 bin km²']
    ]
  ],
  [
    'Bu çölleri yüzölçümüne göre sırala',
    'desc',
    'alan',
    [
      ['Sahra', 9200000, '9,2 milyon km²'],
      ['Arabistan Çölü', 2330000, '2,33 milyon km²'],
      ['Gobi', 1295000, '1,3 milyon km²'],
      ['Kalahari', 900000, '900 bin km²']
    ]
  ],
  [
    'Bu matematik sabitlerini büyüklüğüne göre sırala',
    'desc',
    'değer',
    [
      ['π (pi)', 3.14159, '3,14'],
      ['e (Euler)', 2.71828, '2,72'],
      ['√3', 1.73205, '1,73'],
      ['√2', 1.41421, '1,41']
    ]
  ],
  [
    'Bu sayı basamaklarını büyüklüğüne göre sırala',
    'desc',
    'değer',
    [
      ['Trilyon', 1e12, '10¹²'],
      ['Milyar', 1e9, '10⁹'],
      ['Milyon', 1e6, '10⁶'],
      ['Bin', 1e3, '10³']
    ]
  ],
  [
    'Bu ülkeleri nüfus yoğunluğuna göre sırala',
    'desc',
    'kişi/km²',
    [
      ['Bangladeş', 1300, '1.300 kişi/km²'],
      ['Hindistan', 470, '470 kişi/km²'],
      ['Türkiye', 110, '110 kişi/km²'],
      ['Rusya', 9, '9 kişi/km²']
    ]
  ],
  [
    'Bu ülkeleri nüfusuna göre KÜÇÜKTEN BÜYÜĞE sırala',
    'asc',
    'nüfus',
    [
      ['Vatikan', 800, '800 kişi'],
      ['Nauru', 12000, '12 bin'],
      ['San Marino', 34000, '34 bin'],
      ['Monako', 39000, '39 bin']
    ]
  ],
  [
    'Bu illeri rakımına göre sırala',
    'desc',
    'rakım',
    [
      ['Erzurum', 1900, '1.900 m'],
      ['Kars', 1750, '1.750 m'],
      ['Ankara', 900, '900 m'],
      ['İstanbul', 40, '40 m']
    ]
  ],
  [
    'Bu gök cisimlerini Dünya\u2019ya en yakın oldukları uzaklığa göre sırala',
    'desc',
    'uzaklık',
    [
      ['Güneş', 149600000, '149,6 milyon km'],
      ['Mars', 55000000, '55 milyon km'],
      ['Venüs', 38000000, '38 milyon km'],
      ['Ay', 384400, '384 bin km']
    ]
  ],
  [
    'Bu okyanusları ortalama derinliğine göre sırala',
    'desc',
    'derinlik',
    [
      ['Pasifik', 4280, '4.280 m'],
      ['Hint', 3741, '3.741 m'],
      ['Atlas', 3646, '3.646 m'],
      ['Arktik', 1205, '1.205 m']
    ]
  ],
  [
    'Bunları ağırlığına göre KÜÇÜKTEN BÜYÜĞE sırala',
    'asc',
    'kütle',
    [
      ['Bir aspirin tableti', 0.0005, '0,5 g'],
      ['Bir elma', 0.2, '200 g'],
      ['Bir karpuz', 8, '8 kg'],
      ['Bir otomobil', 1400, '1.400 kg']
    ]
  ]
]
