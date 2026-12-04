/**
 * Atasözü / Deyim Tamamla — ÇEVRIMDIŞI başlangıç listesi.
 *
 * Buradaki atasözleri ve deyimler GELENEKSEL halk ürünleridir: anonimdir,
 * tek bir yazara ait değildir ve kamusal maldır (telifsiz). Kaynak olarak
 * yaygın Türk atasözü derlemelerindeki ortak kalıplar kullanılmıştır; hiçbir
 * ticari derleme metni kopyalanmamıştır.
 *
 * Kullanım:
 *   • AI üretimi hata verirse / tüm sağlayıcılar başarısız olursa bu liste
 *     devreye girer (₺0, internetsiz, kesintisiz yayın).
 *   • Listeden alınan atasözlerinde eksik kelime TEK bir kelimedir ve atasözünün
 *     içinde yalnızca BİR kez geçer (proverbPromptFor bu kuralı doğrular).
 */
import type { ProverbItem } from './types'

/** [atasözünün tamamı, eksik kelime] */
export const OFFLINE_PROVERBS: ReadonlyArray<readonly [string, string]> = [
  /* ---- atasözleri ---- */
  ['Damlaya damlaya göl olur', 'göl'],
  ['Sakla samanı, gelir zamanı', 'zamanı'],
  ['Bir elin nesi var, iki elin sesi var', 'sesi'],
  ['Acele işe şeytan karışır', 'şeytan'],
  ['Ağaç yaşken eğilir', 'eğilir'],
  ['Ayağını yorganına göre uzat', 'uzat'],
  ['Balık baştan kokar', 'kokar'],
  ['Bakarsan bağ, bakmazsan dağ olur', 'dağ'],
  ['Besle kargayı, oysun gözünü', 'gözünü'],
  ['Bir mıh bir nal kurtarır, bir nal bir at kurtarır', 'at'],
  ['Boş çuval dik durmaz', 'dik'],
  ['Can boğazdan gelir', 'boğazdan'],
  ['Çivi çiviyi söker', 'söker'],
  ['Davulun sesi uzaktan hoş gelir', 'hoş'],
  ['Denize düşen yılana sarılır', 'sarılır'],
  ['Dost acı söyler', 'acı'],
  ['Düşmez kalkmaz bir Allah', 'Allah'],
  ['El elin eşeğini türkü çağırarak arar', 'türkü'],
  ['Evdeki hesap çarşıya uymaz', 'çarşıya'],
  ['Fare deliğe sığmamış, bir de kuyruğuna kabak bağlamış', 'kabak'],
  ['Görünen köy kılavuz istemez', 'kılavuz'],
  ['Gülü seven dikenine katlanır', 'dikenine'],
  ['Güneş balçıkla sıvanmaz', 'sıvanmaz'],
  ['Hazıra dağ dayanmaz', 'dağ'],
  ['Her koyun kendi bacağından asılır', 'bacağından'],
  ['Her işin başı sağlık', 'sağlık'],
  ['İki aslan bir posta sığmaz', 'posta'],
  ['İki karpuz bir koltuğa sığmaz', 'koltuğa'],
  ['İki ölç, bir biç', 'biç'],
  ['İşleyen demir ışıldar', 'ışıldar'],
  ['Keçi geberse de kuyruğunu indirmez', 'indirmez'],
  ['Kedinin boynuna ciğer asılmaz', 'asılmaz'],
  ['Keskin sirke küpüne zarar', 'küpüne'],
  ['Kızım sana söylüyorum, gelinim sen anla', 'gelinim'],
  ['Komşu komşunun külüne muhtaç', 'külüne'],
  ['Korkunun ecele faydası yok', 'faydası'],
  ['Körle yatan şaşı kalkar', 'şaşı'],
  ['Kurt dumanlı havayı sever', 'dumanlı'],
  ['Kurt kocayınca köpeğin maskarası olur', 'maskarası'],
  ['Mal canın yongasıdır', 'yongasıdır'],
  ['Meyve veren ağaç taşlanır', 'taşlanır'],
  ['Minareyi çalan kılıfını hazırlar', 'kılıfını'],
  ['Ne ekersen onu biçersin', 'ekersen'],
  ['Olanla ölene çare yok', 'çare'],
  ['Öfkeyle kalkan zararla oturur', 'zararla'],
  ['Perşembenin gelişi çarşambadan bellidir', 'bellidir'],
  ['Pilavdan dönenin kaşığı kırılsın', 'kırılsın'],
  ['Sakınılan göze çöp batar', 'çöp'],
  ['Serçe kadar eti var, kazan kadar derdi var', 'derdi'],
  ['Söz gümüşse sükut altındır', 'altındır'],
  ['Su akarken testi doldurulur', 'testi'],
  ['Su testisi su yolunda kırılır', 'yolunda'],
  ['Şeriatın kestiği parmak acımaz', 'acımaz'],
  ['Taşıma su ile değirmen dönmez', 'değirmen'],
  ['Tatlı dil yılanı deliğinden çıkarır', 'tatlı'],
  ['Üzüm üzüme baka baka kararır', 'kararır'],
  ['Yalnız taş duvar olmaz', 'duvar'],
  ['Yanlış hesap Bağdat\u2019tan döner', 'Bağdat\u2019tan'],
  ['Yazın gölge hoş, kışın çuval boş', 'boş'],
  ['Yedisinde ne ise yetmişinde de odur', 'yetmişinde'],
  ['Zararın neresinden dönersen kardır', 'kardır'],
  ['Zorla güzellik olmaz', 'güzellik'],
  ['Ak akçe kara gün içindir', 'akçe'],
  ['Aklın yolu birdir', 'birdir'],
  ['Aş taşınca kepçeye paha olmaz', 'kepçeye'],
  ['At binenin, kılıç kuşananın', 'kuşananın'],
  ['Ateş olmayan yerden duman çıkmaz', 'duman'],
  ['Az veren candan, çok veren maldan', 'candan'],
  ['Bir taşla iki kuş vurulur', 'kuş'],
  ['Çalma kapıyı, çalarlar kapını', 'kapıyı'],
  ['Dikensiz gül olmaz', 'gül'],
  ['Düşenin dostu olmaz', 'dostu'],
  ['Eşeğe altın semer vursalar, eşek yine eşektir', 'semer'],
  ['Gönül kimi severse güzel odur', 'severse'],
  ['Hak gelince batıl gider', 'batıl'],
  ['İki gönül bir olunca samanlık seyran olur', 'samanlık'],
  ['Kedi uzanamadığı ciğere pis der', 'uzanamadığı'],
  ['Kelin ayıbını takke örter', 'takke'],
  ['Kılıç kınını kesmez', 'kınını'],
  ['Kimsenin ahı kimsede kalmaz', 'ahı'],
  ['Köprüyü geçene kadar ayıya dayı de', 'dayı'],
  ['Ne doğrarsan aşına, o çıkar kaşığına', 'kaşığına'],
  ['Otu çek, köküne bak', 'köküne'],
  ['Ölmüş eşek kurttan korkmaz', 'kurttan'],
  ['Rüzgar eken fırtına biçer', 'fırtına'],
  ['Sabreden derviş muradına ermiş', 'derviş'],
  ['Su uyur, düşman uyumaz', 'düşman'],
  ['Sürüden ayrılanı kurt kapar', 'kapar'],
  ['Taş düştüğü yerde ağırdır', 'ağırdır'],
  ['Tok açın halinden anlamaz', 'anlamaz'],
  ['Üzümü ye, bağını sorma', 'bağını'],
  ['Yalancının mumu yatsıya kadar yanar', 'yatsıya'],
  ['Yiğit düştüğü yerden kalkar', 'kalkar'],
  ['Aç ayı oynamaz', 'oynamaz'],
  ['Ağırdan alan kazanır', 'kazanır'],
  ['Bana arkadaşını söyle, sana kim olduğunu söyleyeyim', 'arkadaşını'],
  ['Bugünün işini yarına bırakma', 'yarına'],
  ['Cana gelecek mala gelsin', 'mala'],
  ['Çabuk parlayan çabuk söner', 'söner'],
  ['Dağ dağa kavuşmaz, insan insana kavuşur', 'kavuşmaz'],
  ['Derdini söylemeyen derman bulamaz', 'derman'],
  ['El öpmekle dudak aşınmaz', 'dudak'],
  ['Geç olsun, güç olmasın', 'güç'],
  ['Güvenme dostuna, saman doldurur postuna', 'postuna'],
  ['Hatırda kalmaz, satırda kalır', 'satırda'],
  ['İşten artmaz, dişten artar', 'dişten'],
  ['Kalp kalbe karşıdır', 'karşıdır'],
  ['Kazanmayanın kazanı kaynamaz', 'kaynamaz'],
  ['Mart kapıdan baktırır, kazma kürek yaktırır', 'yaktırır'],
  ['Nerede hareket, orada bereket', 'bereket'],
  ['Önce can, sonra canan', 'canan'],
  ['Sabrın sonu selamettir', 'selamettir'],
  ['Sona kalan dona kalır', 'dona'],
  ['Şahin küçük ama payını ele vermez', 'payını'],
  ['Tebdil-i mekanda ferahlık vardır', 'ferahlık'],
  ['Ummadığın taş baş yarar', 'baş'],
  ['Yarınki kazancından bugünkü tutumun sorumludur', 'tutumun'],
  ['Yüzü güzel olanın huyu da güzel olur', 'huyu'],
  ['Akılsız başın cezasını ayaklar çeker', 'ayaklar'],
  ['Aza kanaat etmeyen çoğu bulamaz', 'kanaat'],
  ['Bin bilsen de bir bilene danış', 'danış'],
  ['Borç yiyen kesesinden yer', 'kesesinden'],
  ['Damlamayan çatı akmaz', 'çatı'],
  ['Ek tohumun hasını, çekme yiyecek yasını', 'yasını'],
  ['Güzel bürünür, çirkin görünür', 'görünür'],
  ['Her sakallıyı deden sanma', 'deden'],
  ['Kader olmayınca kadir bilinmez', 'kadir'],
  ['Lokma çiğnemeden yutulmaz', 'yutulmaz'],
  ['Ocağın dumanı tüterse ev şen olur', 'dumanı'],
  ['Paranın gittiğine değil, işin bittiğine bak', 'bittiğine'],
  ['Söz var, iş bitirir; söz var, baş yitirir', 'yitirir'],
  ['Vakitsiz öten horozun başını keserler', 'horozun'],
  ['Yatan aslandan, gezen tilki yeğdir', 'tilki'],
  /* ---- deyimler ---- */
  ['Etekleri zil çalmak', 'zil'],
  ['Gözden düşmek', 'düşmek'],
  ['Başına iş açmak', 'iş'],
  ['Yüreği ağzına gelmek', 'ağzına'],
  ['Dilinde tüy bitmek', 'tüy'],
  ['Kulak kesilmek', 'kesilmek'],
  ['Ağzı kulaklarına varmak', 'kulaklarına'],
  ['Eline su dökememek', 'dökememek'],
  ['İpe un sermek', 'un'],
  ['Ağzından bakla kaçırmak', 'bakla'],
  ['Küplere binmek', 'binmek'],
  ['Sıfırı tüketmek', 'sıfırı'],
  ['Baltayı taşa vurmak', 'taşa'],
  ['Çam devirmek', 'devirmek'],
  ['Yürekleri ağızlara getirmek', 'ağızlara'],
  ['Aklı başından gitmek', 'başından'],
  ['Kanı donmak', 'donmak'],
  ['Damarına basmak', 'damarına'],
  ['Göz kırpmadan yapmak', 'kırpmadan'],
  ['Sabrı taşmak', 'taşmak'],
  ['Başı göğe ermek', 'göğe'],
  ['Yüzüne gözüne bulaştırmak', 'bulaştırmak'],
  ['Elden ayaktan düşmek', 'ayaktan'],
  ['Göz gezdirmek', 'gezdirmek'],
  ['Kulaklarına inanamamak', 'inanamamak'],
  ['Aklını kaçırmak', 'kaçırmak'],
  ['Yüreği sızlamak', 'sızlamak'],
  ['Derdine ortak aramak', 'ortak']
]

/** Çevrimdışı listede kullanılabilir (tek-geçerli-kelime kuralına uyan) kayıtlar */
function isValidEntry(entry: readonly [string, string]): boolean {
  const [full, answer] = entry
  if (!full || !answer) return false
  if (!/^[a-zA-ZçğıöşüÇĞİÖŞÜâîû\s\u2019,'.;!-]+$/.test(full)) return false
  if (/\s/.test(answer.trim())) return false
  const lower = full.toLocaleLowerCase('tr-TR')
  const needle = answer.toLocaleLowerCase('tr-TR')
  const first = lower.indexOf(needle)
  if (first < 0) return false
  // eksik kelime atasözünde YALNIZCA bir kez geçmeli (başka yerde sızdırmasın)
  return lower.indexOf(needle, first + needle.length) < 0
}

/** Çevrimdışı kayıtları ProverbItem listesine dönüştürür (boşluk "___") */
export function offlineProverbItems(): ProverbItem[] {
  const out: ProverbItem[] = []
  OFFLINE_PROVERBS.forEach((entry, i) => {
    if (!isValidEntry(entry)) return
    const [full, answer] = entry
    const lower = full.toLocaleLowerCase('tr-TR')
    const needle = answer.toLocaleLowerCase('tr-TR')
    const at = lower.indexOf(needle)
    const prompt = `${full.slice(0, at)}___${full.slice(at + answer.length)}`
    out.push({ id: `pv-off-${i + 1}`, prompt: prompt.trim().replace(/\s+/g, ' '), answer })
  })
  return out
}

/** Sayısal denetim: liste en az 100 geçerli kayıt içermelidir (kabul kriteri) */
export const OFFLINE_PROVERB_COUNT = offlineProverbItems().length

/**
 * AI hatası / tüm sağlayıcıların başarısızlığı durumunda yerel yedek.
 * `count` adet benzersiz atasözü döner; liste yetmezse başa sarar (asla
 * sessizce eksik üretmez). `seed` her çağrıda farklı bir başlangıç seçer.
 */
export function fallbackProverbItems(count: number, seed = Date.now(), usedKeys?: Set<string>): ProverbItem[] {
  const pool = offlineProverbItems()
  if (!pool.length) return []
  const want = Math.max(1, Math.floor(count))
  const start = Math.abs(seed) % pool.length
  const fresh: ProverbItem[] = []
  const recycled: ProverbItem[] = []
  for (let i = 0; i < pool.length; i++) {
    const item = pool[(start + i) % pool.length]
    const key = item.prompt.toLocaleLowerCase('tr-TR')
    if (usedKeys?.has(key)) recycled.push({ ...item, id: `${item.id}-${i}` })
    else fresh.push(item)
  }
  const ordered = [...fresh, ...recycled]
  const out: ProverbItem[] = []
  let guard = 0
  while (out.length < want && guard < want * 4) {
    guard++
    out.push(ordered[(out.length) % Math.max(1, ordered.length)])
  }
  return out.slice(0, want)
}
