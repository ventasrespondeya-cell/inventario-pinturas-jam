'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { CatalogService } from '@/lib/modules/inventory/supabase'
import { downloadCashClosingExcel } from '@/lib/caja/export-excel'

type Line = { id: string; product_id?: string; quantity: string; description: string; mobile: string; pos: string; cash: string; usdt: string; zelle: string; binance: string }
type Closing = { id: string; closing_date: string; closing_number: number; cashier_name: string; cash_currency: 'USD' | 'VES'; opening_fund: number; withdrawals: number; lines: Line[]; total_mobile: number; total_pos: number; total_cash: number; total_usdt: number; total_zelle: number; total_binance: number; bcv_rate: number; notes: string | null; status: 'draft' | 'closed'; inventory_applied_at?: string | null; modified_at?: string | null; modification_count?: number; modified_by?: string | null }

const localDate = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const emptyLine = (): Line => ({ id: crypto.randomUUID(), quantity: '1', description: '', mobile: '', pos: '', cash: '', usdt: '', zelle: '', binance: '' })
const num = (v: string | number | null | undefined) => Number(v ?? 0) || 0
const money = (v: number, currency = 'VES') => new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + (currency === 'USDT' ? ' USDT' : currency === 'USD' ? ' $' : ' Bs.')
const dateLabel = (v: string) => { const p = v.split('-'); return p[2] + '/' + p[1] + '/' + p[0] }

export default function CashPage() {
  const db = useMemo(() => createClient(), [])
  const catalog = useMemo(() => new CatalogService(db), [db])
  const router = useRouter()
  const [today, setToday] = useState('')
  const [ready, setReady] = useState(false)
  const [date, setDate] = useState('')
  const [cashier, setCashier] = useState('')
  const [cashCurrency, setCashCurrency] = useState<'USD' | 'VES'>('USD')
  const [openingFund, setOpeningFund] = useState('0')
  const [withdrawals, setWithdrawals] = useState('0')
  const [withdrawalNote, setWithdrawalNote] = useState('')
  const [rows, setRows] = useState<Line[]>([emptyLine()])
  const [notes, setNotes] = useState('')
  const [closing, setClosing] = useState<Closing | null>(null)
  const [editingClosed, setEditingClosed] = useState(false)
  const [editReason, setEditReason] = useState('')
  const [history, setHistory] = useState<Closing[]>([])
  const [products, setProducts] = useState<Array<{ id: string; name: string; sku?: string | null }>>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [bcvRate, setBcvRate] = useState<number | null>(null)
  const [bcvRateInput, setBcvRateInput] = useState('')
  const [bcvRequired, setBcvRequired] = useState(false)

  const load = useCallback(async () => {
    if (!today) return
    const [{ data: { user }, error: userError }, { data, error: listError }] = await Promise.all([
      db.auth.getUser(),
      db.rpc('jam_daily_closing_list', { p_limit: 40 }),
    ])
    if (userError || !user) { router.replace('/'); return }
    if (listError) { setError(listError.message); setReady(true); return }
    const displayName = String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? user.email ?? 'Usuario')
    setCashier(displayName)
    const { data: rateData, error: rateError } = await db.rpc('jam_purchase_bcv_rate_get', { p_date: today })
    if (rateError || !rateData) { setBcvRate(null); setBcvRequired(true) } else { setBcvRate(Number((rateData as Record<string, unknown>).rate)); setBcvRequired(false) }
    const items = (data ?? []) as Closing[]
    setHistory(items)
    const current = items.find(x => x.closing_date === today)
    if (current) {
      setClosing(current); setDate(current.closing_date); setCashier(current.cashier_name); setCashCurrency(current.cash_currency)
      setOpeningFund(String(current.opening_fund ?? 0)); setWithdrawals(String(current.withdrawals ?? 0))
      setRows((current.lines?.length ? current.lines : [emptyLine()]).map(x => ({ ...x, id: x.id || crypto.randomUUID(), zelle: x.zelle ?? '', binance: x.binance ?? '' })))
      const savedNotes = current.notes ?? ''
      const withdrawalMatch = savedNotes.match(/(?:^|\n)Salida provisional: ([^\n]*)/)
      setWithdrawalNote(withdrawalMatch?.[1] ?? '')
      setNotes(savedNotes.replace(/(?:^|\n)Salida provisional: [^\n]*/, '').trim())
    } else {
      setClosing(null); setDate(today); setOpeningFund('0'); setWithdrawals('0')
      setRows([emptyLine()]); setNotes(''); setWithdrawalNote('')
    }
    setReady(true)
  }, [db, router, today])

  useEffect(() => { setToday(localDate()) }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!ready) return
    let active = true
    catalog.listProducts().then(result => {
      if (!active) return
      if (result.ok) setProducts(result.data as Array<{ id: string; name: string; sku?: string | null }>)
      else setError('No se pudieron cargar los productos del inventario: ' + result.error.message)
    }).catch(error => { if (active) setError(error instanceof Error ? error.message : 'No se pudieron cargar los productos.') })
    return () => { active = false }
  }, [ready, catalog])

  const totals = useMemo(() => rows.reduce((a, r) => ({
    mobile: a.mobile + num(r.mobile), pos: a.pos + num(r.pos), cash: a.cash + num(r.cash), usdt: a.usdt + num(r.usdt), zelle: a.zelle + num(r.zelle), binance: a.binance + num(r.binance),
  }), { mobile: 0, pos: 0, cash: 0, usdt: 0, zelle: 0, binance: 0 }), [rows])
  const editable = !closing || (closing.status === 'draft' && closing.closing_date === today) || editingClosed
  const updateRow = (id: string, field: keyof Omit<Line, 'id'>, value: string) => setRows(old => old.map(r => r.id === id ? { ...r, [field]: value } : r))
  const selectProduct = (id: string, productId: string) => {
    const product = products.find(item => item.id === productId)
    setRows(old => old.map(row => row.id === id ? { ...row, product_id: productId, description: product?.name ?? '' } : row))
  }

  async function save(finalize: boolean) {
    setBusy(true); setError(''); setMessage('')
    try {
      const valid = rows.filter(r => r.description.trim() || r.mobile || r.pos || r.cash || r.usdt || r.zelle || r.binance)
      if (!valid.length) throw new Error('Agrega al menos un producto al detalle.')
      if (valid.some(r => !r.description.trim() || !(r.product_id || products.find(p => p.name === r.description)?.id))) throw new Error('Selecciona cada producto desde el inventario; no escribas una descripción libre.')
      if (valid.some(r => num(r.quantity) <= 0 || [r.mobile, r.pos, r.cash, r.usdt, r.zelle, r.binance].some(v => num(v) < 0))) throw new Error('Revisa las cantidades e importes. No pueden ser negativos ni tener cantidad cero.')
      if (editingClosed && !editReason.trim()) throw new Error('Indica el motivo de la modificación del cierre.')
      if (editingClosed && !finalize) throw new Error('Una modificación debe guardarse como cierre finalizado.')
      if (!bcvRate || bcvRate <= 0) throw new Error('Registra la tasa BCV del día antes de cerrar caja.')
      if (!cashier.trim()) throw new Error('Indica el cajero responsable.')
      if (num(openingFund) < 0 || num(withdrawals) < 0) throw new Error('El fondo y la salida no pueden ser negativos.')
      if (num(withdrawals) > 0 && !withdrawalNote.trim()) throw new Error('Escribe una nota breve para justificar la salida de dinero.')
      const payload = valid.map(({ quantity, description, product_id, mobile, pos, cash, usdt, zelle, binance }) => ({
        product_id: product_id || products.find(p => p.name === description)?.id,
        quantity, description: description.trim(), mobile: mobile || '0', pos: pos || '0', cash: cash || '0', usdt: usdt || '0', zelle: zelle || '0', binance: binance || '0',
      }))
      const { data, error: rpcError } = await db.rpc('jam_daily_closing_save', {
        p_closing_date: date, p_cashier_name: cashier.trim(), p_cash_currency: cashCurrency,
        p_opening_fund: openingFund || '0', p_withdrawals: withdrawals || '0',
        p_lines: payload, p_notes: [notes.trim(), num(withdrawals) > 0 && withdrawalNote.trim() ? 'Salida provisional: ' + withdrawalNote.trim() : ''].filter(Boolean).join('\n'), p_finalize: finalize, p_bcv_rate: bcvRate,
        p_edit_closed: editingClosed, p_edit_reason: editingClosed ? editReason.trim() : null,
      })
      if (rpcError) throw rpcError
      const saved = data as Closing
      setClosing(saved)
      setEditingClosed(false)
      setEditReason('')
      if (finalize) {
        downloadCashClosingExcel(saved)
        setMessage((editingClosed ? 'Modificación guardada. El inventario se ajustó solo por la diferencia.' : 'Cierre finalizado. El inventario se descontó correctamente.') + ' Se descargó automáticamente el Excel del cierre.')
      } else {
        setMessage('Borrador guardado. Puedes seguir editándolo.')
      }
      const { data: latestHistory, error: historyError } = await db.rpc('jam_daily_closing_list', { p_limit: 40 })
      if (!historyError) setHistory((latestHistory ?? []) as Closing[])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el cierre.')
    } finally { setBusy(false) }
  }

  function view(item: Closing) {
    setClosing(item); setEditingClosed(false); setEditReason(''); setDate(item.closing_date); setCashier(item.cashier_name); setCashCurrency(item.cash_currency)
    setOpeningFund(String(item.opening_fund ?? 0)); setWithdrawals(String(item.withdrawals ?? 0))
    setRows((item.lines?.length ? item.lines : [emptyLine()]).map(x => ({ ...x, id: x.id || crypto.randomUUID(), zelle: x.zelle ?? '', binance: x.binance ?? '' })))
    const savedNotes = item.notes ?? ''
    const withdrawalMatch = savedNotes.match(/(?:^|\n)Salida provisional: ([^\n]*)/)
    setWithdrawalNote(withdrawalMatch?.[1] ?? '')
    setNotes(savedNotes.replace(/(?:^|\n)Salida provisional: [^\n]*/, '').trim()); if (item.bcv_rate) setBcvRate(Number(item.bcv_rate)); setError(''); setMessage('')
  }

  if (!ready) return <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-slate-200"><div className="text-center"><div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-orange-500" /><p className="text-sm font-semibold">Preparando tu espacio de caja…</p></div></main>

  async function saveRate() {
    const value = Number(bcvRateInput.replace(',', '.'))
    if (!Number.isFinite(value) || value <= 0) { setError('Introduce una tasa BCV válida.'); return }
    setBusy(true); setError('')
    const { data, error } = await db.rpc('jam_inventory_save_bcv_rate', { p_rate: value, p_effective_at: today, p_source: 'BCV oficial' })
    setBusy(false)
    if (error) { setError(error.message); return }
    setBcvRate(Number((data as Record<string, unknown>).rate)); setBcvRequired(false); setBcvRateInput(''); setMessage('Tasa BCV guardada.')
  }

  const cashLabel = '$'
  if (bcvRequired) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f3f5f8] p-5">
        <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
          <p className="text-xs font-black tracking-widest text-orange-600">PINTURAS JAM</p>
          <h1 className="mt-2 text-2xl font-black">Tasa BCV del día</h1>
          <label className="mt-5 block text-sm font-semibold">1 USD equivale a (Bs.)
            <input autoFocus inputMode="decimal" value={bcvRateInput} onChange={e=>setBcvRateInput(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-4 text-2xl font-bold" placeholder="Ej. 250,00" />
          </label>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <button onClick={()=>void saveRate()} disabled={busy} className="mt-5 w-full rounded-xl bg-orange-600 px-4 py-4 font-bold text-white">{busy ? 'Guardando…' : 'Guardar tasa'}</button>
        </section>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#f3f5f8] px-3 py-5 text-slate-900 sm:px-6 lg:px-8">
      <style jsx global>{'@media print { body { background:white!important } .no-print { display:none!important } .print-sheet { box-shadow:none!important; border:0!important; max-width:none!important } input,textarea,select { border:0!important; background:transparent!important; padding:2px!important } }'}</style>
      <div className="mx-auto max-w-[1500px]">
        <header className="no-print mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-xl font-black text-white shadow-lg shadow-orange-500/20">PJ</div>
            <div><p className="text-[10px] font-black tracking-[.25em] text-orange-600">PINTURAS JAM · ADMINISTRACIÓN</p><h1 className="text-2xl font-black tracking-tight sm:text-3xl">Cierre diario de caja</h1></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => window.print()} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold shadow-sm transition hover:border-slate-300 hover:bg-slate-50">↗ Imprimir</button>
            <button onClick={() => router.push('/operaciones')} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-700">← Operaciones</button>
          </div>
        </header>

        {error && <div role="alert" className="no-print mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</div>}
        {message && <div role="status" className="no-print mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{message}</div>}

        <section className="no-print mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl bg-slate-950 p-4 text-white shadow-sm"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Estado del cierre</p><div className="mt-2 flex items-center justify-between"><strong className="text-xl">{closing?.status === 'closed' ? (Number(closing.modification_count ?? 0) > 0 ? 'Modificado' : 'Finalizado') : closing ? 'En borrador' : 'Sin guardar'}</strong><span className={'rounded-full px-2.5 py-1 text-[10px] font-black uppercase ' + (closing?.status === 'closed' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-orange-400/15 text-orange-300')}>{closing?.status === 'closed' ? 'Cerrado' : 'En proceso'}</span></div></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Pago móvil</p><p className="mt-2 text-2xl font-black tabular-nums">{money(totals.mobile)}</p><p className="mt-1 text-xs text-slate-500">Total registrado en bolívares</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Tasa BCV</p><p className="mt-2 text-2xl font-black tabular-nums">{bcvRate?.toFixed(2) ?? '—'}</p><p className="mt-1 text-xs text-slate-500">Bs. por dólar</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Total dólares / cripto</p><p className="mt-2 text-xl font-black">{money(totals.cash,'USD')}</p><p className="text-xs text-slate-500">USDT {money(totals.usdt,'USDT')} · Zelle {money(totals.zelle,'USD')} · Binance {money(totals.binance,'USD')}</p></div>
        </section>

        <section className="print-sheet overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,.06)]">
          <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 px-5 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div><p className="text-[10px] font-black tracking-[.25em] text-orange-400">PINTURAS JAM / CONTROL DIARIO</p><h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">CIERRE DE CAJA</h2></div>
              <div className="min-w-[145px] rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-right backdrop-blur"><p className="text-[9px] font-bold tracking-[.2em] text-slate-300">NÚMERO DE CIERRE</p><p className="mt-1 text-3xl font-black tabular-nums text-orange-400">#{String(closing?.closing_number ?? '---').padStart(3, '0')}</p><p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">{closing?.status === 'closed' ? (Number(closing.modification_count ?? 0) > 0 ? 'Modificado' : 'Finalizado') : closing ? 'Borrador' : 'Pendiente de guardar'}</p></div>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <label className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-300">Fecha del cierre<input type="date" value={date} disabled={!editable} onChange={e => setDate(e.target.value)} className="mt-1.5 block w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-orange-400 disabled:opacity-60 [color-scheme:dark]" /></label>
              <label className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-300">Cajero / responsable<input value={cashier} disabled={!editable} onChange={e => setCashier(e.target.value)} className="mt-1.5 block w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-orange-400 disabled:opacity-60" /></label>
              
            </div>
          </div>

          <div className="p-4 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-600">01 / Registro</p><h3 className="mt-1 text-xl font-black">Entradas de dinero</h3></div>{editable && <button onClick={() => setRows(old => [...old, emptyLine()])} className="no-print rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-black text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600" >＋ Agregar entrada</button>}</div>
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] border-collapse text-sm">
                  <thead><tr className="bg-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-500"><th className="w-20 border-b border-slate-200 p-3 text-center">Cant.</th><th className="min-w-64 border-b border-slate-200 p-3 text-left">Producto</th><th className="w-32 border-b border-slate-200 p-3 text-right">Pago móvil · Bs.</th><th className="w-32 border-b border-slate-200 p-3 text-right">Efectivo · {cashLabel}</th><th className="w-32 border-b border-slate-200 p-3 text-right">USDT</th><th className="w-32 border-b border-slate-200 p-3 text-right">Zelle · $</th><th className="w-32 border-b border-slate-200 p-3 text-right">Binance · $</th>{editable && <th className="no-print w-12 border-b border-slate-200" />}</tr></thead>
                  <tbody>{rows.map((row, index) => <tr key={row.id} className="border-b border-slate-100 last:border-0 hover:bg-orange-50/30">
                    <td className="border-r border-slate-100 p-1.5"><input aria-label={'Cantidad fila ' + (index + 1)} value={row.quantity} disabled={!editable} onChange={e => updateRow(row.id, 'quantity', e.target.value)} inputMode="decimal" className="w-full rounded-lg bg-slate-50 px-2 py-2.5 text-center font-bold outline-none focus:bg-orange-50 focus:ring-1 focus:ring-orange-300 disabled:opacity-70" /></td>
                    <td className="border-r border-slate-100 p-1.5"><select aria-label={'Producto fila ' + (index + 1)} value={row.product_id || products.find(product => product.name === row.description)?.id || ''} disabled={!editable || products.length === 0} onChange={e => selectProduct(row.id, e.target.value)} className="w-full min-w-56 rounded-lg bg-slate-50 px-3 py-2.5 font-semibold outline-none focus:bg-orange-50 focus:ring-1 focus:ring-orange-300 disabled:opacity-70"><option value="">{products.length ? 'Seleccionar producto…' : 'No hay productos activos'}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}{product.sku ? ' · ' + product.sku : ''}</option>)}</select></td>
                    {(['mobile', 'cash', 'usdt', 'zelle', 'binance'] as const).map(field => <td key={field} className="border-r border-slate-100 p-1.5 last:border-0"><input aria-label={field + ' fila ' + (index + 1)} placeholder="0,00" value={row[field]} disabled={!editable} onChange={e => updateRow(row.id, field, e.target.value)} inputMode="decimal" className="w-full rounded-lg bg-slate-50 px-2 py-2.5 text-right font-semibold tabular-nums outline-none placeholder:text-slate-300 focus:bg-orange-50 focus:ring-1 focus:ring-orange-300 disabled:opacity-70" /></td>)}
                    {editable && <td className="no-print p-1 text-center"><button aria-label="Eliminar fila" onClick={() => setRows(old => old.length > 1 ? old.filter(x => x.id !== row.id) : [emptyLine()])} className="rounded-lg px-2 py-1 text-lg font-bold text-slate-300 transition hover:bg-red-50 hover:text-red-600">×</button></td>}
                  </tr>)}</tbody>
                  <tfoot><tr className="bg-orange-50 text-sm font-black"><td colSpan={2} className="p-3 text-right text-[10px] uppercase tracking-wider text-slate-600">Totales</td><td className="p-3 text-right">{money(totals.mobile)}</td><td className="p-3 text-right">{money(totals.cash,'USD')}</td><td className="p-3 text-right">{money(totals.usdt,'USDT')}</td><td className="p-3 text-right">{money(totals.zelle,'USD')}</td><td className="p-3 text-right">{money(totals.binance,'USD')}</td>{editable && <td className="no-print" />}</tr></tfoot>
                </table>
              </div>
            </div>

            <div className="mt-8 grid gap-5 xl:grid-cols-[1fr_.85fr]">
              <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-600">02 / Control de efectivo</p><h3 className="mt-1 text-lg font-black">Fondo inicial y salida provisional</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Fondo inicial · {cashLabel}<input value={openingFund} disabled={!editable} onChange={e => setOpeningFund(e.target.value)} inputMode="decimal" className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-xl font-black tabular-nums outline-none focus:border-orange-400 disabled:opacity-70" /></label>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Salida provisional · {cashLabel}<input value={withdrawals} disabled={!editable} onChange={e => setWithdrawals(e.target.value)} inputMode="decimal" placeholder="0,00" className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-xl font-black tabular-nums outline-none focus:border-orange-400 disabled:opacity-70" /></label>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:col-span-2">Nota de la salida<textarea rows={2} value={withdrawalNote} disabled={!editable} onChange={e => setWithdrawalNote(e.target.value)} placeholder="Indica brevemente para qué salió el dinero" className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-medium outline-none focus:border-orange-400 disabled:opacity-70" /></label>
                </div>
              </section>
              <section className="rounded-2xl bg-slate-950 p-5 text-white shadow-lg shadow-slate-900/10">
                <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-400">03 / Resumen</p><h3 className="mt-1 text-lg font-black">Arqueo por método de pago</h3>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3"><span className="text-sm text-slate-300">Pago móvil</span><strong className="tabular-nums">{money(totals.mobile)}</strong></div>
                  <div className="flex items-center justify-between border-b border-white/10 pb-3"><span className="text-sm text-slate-300">Dólares ($)</span><strong className="tabular-nums">{money(totals.cash,'USD')}</strong></div>
                  <div className="flex items-center justify-between border-b border-white/10 pb-3"><span className="text-sm text-slate-300">USDT</span><strong className="tabular-nums">{money(totals.usdt,'USDT')}</strong></div>
                  <div className="flex items-center justify-between border-b border-white/10 pb-3"><span className="text-sm text-slate-300">Zelle</span><strong className="tabular-nums">{money(totals.zelle,'USD')}</strong></div>
                  <div className="flex items-center justify-between"><span className="text-sm text-slate-300">Binance</span><strong className="tabular-nums">{money(totals.binance,'USD')}</strong></div>
                  <div className="mt-3 border-t border-white/10 pt-3 text-xs text-slate-300">Tasa BCV: {bcvRate?.toFixed(2)} Bs/USD</div><div className="mt-2 flex items-center justify-between text-sm font-bold"><span>Total equivalente en Bs.</span><span>{money(totals.mobile + (totals.cash + totals.usdt + totals.zelle + totals.binance) * (bcvRate || 0))}</span></div>
                </div>
              </section>
            </div>

            <section className="mt-7"><p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-600">04 / Observaciones</p><h3 className="mt-1 text-lg font-black">Notas (opcional)</h3><textarea rows={4} value={notes} disabled={!editable} onChange={e => setNotes(e.target.value)} placeholder="Ej.: Quedaron 131 $: 16 $ de caja, 65 $ de la venta de hoy y 50 $ de Rosa. Se retiraron 50 $." className="mt-3 block w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 outline-none transition focus:border-orange-400 focus:bg-white disabled:opacity-70" /></section>

            <div className="no-print mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="max-w-lg text-xs leading-5 text-slate-500">{editingClosed ? 'Estás modificando un cierre ya finalizado. Se ajustará únicamente la diferencia de inventario y quedará registrada la modificación.' : closing?.status === 'closed' ? 'Este cierre está finalizado. Para corregirlo, activa Modificar cierre y deja el motivo.' : 'Puedes guardar un borrador mientras trabajas o finalizar el cierre al terminar el día.'}</p>
              {closing?.status === 'closed' && !editingClosed && <button disabled={busy} onClick={() => { setEditingClosed(true); setEditReason(''); setMessage('Modo de modificación activado. Explica el motivo antes de guardar.') }} className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 text-sm font-black text-orange-800 hover:bg-orange-100">✎ Modificar este cierre</button>}
              {editingClosed && <div className="w-full rounded-xl border border-orange-200 bg-orange-50 p-4"><label className="block text-sm font-bold text-orange-950">Motivo de la modificación<textarea value={editReason} onChange={e=>setEditReason(e.target.value)} rows={2} placeholder="Ej. Se corrigió la cantidad del producto registrado" className="mt-2 w-full rounded-lg border border-orange-200 bg-white p-3 text-sm text-slate-800 outline-none focus:border-orange-400" /></label><div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} onClick={()=>{setEditingClosed(false);setEditReason('')}} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold">Cancelar</button><button disabled={busy} onClick={()=>void save(true)} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar modificación y actualizar inventario'}</button></div></div>}
              {editable && !editingClosed && <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => void save(false)} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold transition hover:bg-slate-100 disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar borrador'}</button><button disabled={busy} onClick={() => void save(true)} className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-50">{busy ? 'Procesando…' : 'Finalizar cierre del día →'}</button></div>}
            </div>
          </div>
        </section>

        <section className="no-print mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-600">Archivo</p><h2 className="mt-1 text-xl font-black">Historial de cierres</h2></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600">{history.length} registros</span></div>
          <div className="divide-y divide-slate-100">{history.map(item => <div key={item.id} className={'flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-slate-50 ' + (closing?.id === item.id ? 'bg-orange-50/70' : '')}>
            <button onClick={() => view(item)} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 text-left">
              <span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-xs font-black text-slate-700">#{String(item.closing_number).padStart(3, '0')}</span><span><strong className="block text-sm text-slate-900">{dateLabel(item.closing_date)}</strong><span className="mt-0.5 block text-xs text-slate-500">{item.cashier_name}{item.modified_at ? ' · Modificado ' + new Date(item.modified_at).toLocaleString('es-VE') : ''}</span></span></span>
              <span className="flex flex-wrap items-center gap-3"><span className="text-xs font-semibold text-slate-500">Móvil {money(num(item.total_mobile))} · $ {money(num(item.total_cash),'USD')} · USDT {money(num(item.total_usdt),'USDT')} · Zelle {money(num(item.total_zelle),'USD')} · Binance {money(num(item.total_binance),'USD')}</span><span className={'rounded-full px-2.5 py-1 text-[10px] font-black uppercase ' + (item.status === 'closed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>{item.status === 'closed' ? (Number(item.modification_count ?? 0) > 0 ? 'Cerrado · Modificado' : 'Cerrado') : 'Borrador'}</span></span>
            </button>
            <button onClick={() => downloadCashClosingExcel(item)} title="Descargar este cierre en Excel" className="shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-800 transition hover:bg-emerald-100">↓ Excel</button>
          </div>)}</div>
          {!history.length && <p className="px-5 py-10 text-center text-sm text-slate-500">Todavía no hay cierres guardados.</p>}
        </section>
      </div>
    </main>
  )
}

