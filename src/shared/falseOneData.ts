/**
 * v1.6.0 — YANLIŞ HANGİSİ?: ÇEVRIMDIŞI İFADE HAVUZU.
 *
 * TAMAMEN YERELDİR (₺0): yapay zekâ YOK, internet YOK. Yapay zekâ burada
 * kullanılmaz çünkü bu şablonun TÜM değeri doğruluktur: bir ifade yanlış
 * olmak zorundadır ve yanlışın yanlışlığı TARTIŞMASIZ olmalıdır.
 *
 * İÇERİK KURALLARI (hepsi elle denetlenmiştir):
 *   • yalnızca genel kabul görmüş, doğrulanabilir genel kültür (fen, coğrafya,
 *     ölçü birimleri, matematik, beden, hayvanlar, gökyüzü),
 *   • siyaset, din, sağlık tavsiyesi, tedavi/ilaç önerisi ve tartışmalı
 *     güncel konular YOK (kapı testi `v126` yasaklı kalıpları tarar),
 *   • tarih verilmez (bu şablon tarih sorusu değildir),
 *   • her ifade EN ÇOK 10 kelimedir (kodda denetlenir),
 *   • yanlış ifade tek ve belirgindir; diğer ikisi doğrudur.
 *
 * Biçim: [kategori, [A, B, C], yanlışın indeksi, düzeltme cümlesi, zorluklar]
 * `falseIndex` 0 tabanlıdır. Videoda A/B/C harfleri bu sıraya göre verilir,
 * ancak konumlar üretimde KODDA karıştırılır (yanlış hep aynı harfte olmaz).
 */
import type { Difficulty } from './types'

export type FalseOneSeed = readonly [
  string,
  readonly [string, string, string],
  number,
  string,
  ReadonlyArray<Difficulty>
]

/** Havuzun depoya alınma tarihi. */
export const FALSE_ONE_RETRIEVED = '2026-11-28'

export const FALSE_ONE_SEEDS: ReadonlyArray<FalseOneSeed> = [
  [
    'GÖKYÜZÜ',
    ['Güneş bir yıldızdır.', 'Ay, Güneş\u2019ten gelen ışığı yansıtır.', 'Ay kendi ışığını üretir.'],
    2,
    'Ay bir ışık kaynağı değildir; Güneş\u2019ten gelen ışığı yansıtır.',
    ['easy', 'medium']
  ],
  [
    'GÖKYÜZÜ',
    ['Güneş, Dünya\u2019nın etrafında döner.', 'Dünya kendi ekseni etrafında döner.', 'Dünya\u2019nın dönüşü bir gün sürer.'],
    0,
    'Dünya, Güneş\u2019in etrafında döner; tersi değil.',
    ['easy', 'medium']
  ],
  [
    'GEZEGENLER',
    ['Mars "kızıl gezegen" olarak bilinir.', 'Venüs Güneş\u2019e en yakın gezegendir.', 'Jüpiter en büyük gezegendir.'],
    1,
    'Güneş\u2019e en yakın gezegen Merkür\u2019dür.',
    ['easy', 'medium']
  ],
  [
    'GEZEGENLER',
    ['Samanyolu bir gökadadır.', 'Ay, Dünya\u2019dan daha büyüktür.', 'Yıldızlar Güneş gibi gök cisimleridir.'],
    1,
    'Ay, Dünya\u2019nın uydusudur ve ondan çok daha küçüktür.',
    ['easy']
  ],
  [
    'SU',
    ['Su, deniz düzeyinde 100 °C\u2019de kaynar.', 'Buz, sudan daha yoğundur.', 'Su iki hidrojen ve bir oksijenden oluşur.'],
    1,
    'Buz sudan az yoğundur; bu yüzden suyun üstünde yüzer.',
    ['easy', 'medium']
  ],
  [
    'FİZİK',
    ['Işık, sesten daha hızlıdır.', 'Ses boşlukta (vakumda) yayılır.', 'Gök gürültüsü yıldırımdan sonra duyulur.'],
    1,
    'Sesin yayılması için madde gerekir; boşlukta yayılmaz.',
    ['medium', 'hard', 'ultra']
  ],
  [
    'FİZİK',
    ['Bir kilogram demir ile bir kilogram pamuk aynı kütlededir.', 'Ay\u2019da bir insanın kütlesi değişir.', 'Kütle yerçekiminden bağımsızdır.'],
    1,
    'Ay\u2019da değişen ağırlıktır; kütle aynı kalır.',
    ['hard', 'ultra']
  ],
  [
    'FİZİK',
    ['Kanatlar uçağa kaldırma kuvveti sağlar.', 'Tren ray üzerinde ilerler.', 'Helikopterin kanatları sabittir.'],
    2,
    'Helikopterin rotor kanatları dönerek kaldırma kuvveti üretir.',
    ['easy']
  ],
  [
    'KİMYA',
    ['Oksijen yanmayı destekler.', 'Cıva oda sıcaklığında katıdır.', 'Altının kimyasal sembolü Au\u2019dur.'],
    1,
    'Cıva oda sıcaklığında sıvı olan metaldir.',
    ['medium', 'hard']
  ],
  [
    'KİMYA',
    ['Havanın büyük bölümü azot ve oksijendir.', 'Ozon tabakası morötesi ışınları süzer.', 'Atmosferde hiç su buharı bulunmaz.'],
    2,
    'Atmosferde her zaman bir miktar su buharı vardır.',
    ['hard']
  ],
  [
    'BEDEN',
    ['Yetişkin insanda 206 kemik vardır.', 'Kalp dört odacıklıdır.', 'Yetişkin insanda 320 kemik vardır.'],
    2,
    'Yetişkin insan iskeletinde 206 kemik bulunur.',
    ['easy', 'medium']
  ],
  [
    'BEDEN',
    ['İnsanın en büyük organı deridir.', 'Beyin vücudun oksijenini hiç kullanmaz.', 'Soluk borusu havayı akciğere taşır.'],
    1,
    'Beyin, vücudun kullandığı oksijenin yaklaşık beşte birini alır.',
    ['medium', 'hard', 'ultra']
  ],
  [
    'BEDEN',
    ['Kanı vücutta kalp pompalar.', 'Mide besinleri hiç parçalamaz.', 'İnce bağırsak besinleri emer.'],
    1,
    'Mide besinleri hem mekanik hem kimyasal olarak parçalar.',
    ['medium']
  ],
  [
    'HAYVANLAR',
    ['Yunuslar memelidir.', 'Penguenler uçabilen kuşlardır.', 'Yarasalar memelidir.'],
    1,
    'Penguenler kuştur ama uçamaz; yüzmeye uyum sağlamıştır.',
    ['easy', 'medium']
  ],
  [
    'HAYVANLAR',
    ['Arılar bal üretir.', 'Örümceklerin sekiz bacağı vardır.', 'Böceklerin sekiz bacağı vardır.'],
    2,
    'Böceklerin altı bacağı vardır; sekiz bacak örümceklerde görülür.',
    ['easy']
  ],
  [
    'HAYVANLAR',
    ['Köpek balıkları memelidir.', 'Mercanlar denizde yaşar.', 'Okyanus suyu tuzludur.'],
    0,
    'Köpek balıkları memeli değil, balıktır.',
    ['easy', 'medium']
  ],
  [
    'BİTKİLER',
    ['Bitkiler fotosentez yapar.', 'Fotosentez oksijen üretir.', 'Mantarlar fotosentez yapan bitkilerdir.'],
    2,
    'Mantarlar fotosentez yapmaz; ayrı bir canlı âlemidir.',
    ['medium']
  ],
  [
    'BESLENME',
    ['C vitamini turunçgillerde bulunur.', 'Kalsiyum kemik sağlığı için gereklidir.', 'Ekmek en zengin C vitamini kaynağıdır.'],
    2,
    'Ekmek C vitamini kaynağı değildir; turunçgiller ve biber zengindir.',
    ['easy']
  ],
  [
    'COĞRAFYA',
    ['Nil Nehri Afrika\u2019dadır.', 'Amazon Nehri Afrika\u2019dadır.', 'Everest Asya\u2019dadır.'],
    1,
    'Amazon Nehri Güney Amerika\u2019dadır.',
    ['easy']
  ],
  [
    'COĞRAFYA',
    ['Dünya\u2019nın en büyük kıtası Afrika\u2019dır.', 'Pasifik en büyük okyanustur.', 'Dünya yüzeyinin çoğu sudur.'],
    0,
    'En büyük kıta Asya\u2019dır.',
    ['easy', 'medium']
  ],
  [
    'COĞRAFYA',
    ['En küçük okyanus Atlas Okyanusu\u2019dur.', 'Beş büyük okyanus sayılır.', 'Okyanuslar Dünya\u2019nın çoğunu kaplar.'],
    0,
    'En küçük okyanus Arktik (Kuzey Buz) Okyanusu\u2019dur.',
    ['hard', 'ultra']
  ],
  [
    'HARİTA',
    ['Haritada kuzey genellikle yukarıdadır.', 'Ölçek haritadaki küçültme oranını gösterir.', 'Dünya düz haritada bozulmasız çizilir.'],
    2,
    'Küre yüzeyi düzleme bozulmadan aktarılamaz; her haritada bozulma vardır.',
    ['hard', 'ultra']
  ],
  [
    'HAVA',
    ['Bulutlar su damlacıklarından oluşur.', 'Rüzgâr havanın hareketidir.', 'Yıldırım gök gürültüsünden sonra oluşur.'],
    2,
    'Önce yıldırım oluşur; gök gürültüsü ardından duyulur.',
    ['easy', 'medium']
  ],
  [
    'ENERJİ',
    ['Güneş yenilenebilir bir enerji kaynağıdır.', 'Fosil yakıtlar tükenmez bir kaynaktır.', 'Rüzgâr türbinleri elektrik üretir.'],
    1,
    'Fosil yakıtlar tükenebilir kaynaklardır.',
    ['easy', 'medium']
  ],
  [
    'ÖLÇÜ',
    ['Bir kilometre 1000 metredir.', 'Bir kilogram 100 gramdır.', 'Bir saat 60 dakikadır.'],
    1,
    'Bir kilogram 1000 gramdır.',
    ['easy']
  ],
  [
    'ÖLÇÜ',
    ['Bir yılda tam olarak 360 gün vardır.', 'Dünya\u2019nın Güneş etrafındaki turu bir yıldır.', 'Bir gün 24 saattir.'],
    0,
    'Bir yıl 365 gündür; artık yıllarda 366 olur.',
    ['easy']
  ],
  [
    'MATEMATİK',
    ['Üçgenin iç açıları toplamı 180°\u2019dir.', 'Bir asal sayının dört böleni vardır.', 'Sıfır çift bir sayıdır.'],
    1,
    'Asal sayının yalnızca iki böleni vardır: 1 ve kendisi.',
    ['hard', 'ultra']
  ],
  [
    'MATEMATİK',
    ['Bir düzine 12 adettir.', 'Bir karenin dört köşegeni vardır.', 'Çemberin çevresi 2πr\u2019dir.'],
    1,
    'Karenin iki köşegeni vardır.',
    ['easy', 'medium']
  ],
  [
    'MATEMATİK',
    ['Roma rakamlarında sıfır için sembol vardır.', 'Roma rakamında X on değerindedir.', 'Roma rakamında L elli değerindedir.'],
    0,
    'Roma rakam sisteminde sıfırı gösteren bir sembol yoktur.',
    ['medium']
  ],
  [
    'TÜRKİYE',
    ['Türkiye\u2019nin başkenti Ankara\u2019dır.', 'Türkiye\u2019nin en yüksek dağı Erciyes\u2019tir.', 'Boğaziçi Köprüsü İstanbul\u2019dadır.'],
    1,
    'Türkiye\u2019nin en yüksek dağı Ağrı Dağı\u2019dır (5.137 m).',
    ['easy', 'medium']
  ],
  [
    'TÜRKİYE',
    ['Türkiye yedi coğrafi bölgeye ayrılır.', 'Pamukkale travertenleri Denizli\u2019dedir.', 'Türkiye\u2019de yalnızca bir deniz vardır.'],
    2,
    'Türkiye\u2019yi Karadeniz, Marmara, Ege ve Akdeniz çevreler.',
    ['easy']
  ],
  [
    'YAZI',
    ['Türk alfabesinde 29 harf vardır.', 'Türk alfabesinde Q, W ve X harfleri vardır.', 'Latin alfabesi soldan sağa yazılır.'],
    1,
    'Q, W ve X harfleri Türk alfabesinde yer almaz.',
    ['easy', 'medium']
  ],
  [
    'IŞIK',
    ['Beyaz ışık prizmayla renklerine ayrılır.', 'Kırmızı ışık en kısa dalga boyuna sahiptir.', 'Gökkuşağı ışığın kırılmasıyla oluşur.'],
    1,
    'Görünür ışıkta en kısa dalga boyu mordadır.',
    ['hard', 'ultra']
  ],
  [
    'MÜZİK',
    ['Bir oktav sekiz notadan oluşur.', 'Piyanonun siyah tuşları ses üretmez.', 'Gitarın altı teli vardır.'],
    1,
    'Siyah tuşlar diyez ve bemol sesleri üretir.',
    ['easy', 'medium']
  ],
  [
    'SPOR',
    ['Futbolda her takım sahada 11 oyuncuyla oynar.', 'Bir futbol maçı üç devreden oluşur.', 'Basketbolda her takım sahada 5 oyuncuyla oynar.'],
    1,
    'Bir futbol maçı iki devreden oluşur.',
    ['easy']
  ],
  [
    'ASTRONOMİ',
    ['Güneş doğudan doğar.', 'Kutup Yıldızı kuzey yönünü gösterir.', 'Ay\u2019ın evreleri hiç değişmez.'],
    2,
    'Ay\u2019ın evreleri döngüsel olarak değişir; hilalden dolunaya geçer.',
    ['medium', 'hard']
  ]
]
