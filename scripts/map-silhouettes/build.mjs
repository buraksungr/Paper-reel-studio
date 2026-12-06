#!/usr/bin/env node
/**
 * v1.6.0 — HARİTA TANI: ÇEVRIMDIŞI ÜLKE SİLUETİ ÜRETECİ.
 *
 * Bu betik YALNIZCA GELİŞTİRME zamanında çalışır (scripts/country-facts/build.mjs
 * ile aynı mantık). Ürün derlemesi (build:all) bu betiğe BAĞIMLI DEĞİLDİR:
 * ürettiği `src/shared/mapShapesData.ts` depoda saklanır, böylece şablon
 * internetsiz ve ₺0 çalışır.
 *
 * KAYNAK ve LİSANS
 *   data/map-silhouettes/countries-50m.json
 *     → `world-atlas@2.0.2` (Mike Bostock) — ISC lisansı
 *     → içindeki sınır verisi Natural Earth 4.1.0 — KAMU MALI (public domain)
 *     Lisans metinleri: data/map-silhouettes/LICENSE-world-atlas.txt (ISC) ve
 *     assets/data/MAP-SILHOUETTES-LICENSE.txt (dağıtılan atıf notu).
 *   Ülke kodları: src/shared/flags.ts (uygulamanın kendi tablosu, 178 ülke).
 *
 * NE ÜRETİR?
 *   Her ülke için KENDİ ÇERÇEVESİNE oturtulmuş, tek renkle doldurulmaya hazır
 *   bir siluet: 0..1000 aralığında tamsayı koordinatlar (y aşağı doğru).
 *   • Ekvatoryal düzeltme: x, ülkenin merkez enleminin kosinüsüyle ölçeklenir;
 *     böylece en-boy oranı BOZULMAZ.
 *   • Tek örnek ölçek (uniform): 1000 birim, ülkenin UZUN kenarına verilir.
 *     Küçük ada ülkeleri de aynı çerçeveyi doldurur → video otomatik yakınlaşır.
 *   • 180. boylamı aşan ülkeler (Rusya, Fiji, Kiribati, Yeni Zelanda)
 *     merkez boylama göre "açılır"; siluet parçalanmaz.
 *   • Ülkenin en büyük kara parçasının %0,5'inden küçük halkalar atılır
 *     (gürültü adacıkları); ana kütle ve belirgin adalar korunur.
 *
 * Çalıştırma:  node scripts/map-silhouettes/build.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SOURCE = join(ROOT, 'data/map-silhouettes/countries-50m.json')
const FLAGS_TS = join(ROOT, 'src/shared/flags.ts')
const OUT_TS = join(ROOT, 'src/shared/mapShapesData.ts')

/** Siluetin normalize edildiği kare kenarı (tamsayı koordinat üst sınırı). */
const BOX = 1000
/** Ana kütlenin bu oranından küçük halkalar atılır. */
const MIN_RING_AREA_RATIO = 0.005
/** Kaynak veri kümesinin sürümü (Natural Earth / world-atlas). */
const SOURCE_VERSION = 'world-atlas@2.0.2 (Natural Earth 4.1.0)'
const RETRIEVED = '2026-11-28'

/* ------------------------------------------------------------------ */
/* 1) TopoJSON çözümü (bağımlılık YOK — quantized biçim elle çözülür)   */
/* ------------------------------------------------------------------ */

/** Quantized arc'ları coğrafi boylam/enlem dizilerine çevirir. */
function decodeArcs(topo) {
  const { scale, translate } = topo.transform ?? { scale: [1, 1], translate: [0, 0] }
  return topo.arcs.map((arc) => {
    let x = 0
    let y = 0
    const out = []
    for (const point of arc) {
      x += point[0]
      y += point[1]
      out.push([x * scale[0] + translate[0], y * scale[1] + translate[1]])
    }
    return out
  })
}

function arcPoints(arcs, index) {
  const arc = index < 0 ? arcs[~index].slice().reverse() : arcs[index]
  return arc
}

/** Bir halkanın (arc indeksi listesi) noktalarını birleştirir. */
function ringPoints(arcs, ring) {
  const points = []
  for (const index of ring) {
    const arc = arcPoints(arcs, index)
    for (let i = 0; i < arc.length; i++) {
      // halkalar uç uca bağlıdır: tekrar eden kavşak noktasını atla
      if (points.length && i === 0) continue
      points.push(arc[i])
    }
  }
  return points
}

/** Geometry → halka listesi (Polygon ve MultiPolygon). */
function geometryRings(arcs, geometry) {
  if (geometry.type === 'Polygon') return geometry.arcs.map((ring) => ringPoints(arcs, ring))
  if (geometry.type === 'MultiPolygon') return geometry.arcs.flat().map((ring) => ringPoints(arcs, ring))
  return []
}

/* ------------------------------------------------------------------ */
/* 2) İzdüşüm + normalize                                              */
/* ------------------------------------------------------------------ */

const rad = (deg) => (deg * Math.PI) / 180

/** Halka alanı (derece² cinsinden, mutlak). */
function ringArea(ring) {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]
    const [x2, y2] = ring[(i + 1) % ring.length]
    sum += x1 * y2 - x2 * y1
  }
  return Math.abs(sum) / 2
}

/**
 * Boylamları bir merkez boylama göre "açar": 180/-180 sınırını aşan ülkelerde
 * siluetin parçalanmasını engeller.
 */
function unwrapRings(rings) {
  const first = rings[0]?.[0]
  if (!first) return rings
  const ref = first[0]
  return rings.map((ring) =>
    ring.map(([lon, lat]) => {
      let l = lon
      while (l - ref > 180) l -= 360
      while (l - ref < -180) l += 360
      return [l, lat]
    })
  )
}

/**
 * Halkaları 0..BOX karesine oturtur. En-boy oranı korunur (uniform ölçek +
 * enlem kosinüs düzeltmesi), y ekseni aşağı bakar.
 */
function projectRings(rings) {
  const flat = rings.flat()
  if (!flat.length) return null
  const lats = flat.map((p) => p[1])
  const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2
  const kx = Math.max(0.12, Math.cos(rad(centerLat))) // kutuplara yakın bozulmayı sınırla
  const scaled = rings.map((ring) => ring.map(([lon, lat]) => [lon * kx, lat]))
  const xs = scaled.flat().map((p) => p[0])
  const ys = scaled.flat().map((p) => p[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const width = Math.max(...xs) - minX
  const height = Math.max(...ys) - minY
  const span = Math.max(width, height)
  if (!(span > 0)) return null
  const maxY = Math.max(...ys)
  const factor = BOX / span
  return {
    rings: scaled.map((ring) => ring.map(([x, y]) => [Math.round((x - minX) * factor), Math.round((maxY - y) * factor)])),
    /** Çerçeve içindeki gerçek kapsama (video ortalamak için kullanır) */
    fill: Math.round((Math.min(width, height) / span) * 100) / 100,
    /** En büyük halkanın alanı (aynı koda birden fazla geometri düşerse seçim için) */
    area: Math.max(...rings.map((ring) => ringArea(ring))),
    centerLat: Math.round(centerLat * 10) / 10
  }
}

/** Küçük gürültü halkalarını ayıklar (ana kütle her zaman kalır). */
function filterRings(rings) {
  if (rings.length <= 1) return rings
  const areas = rings.map((ring) => ringArea(ring))
  const largest = Math.max(...areas)
  const kept = rings.filter((_ring, i) => areas[i] >= largest * MIN_RING_AREA_RATIO)
  return kept.length ? kept : [rings[areas.indexOf(largest)]]
}

/* ------------------------------------------------------------------ */
/* 3) Ad → ISO alpha-2 eşlemesi (flags.ts + takma ad tablosu)           */
/* ------------------------------------------------------------------ */

/** world-atlas `properties.name` → flags.ts kodu (birebir eşleşmeyenler). */
const NAME_ALIASES = {
  'United States of America': 'us',
  'United States Virgin Islands': 'vi',
  'Dem. Rep. Korea': 'kp',
  'Korea': 'kr',
  'Republic of Korea': 'kr',
  'Bosnia and Herz.': 'ba',
  'Czechia': 'cz',
  'Czech Rep.': 'cz',
  "Côte d'Ivoire": 'ci',
  'Ivory Coast': 'ci',
  'W. Sahara': 'eh',
  'Western Sahara': 'eh',
  'Central African Rep.': 'cf',
  'Dem. Rep. Congo': 'cd',
  'Congo': 'cg',
  'Republic of the Congo': 'cg',
  'Eq. Guinea': 'gq',
  'Dominican Rep.': 'do',
  'S. Sudan': 'ss',
  'South Sudan': 'ss',
  'Solomon Is.': 'sb',
  'New Caledonia': 'nc',
  'New Zealand': 'nz',
  'Papua New Guinea': 'pg',
  'Timor-Leste': 'tl',
  'East Timor': 'tl',
  'Myanmar': 'mm',
  'Burma': 'mm',
  'Laos': 'la',
  "Lao PDR": 'la',
  'Vietnam': 'vn',
  'Viet Nam': 'vn',
  'Moldova': 'md',
  'Republic of Moldova': 'md',
  'Macedonia': 'mk',
  'North Macedonia': 'mk',
  'Tanzania': 'tz',
  'United Rep. of Tanzania': 'tz',
  'Russia': 'ru',
  'Russian Federation': 'ru',
  'Syria': 'sy',
  'Iran': 'ir',
  'Venezuela': 've',
  'Bolivia': 'bo',
  'Brunei': 'bn',
  'Micronesia': 'fm',
  'Falkland Is.': 'fk',
  'Falkland Islands': 'fk',
  'Fr. S. Antarctic Lands': 'tf',
  'French Southern and Antarctic Lands': 'tf',
  'Greenland': 'gl',
  'Palestine': 'ps',
  'State of Palestine': 'ps',
  'Somaliland': 'so',
  'Kosovo': 'xk',
  'N. Cyprus': 'cy',
  'Northern Cyprus': 'cy',
  'Cyprus': 'cy',
  'eSwatini': 'sz',
  'Swaziland': 'sz',
  'Eswatini': 'sz',
  'Cabo Verde': 'cv',
  'Cape Verde': 'cv',
  'São Tomé and Principe': 'st',
  'Sao Tome and Principe': 'st',
  'Comoros': 'km',
  'Seychelles': 'sc',
  'Maldives': 'mv',
  'Mauritius': 'mu',
  'Trinidad and Tobago': 'tt',
  'Antigua and Barb.': 'ag',
  'Saint Lucia': 'lc',
  'St. Lucia': 'lc',
  'Barbados': 'bb',
  'Grenada': 'gd',
  'St. Vin. and Gren.': 'vc',
  'Saint Vincent and the Grenadines': 'vc',
  'Dominica': 'dm',
  'Saint Kitts and Nevis': 'kn',
  'St. Kitts and Nevis': 'kn',
  'Bahamas': 'bs',
  'The Bahamas': 'bs',
  'Jamaica': 'jm',
  'Haiti': 'ht',
  'Cuba': 'cu',
  'Puerto Rico': 'pr',
  'Vanuatu': 'vu',
  'Samoa': 'ws',
  'Tonga': 'to',
  'Kiribati': 'ki',
  'Tuvalu': 'tv',
  'Nauru': 'nr',
  'Palau': 'pw',
  'Marshall Is.': 'mh',
  'Marshall Islands': 'mh',
  'Fiji': 'fj',
  'Iceland': 'is',
  'Malta': 'mt',
  'Bahrain': 'bh',
  'Qatar': 'qa',
  'Kuwait': 'kw',
  'Oman': 'om',
  'Yemen': 'ye',
  'Jordan': 'jo',
  'Lebanon': 'lb',
  'Israel': 'il',
  'Egypt': 'eg',
  'Libya': 'ly',
  'Tunisia': 'tn',
  'Algeria': 'dz',
  'Morocco': 'ma',
  'Mauritania': 'mr',
  'Mali': 'ml',
  'Niger': 'ne',
  'Chad': 'td',
  'Sudan': 'sd',
  'Ethiopia': 'et',
  'Eritrea': 'er',
  'Djibouti': 'dj',
  'Somalia': 'so',
  'Kenya': 'ke',
  'Uganda': 'ug',
  'Rwanda': 'rw',
  'Burundi': 'bi',
  'Zambia': 'zm',
  'Zimbabwe': 'zw',
  'Malawi': 'mw',
  'Mozambique': 'mz',
  'Madagascar': 'mg',
  'Namibia': 'na',
  'Botswana': 'bw',
  'Lesotho': 'ls',
  'South Africa': 'za',
  'Angola': 'ao',
  'Gabon': 'ga',
  'Cameroon': 'cm',
  'Nigeria': 'ng',
  'Benin': 'bj',
  'Togo': 'tg',
  'Ghana': 'gh',
  'Guinea': 'gn',
  'Guinea-Bissau': 'gw',
  'Senegal': 'sn',
  'Gambia': 'gm',
  'The Gambia': 'gm',
  'Sierra Leone': 'sl',
  'Liberia': 'lr',
  'Burkina Faso': 'bf',
  'Turkey': 'tr',
  'Türkiye': 'tr',
  'Greece': 'gr',
  'Albania': 'al',
  'Bulgaria': 'bg',
  'Romania': 'ro',
  'Serbia': 'rs',
  'Republic of Serbia': 'rs',
  'Croatia': 'hr',
  'Slovenia': 'si',
  'Hungary': 'hu',
  'Slovakia': 'sk',
  'Poland': 'pl',
  'Belarus': 'by',
  'Ukraine': 'ua',
  'Lithuania': 'lt',
  'Latvia': 'lv',
  'Estonia': 'ee',
  'Finland': 'fi',
  'Sweden': 'se',
  'Norway': 'no',
  'Denmark': 'dk',
  'Germany': 'de',
  'Netherlands': 'nl',
  'Belgium': 'be',
  'Luxembourg': 'lu',
  'France': 'fr',
  'Switzerland': 'ch',
  'Austria': 'at',
  'Italy': 'it',
  'Spain': 'es',
  'Portugal': 'pt',
  'Ireland': 'ie',
  'United Kingdom': 'gb',
  'China': 'cn',
  'India': 'in',
  'Pakistan': 'pk',
  'Bangladesh': 'bd',
  'Nepal': 'np',
  'Bhutan': 'bt',
  'Sri Lanka': 'lk',
  'Afghanistan': 'af',
  'Tajikistan': 'tj',
  'Turkmenistan': 'tm',
  'Uzbekistan': 'uz',
  'Kyrgyzstan': 'kg',
  'Kazakhstan': 'kz',
  'Mongolia': 'mn',
  'Cambodia': 'kh',
  'Thailand': 'th',
  'Malaysia': 'my',
  'Singapore': 'sg',
  'Indonesia': 'id',
  'Philippines': 'ph',
  'Japan': 'jp',
  'Taiwan': 'tw',
  'Georgia': 'ge',
  'Armenia': 'am',
  'Azerbaijan': 'az',
  'Iraq': 'iq',
  'Saudi Arabia': 'sa',
  'United Arab Emirates': 'ae',
  'Canada': 'ca',
  'Mexico': 'mx',
  'Guatemala': 'gt',
  'Belize': 'bz',
  'Honduras': 'hn',
  'El Salvador': 'sv',
  'Nicaragua': 'ni',
  'Costa Rica': 'cr',
  'Panama': 'pa',
  'Colombia': 'co',
  'Ecuador': 'ec',
  'Peru': 'pe',
  'Chile': 'cl',
  'Argentina': 'ar',
  'Uruguay': 'uy',
  'Paraguay': 'py',
  'Brazil': 'br',
  'Guyana': 'gy',
  'Suriname': 'sr',
  'Australia': 'au',
  'Antarctica': 'aq'
}

function normalizeName(name) {
  return String(name ?? '')
    .toLocaleLowerCase('en-US')
    .replace(/[^a-z]+/g, '')
}

/** flags.ts içindeki { code, countryEn } çiftlerini okur. */
async function readFlagsTable() {
  const text = await readFile(FLAGS_TS, 'utf8')
  const rows = []
  const pattern = /\{\s*code:\s*'([a-z]{2})'\s*,\s*country:\s*'([^']*)'\s*,\s*countryEn:\s*'([^']*)'/g
  let match
  while ((match = pattern.exec(text)) !== null) {
    rows.push({ code: match[1], country: match[2], countryEn: match[3] })
  }
  return rows
}

/* ------------------------------------------------------------------ */
/* 4) Sıkı kodlama                                                     */
/* ------------------------------------------------------------------ */

/**
 * Halkayı kısa bir dizeye indirger: ilk nokta mutlak, sonrakiler FARK
 * (delta) olarak 36 tabanında yazılır. Örnek: "12,340|1|2|-3|1"
 */
function encodeRing(ring) {
  if (!ring.length) return ''
  const parts = [`${ring[0][0].toString(36)},${ring[0][1].toString(36)}`]
  for (let i = 1; i < ring.length; i++) {
    parts.push((ring[i][0] - ring[i - 1][0]).toString(36))
    parts.push((ring[i][1] - ring[i - 1][1]).toString(36))
  }
  return parts.join('|')
}

/* ------------------------------------------------------------------ */
/* 5) Ana akış                                                         */
/* ------------------------------------------------------------------ */

async function main() {
  const topo = JSON.parse(await readFile(SOURCE, 'utf8'))
  const flags = await readFlagsTable()
  const byEnglish = new Map()
  for (const row of flags) {
    byEnglish.set(normalizeName(row.countryEn), row.code)
    byEnglish.set(normalizeName(row.country), row.code)
  }
  const byAlias = new Map()
  for (const [name, code] of Object.entries(NAME_ALIASES)) byAlias.set(normalizeName(name), code)

  const arcs = decodeArcs(topo)
  const geometries = topo.objects.countries.geometries
  const shapes = new Map()
  const unmatched = []
  const skipped = []

  for (const geometry of geometries) {
    const name = geometry.properties?.name ?? ''
    const key = normalizeName(name)
    let code = byEnglish.get(key) ?? byAlias.get(key)
    if (!code) {
      unmatched.push(`${geometry.id}:${name}`)
      continue
    }
    if (!flags.some((row) => row.code === code)) {
      skipped.push(`${name} → ${code} (flags.ts'te yok)`)
      continue
    }
    const rings = filterRings(unwrapRings(geometryRings(arcs, geometry)))
    const projected = projectRings(rings)
    if (!projected || !projected.rings.length) {
      skipped.push(`${name} → ${code} (izdüşüm boş)`)
      continue
    }
    const encoded = projected.rings.map(encodeRing).filter(Boolean).join(';')
    if (!encoded) {
      skipped.push(`${name} → ${code} (kodlama boş)`)
      continue
    }
    // aynı koda birden fazla geometri düşerse (ör. denizaşırı topraklar) EN
    // BÜYÜK olanı tut: ana kara parçası silueti temsil etsin
    const previous = shapes.get(code)
    if (previous && previous.area >= projected.area) continue
    shapes.set(code, { path: encoded, fill: projected.fill, lat: projected.centerLat, name, area: projected.area })
  }

  const codes = flags.map((row) => row.code).filter((code) => shapes.has(code))
  const missing = flags.filter((row) => !shapes.has(row.code)).map((row) => `${row.code} (${row.countryEn})`)

  const lines = []
  lines.push('/**')
  lines.push(' * v1.6.0 — HARİTA TANI: ÜLKE SİLUETLERİ (ÜRETİLMİŞ DOSYA).')
  lines.push(' *')
  lines.push(' * BU DOSYAYI ELLE DÜZENLEMEYİN. Üreteç: node scripts/map-silhouettes/build.mjs')
  lines.push(' *')
  lines.push(` * Kaynak: ${SOURCE_VERSION}`)
  lines.push(` *   • world-atlas — ISC lisansı (Mike Bostock)`)
  lines.push(' *   • Natural Earth — KAMU MALI (public domain)')
  lines.push(' *   Ayrıntılar: assets/data/MAP-SILHOUETTES-LICENSE.txt')
  lines.push(` * Depoya alınma tarihi: ${RETRIEVED}`)
  lines.push(' *')
  lines.push(' * Biçim: her ülke 0..1000 aralığında tamsayı koordinatlara oturtulmuştur')
  lines.push(' * (y aşağı doğru, en-boy oranı korunur, x enlem kosinüsüyle düzeltilir).')
  lines.push(' * Halkalar ";" ile, noktalar 36 tabanında FARK kodlamasıyla ayrılır;')
  lines.push(' * ilk nokta "x,y" biçiminde mutlaktır. Çözümleyici: shared/mapShapes.ts')
  lines.push(' */')
  lines.push("import type { MapShape } from './mapShapes'")
  lines.push('')
  lines.push('/** Kaynak veri kümesi sürümü (künyede/denetimde kullanılır). */')
  lines.push(`export const MAP_SOURCE_VERSION = ${JSON.stringify(SOURCE_VERSION)}`)
  lines.push('')
  lines.push('/** Kaynakların depoya alındığı tarih. */')
  lines.push(`export const MAP_SOURCE_RETRIEVED = ${JSON.stringify(RETRIEVED)}`)
  lines.push('')
  lines.push('/** Siluetin normalize edildiği kare kenarı. */')
  lines.push(`export const MAP_BOX = ${BOX}`)
  lines.push('')
  lines.push('/** ISO 3166-1 alpha-2 (küçük harf) → siluet. */')
  lines.push('export const MAP_SHAPES: Readonly<Record<string, MapShape>> = {')
  for (const code of codes) {
    const shape = shapes.get(code)
    lines.push(
      `  ${JSON.stringify(code)}: { path: ${JSON.stringify(shape.path)}, fill: ${shape.fill}, lat: ${shape.lat}, source: ${JSON.stringify(shape.name)} },`
    )
  }
  lines.push('}')
  lines.push('')
  await writeFile(OUT_TS, lines.join('\n'), 'utf8')

  const bytes = Buffer.byteLength(lines.join('\n'), 'utf8')
  console.log(`✓ ${OUT_TS}`)
  console.log(`  ülke: ${codes.length} / ${flags.length}  •  boyut: ${(bytes / 1024).toFixed(1)} KB`)
  console.log(`  geometri: ${geometries.length}  •  eşleşmeyen: ${unmatched.length}  •  atlanan: ${skipped.length}`)
  if (unmatched.length) console.log(`  EŞLEŞMEYEN: ${unmatched.join(', ')}`)
  if (skipped.length) console.log(`  ATLANAN: ${skipped.join(', ')}`)
  if (missing.length) console.log(`  flags.ts'te olup silueti olmayan: ${missing.join(', ')}`)
}

main().catch((error) => {
  console.error('Siluet üretimi başarısız:', error?.message ?? error)
  process.exit(1)
})
