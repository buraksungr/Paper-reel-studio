/**
 * v1.3.0 — Template Yükle: yerel dosya seçiciden gelen .xlsx/.xls/.csv
 * dosyasını satır matrisine çevirir (SheetJS). CSV'de Türkçe Excel'in
 * windows-1254 kaydına UTF-8 strict → fallback ile dayanıklıyız.
 */
import * as XLSX from 'xlsx'
import { parseDelimited } from '@shared/importBuilder'
import type { RowsMatrix } from '@shared/importBuilder'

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
  const first = wb.SheetNames[0]
  if (!first) return []
  const sheet = wb.Sheets[first]
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' }) as unknown as unknown[][]
  return matrix.map((row) => (Array.isArray(row) ? row : []).map((c) => String(c ?? '').trim()))
}
