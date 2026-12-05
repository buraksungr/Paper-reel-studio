/**
 * v1.3.0 — Template Yükle: yerel dosya seçiciden gelen .xlsx/.xls/.csv
 * dosyasını satır matrisine çevirir (SheetJS). CSV'de Türkçe Excel'in
 * windows-1254 kaydına UTF-8 strict → fallback ile dayanıklıyız.
 */
import * as XLSX from 'xlsx'
import { parseDelimited, sampleCsvFor } from '@shared/importBuilder'
import type { RowsMatrix } from '@shared/importBuilder'
import type { TemplateId } from '@shared/types'

export const SPREADSHEET_ACCEPT = '.xlsx,.xls,.csv'

export async function readSpreadsheetRows(file: File): Promise<RowsMatrix> {
  const buf = new Uint8Array(await file.arrayBuffer())
  const name = file.name.toLocaleLowerCase('tr-TR')
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf)
    } catch {
      text = new TextDecoder('windows-1254').decode(buf)
    }
    return parseDelimited(text)
  }
  const wb = XLSX.read(buf, { type: 'array' })
  // v1.5.2: ÇOK SAYFALI dosyada İLK DOLU SAYFA okunur (kapak/özet sayfaları
  // atlanır); tümü boş satırlardan oluşan satırlar listeden düşer.
  let best: RowsMatrix = []
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name]
    if (!sheet) continue
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' }) as unknown as unknown[][]
    const rows = matrix
      .map((row) => (Array.isArray(row) ? row : []).map((c) => String(c ?? '').trim()))
      .filter((row) => row.some((c) => c !== ''))
    if (rows.length > best.length) best = rows
    if (best.length >= 2) break // başlık + en az bir veri satırı: ilk dolu sayfa kazanır
  }
  return best
}

/**
 * v1.5.2: "Örnek şablon indir" — uygulamanın kendi kabul ettiği sütun
 * adlarıyla doldurulmuş örnek CSV'yi indirir (UTF-8 BOM + ";" → Türkçe Excel
 * uyumlu). Bardakta Top yerel üretildiği için örneği yoktur → false.
 */
export function downloadSampleTemplate(template: TemplateId): boolean {
  const sample = sampleCsvFor(template)
  if (!sample) return false
  try {
    const blob = new Blob([sample.text], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = sample.filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    return true
  } catch {
    return false
  }
}
