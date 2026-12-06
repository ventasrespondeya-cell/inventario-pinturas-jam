export type CashClosingExport = {
  id: string
  closing_date: string
  closing_number: number
  cashier_name: string
  cash_currency: 'USD' | 'VES'
  opening_fund: number
  withdrawals: number
  lines: Array<{
    quantity: string | number
    description: string
    mobile?: string | number
    pos?: string | number
    cash?: string | number
    usdt?: string | number
    zelle?: string | number
    binance?: string | number
  }>
  total_mobile: number
  total_pos: number
  total_cash: number
  total_usdt: number
  total_zelle: number
  total_binance: number
  bcv_rate: number
  notes: string | null
  status: 'draft' | 'closed'
  modified_at?: string | null
  modification_count?: number
}

const xmlEscape = (value: unknown) => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

const cell = (value: unknown, numeric = false) => {
  const safe = xmlEscape(value)
  return numeric && safe !== '' && Number.isFinite(Number(value))
    ? `<Cell><Data ss:Type="Number">${Number(value)}</Data></Cell>`
    : `<Cell><Data ss:Type="String">${safe}</Data></Cell>`
}

const row = (values: Array<[unknown, boolean?]>) =>
  `<Row>${values.map(([value, numeric]) => cell(value, numeric)).join('')}</Row>`

const sheet = (name: string, rows: string[]) =>
  `<Worksheet ss:Name="${xmlEscape(name)}"><Table>${rows.join('')}</Table></Worksheet>`

export function buildCashClosingExcelXml(closing: CashClosingExport): string {
  const status = closing.status === 'closed' ? 'Finalizado' : 'Borrador'
  const summary = [
    row([['PINTURAS JAM · CIERRE DE CAJA']]),
    row([['Número de cierre'], [closing.closing_number, true]]),
    row([['Fecha'], [closing.closing_date]]),
    row([['Responsable'], [closing.cashier_name]]),
    row([['Estado'], [status]]),
    row([['Moneda de efectivo'], [closing.cash_currency]]),
    row([['Fondo inicial'], [closing.opening_fund, true]]),
    row([['Salida provisional'], [closing.withdrawals, true]]),
    row([['Tasa BCV (Bs/USD)'], [closing.bcv_rate, true]]),
    row([['Pago móvil (Bs)'], [closing.total_mobile, true]]),
    row([['Punto de venta (Bs)'], [closing.total_pos, true]]),
    row([['Efectivo'], [closing.total_cash, true]]),
    row([['USDT'], [closing.total_usdt, true]]),
    row([['Zelle (USD)'], [closing.total_zelle, true]]),
    row([['Binance (USD)'], [closing.total_binance, true]]),
    row([['Cantidad de renglones'], [closing.lines?.length ?? 0, true]]),
    row([['Modificaciones registradas'], [closing.modification_count ?? 0, true]]),
    row([['Última modificación'], [closing.modified_at ?? '']]),
    row([['Observaciones'], [closing.notes ?? '']]),
    row([['ID de registro'], [closing.id]]),
  ]
  const details = [
    row([['Cantidad'], ['Producto'], ['Pago móvil (Bs)'], ['Punto de venta (Bs)'], [`Efectivo (${closing.cash_currency})`], ['USDT'], ['Zelle (USD)'], ['Binance (USD)']]),
    ...(closing.lines ?? []).map(line => row([
      [line.quantity, true], [line.description], [line.mobile ?? 0, true], [line.pos ?? 0, true],
      [line.cash ?? 0, true], [line.usdt ?? 0, true], [line.zelle ?? 0, true], [line.binance ?? 0, true],
    ])),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${sheet('Resumen', summary)}
${sheet('Detalle', details)}
</Workbook>`
}

export function downloadCashClosingExcel(closing: CashClosingExport) {
  const xml = buildCashClosingExcelXml(closing)
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `Pinturas-JAM-Cierre-${String(closing.closing_number).padStart(3, '0')}-${closing.closing_date}.xls`
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
