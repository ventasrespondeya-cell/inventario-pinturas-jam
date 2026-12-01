'use client'

import Image from 'next/image'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CommercialService } from '@/lib/modules/commercial'
import { CatalogService, InventoryService } from '@/lib/modules/inventory/supabase'
import type { MovementInput, ProductInput } from '@/lib/modules/inventory/types'
import { calculateDocument } from '@/lib/modules/commercial/calculations'
import type { CommercialLineInput, Currency } from '@/lib/modules/commercial/types'
import { PurchasesService } from '@/lib/modules/purchases'
import type { User } from '@supabase/supabase-js'

type Section = 'Inicio' | 'Inventario' | 'Ventas' | 'Compras' | 'Cotizaciones' | 'Cuentas' | 'Historial' | 'Resumen del negocio'
const fixedCategoryNames = ['Galón', 'Cuñete', 'FlexiPack', 'Herramientas', 'Otros']
type Row = Record<string, unknown>
const sections: Section[] = ['Inicio', 'Inventario', 'Ventas', 'Compras', 'Cotizaciones', 'Cuentas', 'Historial', 'Resumen del negocio']
const errorText = (e: unknown) => e instanceof Error ? e.message : 'Ocurrió un error inesperado.'
const pretty = (v: unknown) => v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)
const localDate = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`

export default function OperationsPage() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [section, setSection] = useState<Section>('Inicio')
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [categories, setCategories] = useState<Row[]>([])
  const [categoriesLoaded, setCategoriesLoaded] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedPresentation, setSelectedPresentation] = useState('')
  const [stockFilter, setStockFilter] = useState<'all' | 'available' | 'low' | 'out'>('all')
  const [categoryName, setCategoryName] = useState('')
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [editingProduct, setEditingProduct] = useState<Row | null>(null)
  const [productFormOpen, setProductFormOpen] = useState(false)
  const [productName, setProductName] = useState('')
  const [productSku, setProductSku] = useState('')
  const [productCategory, setProductCategory] = useState('')
  const [productPresentation, setProductPresentation] = useState('')
  const [productUnit, setProductUnit] = useState('unidad')
  const [productColor, setProductColor] = useState('')
  const [productPrice, setProductPrice] = useState('')
  const [productBcvPrice, setProductBcvPrice] = useState('')
  const [inventoryWarehouses, setInventoryWarehouses] = useState<Row[]>([])
  const [minimumWarehouse, setMinimumWarehouse] = useState('')
  const [minimumProduct, setMinimumProduct] = useState('')
  const [minimumValue, setMinimumValue] = useState('0')
  const [inventoryView, setInventoryView] = useState<'products' | 'categories' | 'minimum' | 'movements' | 'alerts'>('products')
  const [movementRows, setMovementRows] = useState<Row[]>([])
  const [movementType, setMovementType] = useState<'entry' | 'exit' | 'adjustment'>('entry')
  const [movementProduct, setMovementProduct] = useState('')
  const [movementWarehouse, setMovementWarehouse] = useState('')
  const [movementQuantity, setMovementQuantity] = useState('1')
  const [movementDelta, setMovementDelta] = useState('')
  const [movementReason, setMovementReason] = useState('')
  const [saleProducts, setSaleProducts] = useState<Row[]>([])
  const [warehouses, setWarehouses] = useState<Row[]>([])
  const [paymentMethods, setPaymentMethods] = useState<Row[]>([])
  const [saleWarehouse, setSaleWarehouse] = useState('')
  const [saleCustomerId, setSaleCustomerId] = useState('')
  const [quoteValidUntil, setQuoteValidUntil] = useState(localDate())
  const [salePaymentMethod, setSalePaymentMethod] = useState('')
  const [salePaymentReference, setSalePaymentReference] = useState('')
  const [saleNotes, setSaleNotes] = useState('')
  const [cartProduct, setCartProduct] = useState('')
  const [cartQuantity, setCartQuantity] = useState('1')
  const [cartPrice, setCartPrice] = useState('')
  const [cart, setCart] = useState<CommercialLineInput[]>([])
  const [customerRows, setCustomerRows] = useState<Row[]>([])
  const [customerFormOpen, setCustomerFormOpen] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [newCustomerId, setNewCustomerId] = useState('')
  const [purchaseSuppliers, setPurchaseSuppliers] = useState<Row[]>([])
  const [purchaseProducts, setPurchaseProducts] = useState<Row[]>([])
  const [purchaseWarehouses, setPurchaseWarehouses] = useState<Row[]>([])
  const [purchaseSupplier, setPurchaseSupplier] = useState('')
  const [supplierFormOpen, setSupplierFormOpen] = useState(false)
  const [newSupplierName, setNewSupplierName] = useState('')
  const [newSupplierTaxId, setNewSupplierTaxId] = useState('')
  const [newSupplierPhone, setNewSupplierPhone] = useState('')
  const [exporting, setExporting] = useState(false)
  const [purchaseDocument, setPurchaseDocument] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(localDate())
  const [purchaseNotes, setPurchaseNotes] = useState('')
  const [purchaseProduct, setPurchaseProduct] = useState('')
  const [purchaseQuantity, setPurchaseQuantity] = useState('1')
  const [purchaseUnitCost, setPurchaseUnitCost] = useState('')
  const [purchaseLines, setPurchaseLines] = useState<Array<{ productId: string; description: string; quantity: string; unitCost: string; discountAmount: string; attributableExpenses: string }>>([])
  const [purchaseDetail, setPurchaseDetail] = useState<Row | null>(null)
  const [receiptWarehouse, setReceiptWarehouse] = useState('')
  const [payableRows, setPayableRows] = useState<Row[]>([])
  const [selectedPayable, setSelectedPayable] = useState('')
  const [accountView, setAccountView] = useState<'receivable' | 'payable'>('receivable')
  const [selectedReceivable, setSelectedReceivable] = useState('')
  const [customerPayAmount, setCustomerPayAmount] = useState('')
  const [customerPayMethod, setCustomerPayMethod] = useState('')
  const [customerPayReference, setCustomerPayReference] = useState('')
  const [bcvRate, setBcvRate] = useState<number | null>(null)
  const [bcvRateId, setBcvRateId] = useState('')
  const [bcvRequired, setBcvRequired] = useState(false)
  const [bcvInput, setBcvInput] = useState('')
  const [historySales, setHistorySales] = useState<Row[]>([])
  const [historyPurchases, setHistoryPurchases] = useState<Row[]>([])
  const [supplierPayAmount, setSupplierPayAmount] = useState('')
  const [supplierPayMethod, setSupplierPayMethod] = useState('')
  const [supplierPayReference, setSupplierPayReference] = useState('')
  const [supplierPaymentMethods, setSupplierPaymentMethods] = useState<Row[]>([])
  const [reportSales, setReportSales] = useState<Row[]>([])
  const [reportPurchases, setReportPurchases] = useState<Row[]>([])
  const [reportReceivables, setReportReceivables] = useState<Row[]>([])
  const [reportPayables, setReportPayables] = useState<Row[]>([])
  const [reportCashPending, setReportCashPending] = useState(0)
  const [reportFrom, setReportFrom] = useState(localDate())
  const [reportTo, setReportTo] = useState(localDate())
  const db = useMemo(() => createClient(), [])
  const commercial = useMemo(() => new CommercialService(db), [db])
  const catalog = useMemo(() => new CatalogService(db), [db])
  const inventory = useMemo(() => new InventoryService(db), [db])
  const purchases = useMemo(() => new PurchasesService(db), [db])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requested = params.get('section')
    if (sections.includes(requested as Section)) setSection(requested as Section)
    if (params.get('notice') === 'cash-pending') {
      setNotice('Hay eventos comerciales pendientes de sincronizar con una caja abierta de la misma moneda.')
    }
  }, [])

  useEffect(() => {
    let mounted = true
    db.auth.getSession().then(({ data, error }: { data: { session: { user: User } | null }; error: { message: string } | null }) => {
      if (!mounted) return
      if (error) setMessage(error.message)
      setUser(data.session?.user ?? null)
      setReady(true)
    }).catch((e: unknown) => { if (mounted) { setMessage(errorText(e)); setReady(true) } })
    const { data: listener } = db.auth.onAuthStateChange((_: string, session: { user: User | null } | null) => setUser(session?.user ?? null))
    return () => { mounted = false; listener.subscription.unsubscribe() }
  }, [db])

  useEffect(() => {
    if (!user) return
    let mounted = true
    catalog.listCategories(true).then((result) => {
      if (mounted && result.ok) setCategories(result.data as Row[])
      if (mounted) setCategoriesLoaded(true)
    })
    return () => { mounted = false }
  }, [user, catalog])

  useEffect(() => {
    if (!user || !categoriesLoaded) return
    let mounted = true
    const ensureDefaultCategories = async () => {
      const byName = new Map(categories.map((category) => [String(category.name ?? '').trim().toLocaleLowerCase('es'), category]))
      const missing = fixedCategoryNames.filter((name) => !byName.has(name.toLocaleLowerCase('es')))
      const inactive = fixedCategoryNames.map((name) => byName.get(name.toLocaleLowerCase('es'))).filter((category): category is Row => Boolean(category && category.active === false))
      if (!missing.length && !inactive.length) return
      for (const name of missing) {
        const saved = await catalog.saveCategory(name, { userId: user.id })
        if (!saved.ok && mounted) setMessage(saved.error.message)
      }
      for (const category of inactive) {
        const activated = await catalog.setCategoryActive(String(category.id), true, { userId: user.id })
        if (!activated.ok && mounted) setMessage(activated.error.message)
      }
      const refreshed = await catalog.listCategories(true)
      if (mounted && refreshed.ok) setCategories(refreshed.data as Row[])
    }
    void ensureDefaultCategories()
    return () => { mounted = false }
  }, [user, categories, categoriesLoaded, catalog])

  useEffect(() => {
    if (!user || (section !== 'Compras' && section !== 'Cuentas')) return
    let mounted = true
    Promise.all([purchases.listSuppliers(), catalog.listProducts(), inventory.warehouses(), purchases.listPayables(), commercial.listPaymentMethods(), commercial.listReceivables(), commercial.listCustomers(), purchases.getExchangeRate(localDate())]).then(async ([suppliers, products, stockrooms, payables, methods, receivables, customers, rate]) => {
      if (!mounted) return
      if (suppliers.ok) {
        let supplierList = suppliers.data as unknown as Row[]
        let generalSupplier = supplierList.find(x => String(x.name ?? '').trim().toLocaleLowerCase('es') === 'compra general')
        if (!generalSupplier) {
          const createdSupplier = await purchases.saveSupplier({ name: 'Compra general', active: true })
          if (createdSupplier.ok) generalSupplier = createdSupplier.data as unknown as Row
        }
        if (generalSupplier) {
          if (!supplierList.some(x => String(x.id) === String(generalSupplier?.id))) supplierList = [...supplierList, generalSupplier]
          setPurchaseSupplier(String(generalSupplier.id))
        }
        setPurchaseSuppliers(supplierList)
      }
      if (products.ok) setPurchaseProducts(products.data as Row[])
      if (stockrooms.ok) { setPurchaseWarehouses(stockrooms.data as Row[]); if (!receiptWarehouse && stockrooms.data[0]) setReceiptWarehouse(String((stockrooms.data[0] as Row).id)) }
      if (payables.ok) { setPayableRows(payables.data as unknown as Row[]); if (!selectedPayable && payables.data[0]) setSelectedPayable(String((payables.data[0] as unknown as Row).id)) }
      if (methods.ok) { const activeMethods = (methods.data as Row[]).filter(x => x.active !== false); setPaymentMethods(activeMethods); setSupplierPaymentMethods(activeMethods); if (!supplierPayMethod && activeMethods[0]) setSupplierPayMethod(String(activeMethods[0].name)); if (!customerPayMethod && activeMethods[0]) setCustomerPayMethod(String(activeMethods[0].name)) }
      if (receivables.ok) { const items = receivables.data as Row[]; setReportReceivables(items); if (!selectedReceivable && items[0]) setSelectedReceivable(String(items[0].id)) }
      if (customers.ok) setCustomerRows(customers.data as Row[])
      if (rate.ok) { setBcvRate(Number(rate.data.rate)); setBcvRateId(String(rate.data.id)) }
    }).catch(e => setMessage(errorText(e)))
    return () => { mounted = false }
  }, [user, section, purchases, catalog, inventory, commercial])

  useEffect(() => {
    if (!user || section !== 'Inventario') return
    let mounted = true
    purchases.getExchangeRate(localDate()).then(rate => { if (mounted && rate.ok) { setBcvRate(Number(rate.data.rate)); setBcvRateId(String(rate.data.id)) } })
    inventory.warehouses().then((result) => {
      if (!mounted) return
      if (result.ok) {
        const list = result.data as Row[]
        setInventoryWarehouses(list)
        if (!minimumWarehouse && list[0]) setMinimumWarehouse(String(list[0].id))
      } else setMessage(result.error.message)
    }).catch((e: unknown) => setMessage(errorText(e)))
    return () => { mounted = false }
  }, [user, section, inventory, purchases])

  useEffect(() => {
    if (!user || section !== 'Inventario' || inventoryView !== 'movements') return
    let mounted = true
    inventory.movements(undefined, 200).then((result) => {
      if (!mounted) return
      if (result.ok) setMovementRows(result.data as Row[])
      else setMessage(result.error.message)
    }).catch((e: unknown) => setMessage(errorText(e)))
    return () => { mounted = false }
  }, [user, section, inventoryView, inventory])

  useEffect(() => {
    if (!user || (section !== 'Cotizaciones' && section !== 'Ventas')) return
    let mounted = true
    Promise.all([catalog.listProducts(), inventory.warehouses(), commercial.listCustomers(), commercial.listPaymentMethods()]).then(async ([p, w, c, m]) => {
      if (!mounted) return
      if (p.ok) setSaleProducts(p.data as Row[])
      if (w.ok) { setWarehouses(w.data as Row[]); if (!saleWarehouse && w.data[0]) setSaleWarehouse(String((w.data[0] as Row).id)) }
      if (c.ok) setCustomerRows(c.data as Row[])
      if (m.ok) setPaymentMethods((m.data as Row[]).filter(x => x.active !== false))
      const rate = await purchases.getExchangeRate(localDate())
      if (rate.ok) { setBcvRate(Number(rate.data.rate)); setBcvRateId(String(rate.data.id)) }
    }).catch(e => setMessage(errorText(e)))
    return () => { mounted = false }
  }, [user, section, catalog, inventory, commercial, purchases])

  const load = useCallback(async () => {
    if (!user) return
    setBusy(true); setMessage('')
    try {
      if (section === 'Inicio') { setRows([]); return }
      if (section === 'Historial') {
        const [sales, buys] = await Promise.all([commercial.listSales(reportFrom, reportTo), purchases.listPurchases({ from: reportFrom, to: reportTo })])
        if (!sales.ok) throw new Error(sales.error.message)
        if (!buys.ok) throw new Error(buys.error.message)
        setHistorySales(sales.data as Row[]); setHistoryPurchases(buys.data as unknown as Row[]); setRows([]); return
      }
      if (section === 'Ventas') {
        const sales = await commercial.listSales()
        if (!sales.ok) throw new Error(sales.error.message)
        const salesRows = sales.data as Row[]
        setRows(search.trim() ? salesRows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase()))) : salesRows)
        return
      }
      if (section === 'Resumen del negocio') {
        const [sales, buys, recv, pay, events] = await Promise.all([commercial.listSales(reportFrom, reportTo), purchases.listPurchases({ from: reportFrom, to: reportTo }), commercial.listReceivables(), purchases.listPayables(), commercial.listCashEventsPending(500)])
        if (!sales.ok) throw new Error(sales.error.message)
        if (!buys.ok) throw new Error(buys.error.message)
        if (!recv.ok) throw new Error(recv.error.message)
        if (!pay.ok) throw new Error(pay.error.message)
        if (!events.ok) throw new Error(events.error.message)
        setReportSales(sales.data as Row[]); setReportPurchases(buys.data as unknown as Row[]); setReportReceivables(recv.data as Row[]); setReportPayables(pay.data as unknown as Row[]); setReportCashPending((events.data as Row[]).length)
        setRows([]); return
      }
      if (section === 'Cuentas') {
        const [recv, pay] = await Promise.all([commercial.listReceivables(), purchases.listPayables()])
        if (!recv.ok) throw new Error(recv.error.message)
        if (!pay.ok) throw new Error(pay.error.message)
        setReportReceivables(recv.data as Row[]); setPayableRows(pay.data as unknown as Row[])
        const accountRows = (accountView === 'receivable' ? recv.data : pay.data) as Row[]
        const filteredRows = search.trim() ? accountRows.filter(row => Object.values(row).some(value => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase()))) : accountRows
        setRows(filteredRows)
        return
      }
      let result
      if (section === 'Inventario') {
        const [products, stock] = await Promise.all([catalog.listProducts('', true), inventory.stock('')])
        if (!products.ok) throw new Error(products.error.message)
        if (!stock.ok) throw new Error(stock.error.message)
        const stockByProduct = new Map<string, Row>()
        for (const item of stock.data as Row[]) {
          const id = String(item.product_id ?? item.productId)
          const current = stockByProduct.get(id) ?? { quantity: 0, minimum_stock: 0, warehouse_count: 0, value_ves: 0 }
          current.quantity = Number(current.quantity ?? 0) + Number(item.quantity ?? 0)
          current.minimum_stock = Number(current.minimum_stock ?? 0) + Number(item.minimum_stock ?? 0)
          current.warehouse_count = Number(current.warehouse_count ?? 0) + 1
          current.value_ves = Number(current.value_ves ?? 0) + Number(item.quantity ?? 0) * Number(item.average_cost_ves ?? 0)
          stockByProduct.set(id, current)
        }
        setRows((products.data as Row[]).map((p) => ({ ...p, ...(stockByProduct.get(String(p.id)) ?? { quantity: 0, minimum_stock: 0, warehouse_count: 0, value_ves: 0 }) })))
      } else {
        switch (section) {
          case 'Compras': result = await purchases.listPurchases({}); break
          case 'Cotizaciones': result = await commercial.listQuotes(); break
        }
        if (!result) throw new Error('No se pudo preparar la consulta.')
        if (!result.ok) throw new Error(result.error.message)
        const listedRows = Array.isArray(result.data) ? result.data as Row[] : result.data ? [result.data as Row] : []
        setRows(search.trim() ? listedRows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase()))) : listedRows)
      }
    } catch (e) { setRows([]); setMessage(errorText(e)) }
    finally { setBusy(false) }
  }, [user, section, search, catalog, inventory, commercial, purchases, reportFrom, reportTo, accountView])

  useEffect(() => { void load() }, [load])

  async function signIn(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage('')
    const { error } = await db.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setMessage(error.message)
    else setPassword('')
  }

  async function signOut() { await db.auth.signOut(); setRows([]); setMessage('Sesión cerrada.') }

  async function createCategory(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true); setMessage('')
    const result = await catalog.saveCategory(categoryName, { userId: user.id }, editingCategoryId || undefined)
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setCategoryName(''); setEditingCategoryId('')
    const refreshed = await catalog.listCategories(true)
    if (refreshed.ok) setCategories(refreshed.data as Row[])
    setMessage('Categoría guardada correctamente.')
  }

  async function saveMinimumStock(e: FormEvent) {
    e.preventDefault()
    if (!user || !minimumProduct || !minimumWarehouse) {
      setMessage('Selecciona un producto y un depósito para configurar su stock mínimo.')
      return
    }
    setBusy(true); setMessage('')
    const result = await inventory.setMinimumStock(minimumProduct, minimumWarehouse, minimumValue, { userId: user.id })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setMessage('Stock mínimo actualizado correctamente.')
    await load()
  }

  async function createProduct(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    const input: ProductInput = {
      ...(editingProduct?.id ? { id: String(editingProduct.id) } : {}),
      name: productName.trim(),
      sku: productSku.trim() || null,
      brand: null,
      categoryId: productCategory || null,
      presentation: productPresentation.trim() || null,
      unit: productUnit,
      color: productColor.trim() || null,
      salePrice: productPrice.trim() || null,
      bcvPrice: productBcvPrice.trim() || null,
    }
    setBusy(true); setMessage('')
    const result = await catalog.saveProduct(input, { userId: user.id })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setProductName(''); setProductSku(''); setProductPresentation(''); setProductCategory(''); setProductUnit('unidad')
    setProductColor(''); setProductPrice(''); setProductBcvPrice(''); setEditingProduct(null); setProductFormOpen(false)
    setMessage('Producto guardado correctamente.')
    await load()
  }

  async function saveInventoryMovement(e: FormEvent) {
    e.preventDefault()
    if (!user || !movementProduct || !movementWarehouse) {
      setMessage('Selecciona el producto y el depósito.')
      return
    }
    const input: MovementInput = {
      productId: movementProduct,
      warehouseId: movementWarehouse,
      type: movementType,
      quantity: movementQuantity,
      ...(movementType === 'adjustment' ? { quantityDelta: movementDelta } : {}),
      reason: movementReason.trim() || undefined,
      idempotencyKey: crypto.randomUUID(),
    }
    setBusy(true); setMessage('')
    const result = await inventory.recordMovement(input, { userId: user.id })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setMovementQuantity('1'); setMovementDelta(''); setMovementReason('')
    setMessage('Movimiento de inventario registrado correctamente.')
    const [history] = await Promise.all([inventory.movements(undefined, 200), load()])
    if (history.ok) setMovementRows(history.data as Row[])
  }

  function beginEditProduct(product: Row) {
    setEditingProduct(product)
    setProductFormOpen(true)
    setProductName(String(product.name ?? ''))
    setProductSku(String(product.sku ?? ''))
    setProductCategory(String(product.category_id ?? ''))
    setProductPresentation(String(product.presentation ?? ''))
    setProductUnit(String(product.unit ?? 'unidad'))
    setProductColor(String(product.color ?? ''))
    setProductPrice(String(product.sale_price ?? ''))
    setProductBcvPrice(String(product.bcv_price ?? ''))
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })  }

  async function deleteProduct(product: Row) {
    if (!user) return
    if (!window.confirm(`¿Eliminar definitivamente “${String(product.name ?? 'este producto')}”? Esta acción no se puede deshacer. Si tiene ventas, compras, cotizaciones o movimientos asociados, el sistema protegerá el historial y no permitirá eliminarlo.`)) return
    setBusy(true); setMessage('')
    const result = await catalog.deleteProduct(String(product.id), { userId: user.id })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setMessage('Producto eliminado correctamente.')
    await load()
  }

  async function deleteCategory(category: Row) {
    if (!user) return
    if (!window.confirm(`¿Estás seguro de que deseas eliminar la categoría “${String(category.name)}”? Esta acción no se puede deshacer. Si tiene productos asociados, no se permitirá eliminarla.`)) return
    setBusy(true); setMessage('')
    const result = await catalog.deleteCategory(String(category.id), { userId: user.id })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    const refreshed = await catalog.listCategories(true)
    if (refreshed.ok) setCategories(refreshed.data as Row[])
    setMessage('Categoría eliminada correctamente.')
  }

  async function confirmQuote(quote: Row) {
    const customerId = String(quote.customer_id ?? quote.customerId ?? '')
    if (!customerId) { setMessage('Esta cotización necesita un cliente para generar la cuenta por cobrar.'); return }
    if (!saleWarehouse) { setMessage('No hay un depósito activo para registrar la salida de mercancía.'); return }
    const lines = (Array.isArray(quote.lines) ? quote.lines as Row[] : []).map(line => ({ productId: String(line.product_id ?? line.productId), description: String(line.description ?? ''), quantity: String(line.quantity), unitPrice: String(line.unit_price ?? line.unitPrice), discountAmount: String(line.discount_amount ?? line.discountAmount ?? 0) }))
    if (!lines.length) { setMessage('La cotización no tiene productos para confirmar.'); return }
    if (!bcvRate || !bcvRateId) { setMessage('Se necesita la tasa BCV del día para confirmar la cotización en USD.'); return }
    setBusy(true); setMessage('')
    const result = await commercial.confirmSale({ idempotencyKey: 'quote:' + String(quote.id), quoteId: String(quote.id), customerId, warehouseId: saleWarehouse, currency: 'USD', exchangeRate: String(bcvRate), exchangeRateId: bcvRateId, lines, payments: [], notes: String(quote.notes ?? '') || null })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setMessage('Operación confirmada: se descontó el inventario y se creó la cuenta por cobrar. Los pagos se registran desde Cuentas.')
    await load()
  }

  function addCartLine(e: FormEvent) {
    e.preventDefault()
    const product = saleProducts.find(p => String(p.id) === cartProduct)
    if (!product) { setMessage('Selecciona un producto válido.'); return }
    if (!/^\d+(?:\.\d{1,6})?$/.test(cartQuantity) || Number(cartQuantity) <= 0 || !/^\d+(?:\.\d{1,6})?$/.test(cartPrice) || Number(cartPrice) < 0) { setMessage('Cantidad o precio inválido.'); return }
    setCart(current => [...current, { productId: String(product.id), description: String(product.name), quantity: cartQuantity, unitPrice: cartPrice }])
    setCartProduct(''); setCartQuantity('1'); setCartPrice(''); setMessage('Producto agregado a la operación.')
  }

  function documentTotal() {
    try { return calculateDocument(cart.map(x => ({ quantity: x.quantity, unitPrice: x.unitPrice, discountAmount: x.discountAmount ?? '0', taxAmount: x.taxAmount ?? '0' }))).total }
    catch { return '0' }
  }

  async function saveQuote() {
    if (!saleCustomerId) { setMessage('Selecciona el cliente para emitir la cotización.'); return }
    if (!cart.length) { setMessage('Agrega productos antes de guardar la cotización.'); return }
    setBusy(true); setMessage('')
    const quoteNotes = [saleNotes.trim(), bcvRate ? 'Tasa BCV referencial: '+bcvRate+' Bs/USD · Equivalente: Bs. '+(Number(documentTotal())*bcvRate).toFixed(2) : 'Cotización en USD; tasa BCV pendiente'].filter(Boolean).join(' | ')
    const result = await commercial.saveQuote({ customerId: saleCustomerId || null, currency: 'USD', validUntil: quoteValidUntil || null, lines: cart, notes: quoteNotes })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setCart([]); setSaleNotes(''); setSaleCustomerId(''); setQuoteValidUntil(localDate()); setMessage('Cotización guardada correctamente.'); await load()
  }

  async function saveSale() {
    if (!cart.length) { setMessage('Agrega al menos un producto a la venta.'); return }
    if (!saleWarehouse) { setMessage('Selecciona el depósito de salida.'); return }
    if (!salePaymentMethod) { setMessage('Selecciona el método de pago utilizado.'); return }
    if (!bcvRate || !bcvRateId) { setMessage('No hay una tasa BCV registrada para hoy.'); return }
    setBusy(true); setMessage('')
    const selectedMethod = paymentMethods.find(m => String(m.name) === salePaymentMethod)
    const payCurrencies = Array.isArray(selectedMethod?.currencies) ? selectedMethod.currencies as string[] : ['USD']
    const paymentCurrency: Currency = payCurrencies.includes('VES') && !payCurrencies.includes('USD') ? 'VES' : 'USD'
    const saleLines = paymentCurrency === 'VES' ? cart.map(line => ({ ...line, unitPrice: (Number(line.unitPrice) * bcvRate).toFixed(2), discountAmount: String(Number(line.discountAmount ?? 0) * bcvRate) })) : cart
    const result = await commercial.confirmSale({
      idempotencyKey: crypto.randomUUID(), customerId: saleCustomerId || null, warehouseId: saleWarehouse,
      currency: paymentCurrency, ...(paymentCurrency === 'USD' ? { exchangeRate: String(bcvRate), exchangeRateId: bcvRateId } : {}), effectiveDate: localDate(), lines: saleLines,
      payments: [{ amount: paymentCurrency === 'VES' ? (Number(documentTotal()) * bcvRate).toFixed(2) : documentTotal(), currency: paymentCurrency, ...(paymentCurrency === 'USD' ? { exchangeRate: String(bcvRate) } : {}), method: salePaymentMethod, paymentDate: localDate(), reference: salePaymentReference.trim() || null }],
      notes: saleNotes || null,
    })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setCart([]); setSaleNotes(''); setSalePaymentReference(''); setSaleCustomerId('')
    setMessage('Venta registrada. Se actualizó el inventario y quedó guardada en el historial.')
    await load()
  }

  function addPurchaseLine(e: FormEvent) {
    e.preventDefault()
    const product = purchaseProducts.find(x => String(x.id) === purchaseProduct)
    const valid = (v: string) => /^\d{1,12}(?:\.\d{1,6})?$/.test(v) && Number(v) >= 0
    if (!product || !valid(purchaseQuantity) || Number(purchaseQuantity) <= 0 || !valid(purchaseUnitCost)) {
      setMessage('Revisa el producto, la cantidad y el costo.'); return
    }
    setPurchaseLines(current => [...current, { productId: String(product.id), description: String(product.name), quantity: purchaseQuantity, unitCost: purchaseUnitCost, discountAmount: '0', attributableExpenses: '0' }])
    setPurchaseProduct(''); setPurchaseQuantity('1'); setPurchaseUnitCost('')
    setMessage('Producto agregado a la compra.')
  }

  async function createSupplier() {
    if (!newSupplierName.trim()) { setMessage('Escribe el nombre del proveedor.'); return }
    setBusy(true); setMessage('')
    const result = await purchases.saveSupplier({ name: newSupplierName.trim(), taxId: newSupplierTaxId.trim() || null, phone: newSupplierPhone.trim() || null, active: true })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    const supplier = result.data as unknown as Row
    const refreshed = await purchases.listSuppliers()
    if (refreshed.ok) setPurchaseSuppliers(refreshed.data as unknown as Row[])
    setPurchaseSupplier(String(supplier.id ?? ''))
    setNewSupplierName(''); setNewSupplierTaxId(''); setNewSupplierPhone(''); setSupplierFormOpen(false)
    setMessage('Proveedor guardado correctamente.')
  }

  async function createPurchase() {
    const documentNumber = purchaseDocument.trim() || 'COMP-' + Date.now()
    if (!purchaseSupplier || !purchaseDate || !purchaseLines.length || !receiptWarehouse) { setMessage('Selecciona proveedor, depósito y agrega al menos un producto.'); return }
    setBusy(true); setMessage('')
    const created = await purchases.createPurchase({ supplierId: purchaseSupplier, documentNumber, documentDate: purchaseDate, currency: 'USD', notes: purchaseNotes || null, lines: purchaseLines.map(({ productId, description, quantity, unitCost }) => ({ productId, description, quantity, unitCost, discountAmount: '0', attributableExpenses: '0' })) })
    if (!created.ok) { setBusy(false); setMessage(created.error.message); return }
    const purchaseId = String((created.data as unknown as Row).id ?? '')
    if (!purchaseId) { setBusy(false); setMessage('La compra se creó, pero no se recibió su identificador. Revisa el historial antes de continuar.'); await load(); return }
    const approved = await purchases.approvePurchase(purchaseId)
    if (!approved.ok) { setBusy(false); setMessage('La compra quedó guardada como borrador: ' + approved.error.message); await load(); return }
    const detail = await purchases.getPurchase(purchaseId)
    if (!detail.ok) { setBusy(false); setMessage('La compra quedó aprobada, pero no se pudo cargar su detalle para recibirla: ' + detail.error.message); await load(); return }
    const approvedRow = detail.data as unknown as Row
    const pendingLines = Array.isArray(approvedRow.lines) ? approvedRow.lines as Row[] : []
    const receiveLines = pendingLines.map(line => ({ purchaseLineId: String(line.id), quantityReceived: String(Math.max(0, Number(line.quantity ?? 0) - Number(line.received_quantity ?? line.receivedQuantity ?? 0))) })).filter(line => line.purchaseLineId && Number(line.quantityReceived) > 0)
    if (!receiveLines.length) { setBusy(false); setMessage('La compra quedó aprobada. Abre el registro del historial para completar la recepción.'); await load(); return }
    const received = await purchases.receiveAndPost({ purchaseId, warehouseId: receiptWarehouse, idempotencyKey: crypto.randomUUID(), receivedAt: new Date().toISOString(), lines: receiveLines })
    setBusy(false)
    if (!received.ok) { setMessage('La compra quedó aprobada, pero falta completar la recepción: ' + received.error.message); await load(); return }
    setPurchaseLines([]); setPurchaseDocument(''); setPurchaseNotes('')
    setMessage('Compra registrada y recibida. El inventario se actualizó y la compra quedó en el historial.')
    await load()
  }

  async function openPurchase(id: string) {
    setBusy(true); setMessage('')
    const result = await purchases.getPurchase(id)
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setPurchaseDetail(result.data as unknown as Row)
  }

  async function approveSelectedPurchase() {
    if (!purchaseDetail?.id) return
    setBusy(true); setMessage('')
    const result = await purchases.approvePurchase(String(purchaseDetail.id))
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setMessage('Compra aprobada. Ya puede recibirse en un depósito.'); await openPurchase(String(purchaseDetail.id)); await load()
  }

  async function receiveSelectedPurchase() {
    if (!purchaseDetail?.id || !receiptWarehouse) { setMessage('Selecciona un depósito para recibir.'); return }
    const lines = (Array.isArray(purchaseDetail.lines) ? purchaseDetail.lines as Row[] : []).map(line => ({
      purchaseLineId: String(line.id),
      quantityReceived: String(Math.max(0, Number(line.quantity ?? 0) - Number(line.received_quantity ?? line.receivedQuantity ?? 0))),
    })).filter(line => Number(line.quantityReceived) > 0)
    if (!lines.length) { setMessage('No hay cantidades pendientes por recibir.'); return }
    setBusy(true); setMessage('')
    const result = await purchases.receiveAndPost({ purchaseId: String(purchaseDetail.id), warehouseId: receiptWarehouse, idempotencyKey: crypto.randomUUID(), receivedAt: new Date().toISOString(), lines })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setMessage('Recepción registrada: las cantidades recibidas entraron al inventario y se actualizó la cuenta por pagar.')
    await openPurchase(String(purchaseDetail.id)); await load()
  }

  async function createCustomer() {
    if (!newCustomerName.trim()) { setMessage('Escribe el nombre del cliente.'); return }
    setBusy(true); setMessage('')
    const result = await commercial.saveCustomer({ name: newCustomerName.trim(), identificationNumber: newCustomerId.trim() || null, phone: newCustomerPhone.trim() || null, creditEnabled: false, active: true })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    const refreshed = await commercial.listCustomers()
    if (refreshed.ok) setCustomerRows(refreshed.data as Row[])
    setNewCustomerName(''); setNewCustomerId(''); setNewCustomerPhone(''); setCustomerFormOpen(false)
    setMessage('Cliente creado correctamente.')
  }

  async function registerCustomerPayment() {
    const receivable = reportReceivables.find(row => String(row.id) === selectedReceivable)
    if (!receivable || !customerPayAmount.trim() || !customerPayMethod) { setMessage('Selecciona una cuenta, método e importe.'); return }
    const currency = String(receivable.currency) as Currency
    if (currency === 'USD' && !bcvRate) { setMessage('No hay una tasa BCV disponible para registrar este abono.'); return }
    setBusy(true); setMessage('')
    const result = await commercial.registerCustomerPayment({ receivableId: String(receivable.id), amount: customerPayAmount.trim(), currency, ...(currency === 'USD' ? { exchangeRate: String(bcvRate) } : {}), paymentDate: localDate(), method: customerPayMethod, reference: customerPayReference.trim() || null, idempotencyKey: crypto.randomUUID() })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setCustomerPayAmount(''); setCustomerPayReference(''); setMessage('Abono registrado. La cuenta y el evento para caja se actualizaron automáticamente.')
    const refreshed = await commercial.listReceivables()
    if (refreshed.ok) setReportReceivables(refreshed.data as Row[])
    await load()
  }

  async function registerSupplierPayment() {
    const payable = payableRows.find(row => String(row.id) === selectedPayable)
    if (!payable || !supplierPayAmount.trim() || !supplierPayMethod) { setMessage('Selecciona una cuenta por pagar, método e importe.'); return }
    const currency = String(payable.currency) as Currency
    if (currency === 'USD' && !bcvRate) { setMessage('No hay una tasa BCV disponible para registrar este pago.'); return }
    setBusy(true); setMessage('')
    const result = await purchases.registerPayment({ payableId: String(payable.id), amount: supplierPayAmount.trim(), currency, ...(currency === 'USD' ? { exchangeRate: String(bcvRate) } : {}), paymentDate: localDate(), method: supplierPayMethod, reference: supplierPayReference.trim() || null, idempotencyKey: crypto.randomUUID() })
    setBusy(false)
    if (!result.ok) { setMessage(result.error.message); return }
    setSupplierPayAmount(''); setSupplierPayReference(''); setMessage('Pago al proveedor registrado. Se generó el evento para su integración con caja.');
    const refreshed = await purchases.listPayables()
    if (refreshed.ok) setPayableRows(refreshed.data as unknown as Row[])
    await load()
  }

  const columns = useMemo(() => {
    const keys = new Set(rows.flatMap((r) => Object.keys(r)))
    if (section === 'Cuentas') return (accountView === 'receivable' ? ['customer_id','currency','original_amount','paidAmount','balance','status','due_date'] : ['supplier_id','currency','original_amount','paidAmount','balance','status','created_at']).filter(k => keys.has(k))
    const preferred: Record<Section, string[]> = {
      Inicio: [],
      Inventario: ['name','presentation','color','bcv_price','quantity','stock_status','actions'],
      Compras: ['document_number','document_date','currency','status','total','created_at'],
      Ventas: ['sale_number','sale_date','customer_id','currency','total','status'],
      Cotizaciones: ['quote_number','quote_date','currency','status','total','bcv_rate','bcv_equivalent','valid_until','actions'],
      Cuentas: [],
      Historial: [],
      'Resumen del negocio': [],
    }
    const selected = preferred[section].filter((k) => k === 'stock_status' || k === 'actions' || keys.has(k))
    return selected.length ? selected : [...keys].slice(0, 7)
  }, [rows, section, accountView])

  const inventoryRows = useMemo(() => rows.filter((r) => r.active !== false), [rows])
  const activeInventoryRows = useMemo(() => inventoryRows.filter((r) => r.active !== false), [inventoryRows])
  const inventoryStats = useMemo(() => ({ total: activeInventoryRows.length, available: activeInventoryRows.filter((r) => Number(r.quantity ?? 0) > 0 && !(Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0))).length, low: activeInventoryRows.filter((r) => Number(r.quantity ?? 0) > 0 && Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0)).length, out: activeInventoryRows.filter((r) => Number(r.quantity ?? 0) <= 0).length }), [activeInventoryRows])

  const topSellingProducts = useMemo(() => {
    const totals = new Map<string, { name: string; quantity: number }>()
    for (const sale of reportSales) for (const line of (Array.isArray(sale.lines) ? sale.lines as Row[] : [])) { const key = String(line.product_id ?? line.description ?? 'Producto'); const current = totals.get(key) ?? { name: String(line.description ?? 'Producto'), quantity: 0 }; current.quantity += Number(line.quantity ?? 0); totals.set(key, current) }
    return [...totals.values()].sort((a,b) => b.quantity - a.quantity).slice(0,5)
  }, [reportSales])
  const sumCurrency = (items: Row[], field: string, currency: string) => items.filter(x => String(x.currency ?? '') === currency).reduce((sum,x) => sum + Number(x[field] ?? 0),0)
  const presentationOptions = useMemo(() => [...new Set(inventoryRows.map((r) => String(r.presentation ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [inventoryRows])
  const categoryTabs = useMemo(() => categories.filter(category => category.active !== false && inventoryRows.some(product => String(product.category_id ?? '') === String(category.id))).sort((a,b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'es')), [categories, inventoryRows])
  const visibleRows = useMemo(() => {
    if (section !== 'Inventario') return rows
    let filtered = inventoryRows
    if (search.trim()) { const term = search.trim().toLocaleLowerCase('es'); filtered = filtered.filter((r) => String(r.name ?? '').toLocaleLowerCase('es').includes(term) || String(r.sku ?? '').toLocaleLowerCase('es').includes(term)) }
    if (selectedCategory) {
      const categoryName = String(categories.find((category) => String(category.id) === selectedCategory)?.name ?? '').trim().toLocaleLowerCase('es')
      filtered = filtered.filter((r) => String(r.category_id ?? '') === selectedCategory || String(r.presentation ?? '').trim().toLocaleLowerCase('es') === categoryName)
    }
    if (selectedPresentation) filtered = filtered.filter((r) => String(r.presentation ?? '').trim() === selectedPresentation)
    if (inventoryView === 'alerts') filtered = filtered.filter((r) => r.active !== false && (Number(r.quantity ?? 0) <= 0 || (Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0))))
    if (inventoryView === 'products') {
      if (stockFilter === 'out') filtered = filtered.filter((r) => Number(r.quantity ?? 0) <= 0)
      if (stockFilter === 'low') filtered = filtered.filter((r) => Number(r.quantity ?? 0) > 0 && Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0))
      if (stockFilter === 'available') filtered = filtered.filter((r) => Number(r.quantity ?? 0) > 0 && !(Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0)))
    }
    return filtered
  }, [rows, section, selectedCategory, selectedPresentation, inventoryRows, inventoryView, stockFilter, search])

  useEffect(() => {
    if (!user) return
    let live = true
    const today = localDate()
    purchases.getExchangeRate(today).then(result => {
      if (!live) return
      if (result.ok) { setBcvRate(Number(result.data.rate)); setBcvRateId(String(result.data.id)); setBcvRequired(false) }
      else { setBcvRate(null); setBcvRateId(''); setBcvRequired(true) }
    }).catch(() => { if (live) setBcvRequired(true) })
    return () => { live = false }
  }, [user, purchases])

  async function saveTodayRate() {
    const value = Number(bcvInput.replace(',', '.'))
    if (!user || !Number.isFinite(value) || value <= 0) { setMessage('Introduce una tasa BCV válida.'); return }
    setBusy(true); setMessage('')
    const { data, error } = await db.rpc('jam_inventory_save_bcv_rate', { p_rate: value, p_effective_at: localDate(), p_source: 'BCV oficial', p_actor_id: user.id })
    setBusy(false)
    if (error) { setMessage(error.message); return }
    setBcvRate(Number((data as Row).rate)); setBcvRateId(String((data as Row).id)); setBcvRequired(false); setBcvInput('')
    setMessage('Tasa BCV guardada para hoy.')
  }

  async function downloadFullExcel() {
    setExporting(true); setMessage('')
    const tables = [
      ['Productos','jam_products'],['Categorías','jam_categories'],['Existencias','jam_stock_balances'],['Movimientos inventario','jam_inventory_movements'],
      ['Proveedores','jam_suppliers'],['Compras','jam_purchases'],['Detalle compras','jam_purchase_lines'],['Recepciones compras','jam_purchase_receipts'],['Detalle recepciones','jam_purchase_receipt_lines'],['Cuentas por pagar','jam_supplier_payables'],['Pagos proveedores','jam_supplier_payments'],
      ['Clientes','jam_customers'],['Ventas','jam_sales'],['Detalle ventas','jam_sale_lines'],['Cobros ventas','jam_sale_payments'],['Cuentas por cobrar','jam_receivables'],['Abonos clientes','jam_customer_payments'],
      ['Cotizaciones','jam_quotes'],['Detalle cotizaciones','jam_quote_lines'],['Tasas BCV','jam_exchange_rates'],['Métodos de pago','jam_payment_methods'],['Cierres de caja','jam_daily_closings'],['Sesiones caja','jam_cash_sessions'],['Movimientos caja','jam_cash_movements'],['Documentos','jam_commercial_documents'],['Auditoría','jam_system_audit'],
    ] as const
    const sheets: Array<{name:string; rows:Row[]}> = []
    const warnings: string[] = []
    try {
      for (const [label, table] of tables) {
        const { data, error } = await db.from(table as never).select('*').limit(10000) as {data: unknown[] | null; error: {message:string} | null}
        if (error) { warnings.push(label + ': ' + error.message); continue }
        sheets.push({ name: label, rows: (data ?? []) as Row[] })
      }
      if (!sheets.length) throw new Error('No se pudieron leer tablas para el informe. Revisa los permisos de tu usuario.')
      if (warnings.length) sheets.push({name:'Avisos',rows:warnings.map(message=>({detalle:message}))})
      const xmlEscape = (value: unknown) => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
      const cell = (value: unknown) => {
        const raw = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
        const numeric = typeof value === 'number' || (typeof value === 'string' && raw.trim() !== '' && /^-?\d+(?:\.\d+)?$/.test(raw))
        return '<Cell><Data ss:Type="' + (numeric ? 'Number' : 'String') + '">' + xmlEscape(raw) + '</Data></Cell>'
      }
      const sheetXml = sheets.map(sheet => {
        const keys = [...new Set(sheet.rows.flatMap(row=>Object.keys(row)))]
        const header = keys.length ? '<Row>' + keys.map(cell).join('') + '</Row>' : '<Row><Cell><Data ss:Type="String">Sin registros</Data></Cell></Row>'
        const body = sheet.rows.map(row=>'<Row>'+keys.map(key=>cell(row[key])).join('')+'</Row>').join('')
        const safeName = sheet.name.slice(0,31).replace(/[\\/?*:[\]]/g,' ')
        return '<Worksheet ss:Name="' + xmlEscape(safeName) + '"><Table>' + header + body + '</Table></Worksheet>'
      }).join('')
      const workbook = '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' + sheetXml + '</Workbook>'
      const blob = new Blob(['\\uFEFF', workbook], {type:'application/vnd.ms-excel;charset=utf-8'})
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = 'Informe_Completo_Pinturas_JAM_' + localDate() + '.xls'
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url)
      setMessage('Informe Excel generado con ' + sheets.length + ' hojas.' + (warnings.length ? ' Algunas hojas no se pudieron leer; revisa la hoja Avisos.' : ''))
    } catch (e) { setMessage(errorText(e)) }
    finally { setExporting(false) }
  }

  if (ready && user && bcvRequired) return <main className="grid min-h-screen place-items-center bg-[#f3f5f8] p-5"><section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl"><p className="text-xs font-black tracking-[.2em] text-orange-600">PINTURAS JAM</p><h1 className="mt-2 text-2xl font-black text-[#172b4d]">Tasa BCV del día</h1><p className="mt-2 text-sm text-slate-600">Registra la tasa oficial antes de comenzar. Se aplicará a cotizaciones, ventas y cierres de caja.</p><label className="mt-5 block text-sm font-semibold">1 USD equivale a (Bs.)<input autoFocus inputMode="decimal" value={bcvInput} onChange={e=>setBcvInput(e.target.value)} placeholder="Ej. 250,00" className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-4 text-2xl font-bold" /></label>{message && <p className="mt-3 text-sm text-red-600">{message}</p>}<button onClick={()=>void saveTodayRate()} disabled={busy} className="mt-5 w-full rounded-xl bg-orange-600 px-5 py-4 font-bold text-white disabled:opacity-50">{busy?'Guardando…':'Guardar tasa y entrar'}</button></section></main>

  if (!ready) return <main className="min-h-screen bg-slate-50 p-8 text-slate-700">Cargando sesión segura…</main>

  if (!user) return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7fa] px-4 py-10 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <Image src="/pinturas-jam-logo.jpg" alt="Pinturas JAM" width={56} height={56} className="h-14 w-14 rounded-full object-contain" priority />
          <div><p className="text-lg font-bold tracking-tight text-[#172b4d]">Pinturas JAM</p><p className="text-xs text-slate-500">Sistema de gestión</p></div>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Iniciar sesión</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Ingresa con tu usuario autorizado para continuar.</p>
        <form onSubmit={signIn} className="mt-7 space-y-4">
          <label className="block text-sm font-medium text-slate-700">Correo electrónico
            <input className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#244477] focus:ring-2 focus:ring-blue-100" type="email" autoComplete="username" placeholder="nombre@empresa.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block text-sm font-medium text-slate-700">Contraseña
            <input className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#244477] focus:ring-2 focus:ring-blue-100" type="password" autoComplete="current-password" placeholder="Tu contraseña" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button disabled={busy} className="flex w-full items-center justify-center rounded-lg bg-[#172b4d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#213d67] disabled:opacity-60">{busy ? 'Verificando…' : 'Entrar al sistema'}</button>
        </form>
        {message && <p role="alert" className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">{message}</p>}
        <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-400">Acceso protegido. Solo pueden ingresar usuarios previamente autorizados.</p>
      </section>
    </main>
  )

  return <main className="min-h-screen bg-[#f3f5f9] text-slate-900">
    <div className="mx-auto flex min-h-screen max-w-[1800px] flex-col md:flex-row">
      <aside className="relative z-20 w-full shrink-0 bg-[#10264b] px-4 py-4 text-white shadow-xl md:sticky md:top-0 md:h-screen md:w-[258px] md:px-5 md:py-7">
        <div className="mb-7 flex items-center gap-3 border-b border-white/10 px-1 pb-6">
          <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg"><Image src="/pinturas-jam-logo.jpg" alt="Pinturas JAM" width={48} height={48} className="h-12 w-12 object-contain" /></div>
          <div><p className="text-[15px] font-extrabold tracking-wide">PINTURAS JAM</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-200">Gestión comercial</p></div>
        </div>
        <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-300/70">Espacio de trabajo</p>
        <nav aria-label="Navegación principal" className="grid grid-cols-2 gap-2 pb-1 sm:grid-cols-3 md:flex md:flex-col md:gap-1.5 md:overflow-visible">
          {sections.map((item) => <button key={item} type="button" onClick={() => { setSection(item); setSearch(''); setSelectedCategory('') }} aria-current={section === item ? 'page' : undefined} className={`group flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-3 text-left text-[12px] font-semibold transition-all duration-200 sm:px-3 sm:text-[13px] md:w-full ${section === item ? 'bg-[#f28b24] text-white shadow-lg shadow-orange-950/25' : 'text-blue-100/85 hover:bg-white/10 hover:text-white'}`}><span className={`flex h-7 w-7 items-center justify-center rounded-lg text-base ${section === item ? 'bg-white/15' : 'bg-white/5 group-hover:bg-white/10'}`}>{({Inicio:'⌂',Inventario:'▦',Ventas:'↗',Compras:'＋',Cotizaciones:'▤',Cuentas:'◷',Historial:'▣','Resumen del negocio':'◫'} as Record<Section,string>)[item]}</span><span className="min-w-0 break-words leading-tight">{item === 'Resumen del negocio' ? 'Reportes' : item}</span>{section === item && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />}</button>)}
        </nav>
        <div className="mt-7 hidden rounded-xl border border-white/10 bg-white/5 p-3 md:block"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.12)]" /><span className="text-[11px] font-semibold text-blue-100">Sistema conectado</span></div><p className="mt-2 text-[10px] leading-4 text-blue-200/65">Pinturas JAM · Área privada de operaciones</p></div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 py-4 backdrop-blur-xl sm:px-7 lg:px-10">
          <div><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400"><span>Panel de control</span><span className="text-orange-500">/</span><span className="text-orange-600">Operaciones</span></div><h1 className="mt-1 text-[22px] font-extrabold tracking-tight text-[#10264b] sm:text-[26px]">{section === 'Resumen del negocio' ? 'Reportes' : section}</h1><p className="mt-0.5 text-xs text-slate-500">{section === 'Inicio' ? 'Accesos directos a las tareas de cada día' : section === 'Inventario' ? 'Control de productos y existencias' : section === 'Ventas' ? 'Registra ventas y consulta operaciones' : section === 'Compras' ? 'Registra mercancía recibida' : section === 'Cotizaciones' ? 'Prepara cotizaciones para tus clientes' : section === 'Cuentas' ? 'Consulta saldos, cobros y pagos' : 'Consulta los resultados del negocio'}</p></div>
          <div className="flex items-center gap-2 sm:gap-3"><div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-500" /><span className="max-w-[170px] truncate text-[11px] font-medium text-slate-600">{user.email ?? user.id}</span></div><button onClick={() => void load()} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50">↻ <span className="hidden sm:inline">Actualizar</span></button><button onClick={() => void signOut()} className="rounded-xl bg-[#10264b] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-950/15 transition hover:bg-[#1b3a6b]">Salir</button></div>
        </header>
        <div className="min-w-0 flex-1 p-4 sm:p-6 lg:px-9 lg:py-7">
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <a href="/caja" className="group flex min-h-[88px] items-center gap-4 rounded-2xl bg-[#10264b] px-5 py-4 text-white shadow-lg shadow-blue-950/10 transition hover:bg-[#193b68] sm:px-6">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10 text-2xl">＄</span>
          <span className="min-w-0 flex-1"><strong className="block text-base font-extrabold sm:text-lg">Caja y cierres</strong><small className="mt-1 block text-xs text-blue-100/80">Abrir caja, registrar movimientos y cerrar el día</small></span><span className="text-2xl text-orange-300">›</span>
        </a>
        <a href="/administracion" className="group flex min-h-[88px] items-center gap-4 rounded-2xl border border-orange-200 bg-white px-5 py-4 text-[#10264b] shadow-sm transition hover:border-orange-400 hover:shadow-md sm:px-6">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-2xl text-orange-600">⚙</span>
          <span className="min-w-0 flex-1"><strong className="block text-base font-extrabold sm:text-lg">Administración</strong><small className="mt-1 block text-xs text-slate-500">Usuarios, configuración y auditoría</small></span><span className="text-2xl text-orange-500">›</span>
        </a>
      </div>
      {notice && <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{notice}</p>}
    {section === 'Inicio' && <section className="space-y-5">
      <div className="rounded-2xl bg-[#172b4d] p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Pinturas JAM · Operaciones</p>
        <h2 className="mt-2 text-2xl font-bold sm:text-3xl">¿Qué necesitas hacer hoy?</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">Entra directamente al apartado que necesitas. Tus operaciones quedan conectadas con el inventario y los registros del negocio.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <button type="button" onClick={() => { setSection('Inventario'); setInventoryView('products') }} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md"><span className="text-2xl">▦</span><span className="mt-3 block text-base font-bold text-[#172b4d]">Inventario</span><span className="mt-1 block text-sm text-slate-500">Productos, precios y existencias.</span></button>
        <button type="button" onClick={() => setSection('Ventas')} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md"><span className="text-2xl">↗</span><span className="mt-3 block text-base font-bold text-[#172b4d]">Ventas</span><span className="mt-1 block text-sm text-slate-500">Registrar ventas y consultar historial.</span></button>
        <button type="button" onClick={() => setSection('Compras')} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md"><span className="text-2xl">＋</span><span className="mt-3 block text-base font-bold text-[#172b4d]">Compras</span><span className="mt-1 block text-sm text-slate-500">Registrar entradas de mercancía.</span></button>
        <a href="/caja" className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md"><span className="text-2xl">＄</span><span className="mt-3 block text-base font-bold text-[#172b4d]">Caja y cierres</span><span className="mt-1 block text-sm text-slate-500">Movimientos, arqueo y cierre diario.</span></a>
        <button type="button" onClick={() => { setSection('Cuentas'); setAccountView('receivable') }} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md"><span className="text-2xl">◷</span><span className="mt-3 block text-base font-bold text-[#172b4d]">Clientes y saldos</span><span className="mt-1 block text-sm text-slate-500">Cuentas por cobrar y por pagar.</span></button>
        <button type="button" onClick={() => setSection('Resumen del negocio')} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md"><span className="text-2xl">◫</span><span className="mt-3 block text-base font-bold text-[#172b4d]">Reportes</span><span className="mt-1 block text-sm text-slate-500">Ventas, compras y balance comercial.</span></button>
      </div>
      <p className="text-center text-xs text-slate-400">PINTURAS JAM · Sistema de gestión comercial</p>
    </section>}
    {section !== 'Inicio' && <section className="mt-5 overflow-hidden rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-[0_12px_40px_-28px_rgba(15,35,70,0.35)] sm:p-6 lg:p-7"><div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-600">Gestión diaria</p><p className="mt-1 text-sm font-semibold text-[#10264b]">{section === "Inventario" ? "Consulta y administra tus productos" : section === "Ventas" ? "Actividad comercial y registro de ventas" : section === "Compras" ? "Entradas de mercancía y proveedores" : "Consulta y administra la información"}</p></div>{(section !== 'Inventario' || inventoryView === 'products' || inventoryView === 'alerts') && <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={section === 'Inventario' ? 'Buscar por nombre o código…' : section === 'Ventas' ? 'Buscar venta…' : `Buscar ${section.toLowerCase()}…`} aria-label={`Buscar ${section.toLowerCase()}`} className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100" />}</div>
     {section === 'Inventario' && ['products', 'alerts'].includes(inventoryView) && <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4"><div className="rounded-2xl bg-[#eaf0ff] p-4 sm:p-5"><span className="text-2xl text-[#31599d]">◇</span><p className="mt-2 text-3xl font-extrabold tabular-nums text-[#203b68]">{inventoryStats.total.toLocaleString('es-VE')}</p><p className="mt-1 text-sm text-[#405b83]">Productos registrados</p></div><div className="rounded-2xl bg-[#e8f5ed] p-4 sm:p-5"><span className="text-2xl text-[#3d8657]">✓</span><p className="mt-2 text-3xl font-extrabold tabular-nums text-[#2d6240]">{inventoryStats.available.toLocaleString('es-VE')}</p><p className="mt-1 text-sm text-[#477657]">Disponibles</p></div><div className="rounded-2xl bg-[#fff4df] p-4 sm:p-5"><span className="text-2xl text-[#a66b1d]">△</span><p className="mt-2 text-3xl font-extrabold tabular-nums text-[#88551b]">{inventoryStats.low.toLocaleString('es-VE')}</p><p className="mt-1 text-sm text-[#8d6838]">Stock bajo</p></div><div className="rounded-2xl bg-[#faeaea] p-4 sm:p-5"><span className="text-2xl text-[#b54842]">⊗</span><p className="mt-2 text-3xl font-extrabold tabular-nums text-[#963b36]">{inventoryStats.out.toLocaleString('es-VE')}</p><p className="mt-1 text-sm text-[#a0524c]">Agotados</p></div></div>}
    {section === 'Inventario' && <div className="mb-5 flex items-center justify-end">
      <label className="flex items-center gap-2 text-xs text-slate-500">
        <span>Ver</span>
        <select aria-label="Apartado de inventario" value={inventoryView} onChange={(e) => { setInventoryView(e.target.value as typeof inventoryView); setSelectedCategory(''); setSelectedPresentation(''); setStockFilter('all') }} className="min-w-40 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none transition focus:border-[#244477] focus:ring-2 focus:ring-blue-100">
          <option value="products">Productos</option>
          <option value="movements">Movimientos</option>
        </select>
      </label>
    </div>}
    {section === 'Inventario' && ['products', 'categories', 'minimum'].includes(inventoryView) && <>
      {inventoryView === 'minimum' && <div className="max-w-3xl"><form onSubmit={saveMinimumStock} className="mt-5 grid gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 md:grid-cols-4">
         <div className="md:col-span-4"><h3 className="font-semibold text-slate-800">Configurar stock mínimo</h3><p className="mt-1 text-xs text-slate-600">Se mostrará una alerta cuando la existencia llegue al mínimo o quede por debajo.</p></div>
         <label className="text-sm">Producto<select required value={minimumProduct} onChange={(e) => setMinimumProduct(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"><option value="">Seleccionar producto…</option>{rows.map((r) => <option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}</select></label>
         <label className="text-sm">Depósito<select required value={minimumWarehouse} onChange={(e) => setMinimumWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{inventoryWarehouses.map((w) => <option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
         <label className="text-sm">Cantidad mínima<input required min="0" step="0.000001" type="number" value={minimumValue} onChange={(e) => setMinimumValue(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         <button disabled={busy} className="self-end rounded-lg bg-[#172b4d] px-4 py-2 font-semibold text-white disabled:opacity-50">Guardar mínimo</button>
       </form></div>}
      {inventoryView === 'categories' && <div className="max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-extrabold tracking-tight text-slate-900">Categorías</h2><p className="mt-1 text-sm text-slate-500">Crea, edita o elimina las categorías de tus productos.</p></div>
          <button type="button" onClick={() => { setEditingCategoryId(""); setCategoryName(""); setInventoryView('products') }} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#172b4d] shadow-sm transition hover:border-orange-300 hover:bg-orange-50"><span aria-hidden="true">←</span> Volver al inventario</button>
        </div>
        <form onSubmit={createCategory} className="mt-2 flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-4">
         <div className="w-full text-sm font-semibold">{editingCategoryId ? "Editar categoría" : "Administrar categorías"}</div>
        <label className="min-w-0 flex-1 text-sm font-medium">Nueva categoría
          <input required maxLength={80} value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="Ej. Pinturas interiores" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
        </label>
        <button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold disabled:opacity-50">{editingCategoryId ? "Guardar cambios" : "Crear categoría"}</button>{editingCategoryId && <button type="button" onClick={() => { setEditingCategoryId(""); setCategoryName("") }} className="rounded-lg border border-slate-300 bg-white px-4 py-2">Cancelar</button>}
      </form>
        <div className="mt-3 rounded-xl border border-slate-200 p-3"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Editar o eliminar categorías</p><div className="flex flex-wrap gap-2">{categories.map((c) => <div key={String(c.id)} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"><span className="font-semibold">{String(c.name)}</span><button type="button" onClick={() => { setEditingCategoryId(String(c.id)); setCategoryName(String(c.name)) }} className="font-semibold text-blue-700 underline">Editar</button><button type="button" onClick={() => void deleteCategory(c)} disabled={busy} aria-label={`Eliminar categoría ${String(c.name)}`} className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-50">Eliminar</button></div>)}</div></div>
      </div>}
      {inventoryView === 'products' && <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Gestión de productos</h2>
          <button type="button" onClick={() => setProductFormOpen(v => !v)} className="rounded-xl bg-[#172b4d] px-4 py-2.5 text-sm font-bold text-white shadow-sm">{productFormOpen ? 'Cerrar formulario' : '+ Agregar producto'}</button>
        </div>
        {productFormOpen && <form onSubmit={createProduct} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 md:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700">Nombre del producto *<input required maxLength={160} value={productName} onChange={e=>setProductName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal" placeholder="Ej. Cuñete de pintura" /></label>
          <label className="text-sm font-semibold text-slate-700">Código / SKU<input maxLength={80} value={productSku} onChange={e=>setProductSku(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal" placeholder="Ej. PNT-001" /></label>
          <label className="text-sm font-semibold text-slate-700">Categoría<select value={productCategory} onChange={e=>setProductCategory(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal"><option value="">Sin categoría</option>{categories.filter(c=>c.active!==false).map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label>
          <label className="text-sm font-semibold text-slate-700">Presentación<input value={productPresentation} onChange={e=>setProductPresentation(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal" placeholder="Galón, cuñete, litro…" /></label>
          <label className="text-sm font-semibold text-slate-700">Unidad<select value={productUnit} onChange={e=>setProductUnit(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal"><option value="unidad">Unidad</option><option value="galón">Galón</option><option value="cuñete">Cuñete</option><option value="litro">Litro</option><option value="kilogramo">Kilogramo</option></select></label>
          <label className="text-sm font-semibold text-slate-700">Color<input value={productColor} onChange={e=>setProductColor(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal" /></label>
          <label className="text-sm font-semibold text-slate-700">Precio BCV ($)<input inputMode="decimal" value={productBcvPrice} onChange={e=>setProductBcvPrice(e.target.value)} placeholder="12.00" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal" /></label>
          <label className="text-sm font-semibold text-slate-700">Precio de venta ($)<input inputMode="decimal" value={productPrice} onChange={e=>setProductPrice(e.target.value)} placeholder="10.00" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal" /></label>
          <div className="flex flex-wrap items-end gap-2 md:col-span-3"><button disabled={busy} className="rounded-xl bg-[#172b4d] px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Guardando…' : editingProduct ? 'Guardar cambios' : 'Guardar producto'}</button>{editingProduct && <button type="button" onClick={()=>{setEditingProduct(null);setProductName('');setProductSku('');setProductCategory('');setProductPresentation('');setProductColor('');setProductPrice('');setProductBcvPrice('');setProductFormOpen(false)}} className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold">Cancelar</button>}</div>
        </form>}
        <div className="flex flex-wrap gap-2">
          {([{key:'all',label:'Todos'},{key:'available',label:'Disponibles'},{key:'low',label:'Stock bajo'},{key:'out',label:'Agotados'}] as const).map(item=><button key={item.key} type="button" onClick={()=>setStockFilter(item.key)} className={`rounded-full px-4 py-2 text-sm font-bold transition ${stockFilter===item.key ? 'bg-[#e8efff] text-[#28518f]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{item.label}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-500">Categoría</label>
          <select value={selectedCategory} onChange={e=>setSelectedCategory(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">Todas las categorías</option>{categories.filter(c=>c.active!==false).map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select>
          <button type="button" onClick={()=>setInventoryView('categories')} className="text-xs font-bold text-blue-700 underline">Administrar categorías</button>
        </div>
        {visibleRows.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center"><p className="font-semibold text-slate-700">{search.trim() ? 'No encontramos productos con esa búsqueda' : 'Aún no hay productos para mostrar'}</p><p className="mt-1 text-sm text-slate-500">{search.trim() ? 'Prueba con otro nombre o código.' : 'Agrega un producto para comenzar.'}</p></div> : <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {visibleRows.map((r,i)=>{const qty=Number(r.quantity??0);const min=Number(r.minimum_stock??0);const status=qty<=0?'Agotado':min>0&&qty<=min?'Stock bajo':'Disponible';const tone=status==='Disponible'?'bg-emerald-100 text-emerald-700':status==='Stock bajo'?'bg-orange-100 text-orange-700':'bg-red-100 text-red-700';return <article key={String(r.id??i)} className="rounded-2xl border border-slate-200 bg-[#f5f5f5] p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-lg font-extrabold text-slate-900">{String(r.name??'Producto')}</h3><p className="mt-1 text-sm text-slate-500">Código: {String(r.sku??'Sin código')}</p></div><span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${tone}`}>{status}</span></div>
            <div className="mt-5 grid grid-cols-2 items-end gap-3"><div><p className="text-3xl font-bold tabular-nums text-slate-900">{qty.toLocaleString('es-VE')}</p><p className="mt-1 text-sm text-slate-500">Existencias</p></div><div className="text-right"><p className="text-3xl font-bold tabular-nums text-slate-900">{(r.bcv_price ?? r.sale_price)==null?'—':'
            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3"><p className="text-xs text-slate-500">{String(r.presentation??'')}{r.color? ' · '+String(r.color):''}</p><div className="flex gap-4"><button type="button" onClick={()=>beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={()=>void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></div>
          </article>})}
        </div>}
      </div>}

    </>}
    {section === 'Inventario' && inventoryView === 'movements' && <div className="mt-4 space-y-4">
       <form onSubmit={saveInventoryMovement} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-5">
         <div className="md:col-span-5"><h3 className="font-semibold">Registrar movimiento</h3><p className="text-xs text-slate-500">Cada entrada, salida o ajuste queda guardado en el historial.</p></div>
         <label className="text-sm">Tipo<select value={movementType} onChange={(e) => setMovementType(e.target.value as 'entry' | 'exit' | 'adjustment')} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="entry">Entrada</option><option value="exit">Salida</option><option value="adjustment">Ajuste</option></select></label>
         <label className="text-sm md:col-span-2">Producto<select required value={movementProduct} onChange={(e) => setMovementProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{rows.filter((r) => r.active !== false).map((r) => <option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}</select></label>
         <label className="text-sm md:col-span-2">Depósito<select required value={movementWarehouse} onChange={(e) => setMovementWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{inventoryWarehouses.map((w) => <option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
         <label className="text-sm">Cantidad<input required type="number" min="0.000001" step="0.000001" value={movementQuantity} onChange={(e) => setMovementQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         {movementType === 'adjustment' && <label className="text-sm">Diferencia (+/-)<input required type="number" step="0.000001" value={movementDelta} onChange={(e) => setMovementDelta(e.target.value)} placeholder="Ej. -2 o 5" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>}
         <label className="text-sm md:col-span-2">Motivo / referencia<input required={movementType === 'adjustment'} value={movementReason} onChange={(e) => setMovementReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         <button disabled={busy} className="self-end rounded-lg bg-[#172b4d] px-4 py-2 font-semibold text-white disabled:opacity-50">Guardar movimiento</button>
       </form>
       <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[760px] text-sm"><thead className="bg-slate-50"><tr>{['Fecha','Producto','Depósito','Tipo','Cantidad','Saldo','Motivo'].map((h) => <th key={h} className="p-3 text-left text-xs font-bold uppercase text-slate-500">{h}</th>)}</tr></thead><tbody>{movementRows.map((m) => <tr key={String(m.id)} className="border-t border-slate-100"><td className="p-3">{m.created_at ? new Date(String(m.created_at)).toLocaleString('es-VE') : '—'}</td><td className="p-3">{String(rows.find((r) => String(r.id) === String(m.product_id))?.name ?? m.product_id)}</td><td className="p-3">{String(inventoryWarehouses.find((w) => String(w.id) === String(m.warehouse_id))?.name ?? m.warehouse_id)}</td><td className="p-3">{m.movement_type === 'entry' ? 'Entrada' : m.movement_type === 'exit' ? 'Salida' : m.movement_type === 'adjustment' ? 'Ajuste' : String(m.movement_type)}</td><td className="p-3">{String(m.quantity_delta)}</td><td className="p-3">{String(m.balance_after)}</td><td className="p-3">{String(m.reason ?? '—')}</td></tr>)}</tbody></table>{movementRows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Todavía no hay movimientos registrados.</p>}</div>
     </div>}
    {section === 'Ventas' && <div className="mt-5 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-extrabold text-[#172b4d]">Registrar venta</h2>
        <form onSubmit={addCartLine} className="mt-3 grid gap-3 md:grid-cols-4">
          <label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label>
          <label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <label className="text-sm">Precio USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button>
        </form>
        {cart.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Total</th><th /></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId+'-'+i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <label className="text-sm md:col-span-2">Cliente (opcional)<select value={saleCustomerId} onChange={e=>setSaleCustomerId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Cliente ocasional</option>{customerRows.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label>
          
          <label className="text-sm">Método de pago<select required value={salePaymentMethod} onChange={e=>setSalePaymentMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar método…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label>
          
          <label className="text-sm">Depósito<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
          <label className="text-sm md:col-span-2">Referencia del pago (opcional)<input value={salePaymentReference} onChange={e=>setSalePaymentReference(e.target.value)} placeholder="N.º de transferencia / referencia" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
        </div>
        <label className="mt-3 block text-sm">Nota (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100" /></label>
        <button onClick={()=>void saveSale()} disabled={busy || !cart.length || !salePaymentMethod || !saleWarehouse} className="mt-4 rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Registrar venta'}</button>
      </div>
      <button type="button" onClick={()=>{setSection('Historial');setSearch('')}} className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left"><span><strong className="block text-[#172b4d]">Historial de ventas y compras</strong><span className="text-xs text-slate-500">Consulta ambos movimientos en un solo lugar</span></span><span className="text-2xl text-orange-600">›</span></button>
    </div>}
    {section === 'Cotizaciones' && <div className="mt-5 space-y-5">
      <form onSubmit={addCartLine} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-4"><label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label><label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Precio unitario USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button></form>
      {cart.length>0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio USD</th><th className="p-3 text-right">Importe USD</th><th></th></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId + '-' + i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(c=>c.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-3"><label className="text-sm md:col-span-2">Cliente *<select required value={saleCustomerId} onChange={e=>setSaleCustomerId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Cliente ocasional</option>{customerRows.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label><label className="text-sm">Válida hasta<input type="date" min={localDate()} value={quoteValidUntil} onChange={e=>setQuoteValidUntil(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><div className="self-center rounded-xl bg-[#eaf0ff] px-3 py-3 text-sm text-[#203b68]">Cotización en <strong>USD</strong> · BCV: <strong>{bcvRate ? bcvRate.toFixed(2)+' Bs/USD' : 'pendiente'}</strong> · Equivale: <strong>Bs. {(Number(documentTotal())*(bcvRate||0)).toFixed(2)}</strong></div><div className="self-end rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Moneda: <strong>USD</strong></div><label className="text-sm">Depósito de salida<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Notas (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label></div>
      <div className="flex flex-wrap gap-2"><button onClick={saveQuote} disabled={busy||!cart.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Guardar cotización</button><button type="button" onClick={()=>setCart([])} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold">Vaciar cotización</button></div>
      <p className="text-xs text-slate-500">La cotización no descuenta inventario ni registra cobros. Al confirmarla se descuenta mercancía y se crea la cuenta por cobrar; el cliente debe tener crédito autorizado.</p>
    </div>}
    {section === 'Compras' && <div className="mt-5 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar compra</h2><button type="button" onClick={()=>setSupplierFormOpen(v=>!v)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">{supplierFormOpen?'Cerrar':'＋ Nuevo proveedor'}</button></div>{supplierFormOpen && <form onSubmit={e=>{e.preventDefault();void createSupplier()}} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3"><label className="text-sm">Nombre del proveedor *<input required value={newSupplierName} onChange={e=>setNewSupplierName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">RIF (opcional)<input value={newSupplierTaxId} onChange={e=>setNewSupplierTaxId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Teléfono (opcional)<input value={newSupplierPhone} onChange={e=>setNewSupplierPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white sm:col-span-3">Guardar proveedor</button></form>}<div className="mt-3 grid gap-3 md:grid-cols-3"><label className="text-sm">Proveedor<select required value={purchaseSupplier} onChange={e=>setPurchaseSupplier(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar proveedor…</option>{purchaseSuppliers.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select></label><label className="text-sm">N.º de documento<input value={purchaseDocument} onChange={e=>setPurchaseDocument(e.target.value)} placeholder="Automático si se deja vacío" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Fecha de compra<input type="date" value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Recibir en<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label></div>
      <form onSubmit={addPurchaseLine} className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 md:grid-cols-6"><label className="text-sm md:col-span-2">Producto<select required value={purchaseProduct} onChange={e=>setPurchaseProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseProducts.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)} · {String(x.sku ?? 'Sin código')}</option>)}</select></label><label className="text-sm">Cantidad<input required value={purchaseQuantity} onChange={e=>setPurchaseQuantity(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Costo unitario USD<input required value={purchaseUnitCost} onChange={e=>setPurchaseUnitCost(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold md:col-span-6">Agregar producto</button></form>
      {purchaseLines.length>0 && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Producto</th><th className="p-2">Cantidad</th><th className="p-2">Costo unitario USD</th><th></th></tr></thead><tbody>{purchaseLines.map((line,i)=><tr key={`${line.productId}-${i}`} className="border-b"><td className="p-2">{line.description}</td><td className="p-2">{line.quantity}</td><td className="p-2">USD {line.unitCost}</td><td><button type="button" onClick={()=>setPurchaseLines(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table></div>}
      <label className="block text-sm">Notas<input value={purchaseNotes} onChange={e=>setPurchaseNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={createPurchase} disabled={busy || !purchaseLines.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Registrar compra y actualizar inventario</button></div>
      {purchaseDetail && <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Detalle de compra {String(purchaseDetail.document_number ?? purchaseDetail.documentNumber ?? '')}</h3><p className="text-sm text-slate-600">Estado: {String(purchaseDetail.status)} · Total: {String(purchaseDetail.total)} {String(purchaseDetail.currency)}</p></div><button onClick={()=>setPurchaseDetail(null)} className="text-sm underline">Cerrar detalle</button></div><div className="mt-3 space-y-1 text-sm">{(Array.isArray(purchaseDetail.lines)?purchaseDetail.lines as Row[]:[]).map(line=><p key={String(line.id)}>{String(line.description ?? line.product_id)} — pedido {String(line.quantity)} — recibido {String(line.received_quantity ?? 0)}</p>)}</div><div className="mt-4 flex flex-wrap items-end gap-3">{purchaseDetail.status === 'draft' && <button onClick={approveSelectedPurchase} disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Aprobar compra</button>}{['approved','partially_received'].includes(String(purchaseDetail.status)) && <><label className="text-sm">Recibir en depósito<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><button onClick={receiveSelectedPurchase} disabled={busy || !receiptWarehouse} className="rounded-lg bg-orange-600 px-4 py-2 text-white">Recibir cantidades pendientes y actualizar stock</button></>}</div></div>}
      <p className="text-xs text-slate-500">La compra se aprueba y recibe en el depósito seleccionado. El historial conserva el documento y su recepción.</p>
    </div>}
    {section === 'Cuentas' && <div className="mt-5 space-y-4"><section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-extrabold text-[#172b4d]">Clientes</h2><p className="mt-1 text-xs text-slate-500">Registra aquí los datos básicos de tus clientes.</p></div><button type="button" onClick={() => setCustomerFormOpen(v => !v)} className="rounded-xl bg-[#172b4d] px-4 py-2.5 text-sm font-bold text-white">{customerFormOpen ? "Cerrar" : "+ Crear cliente"}</button></div>{customerFormOpen && <form onSubmit={e => { e.preventDefault(); void createCustomer() }} className="mt-4 grid gap-3 sm:grid-cols-3"><label className="text-sm">Nombre del cliente *<input required value={newCustomerName} onChange={e=>setNewCustomerName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" placeholder="Nombre o empresa" /></label><label className="text-sm">Cédula / RIF (opcional)<input value={newCustomerId} onChange={e=>setNewCustomerId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><label className="text-sm">Teléfono (opcional)<input value={newCustomerPhone} onChange={e=>setNewCustomerPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><button disabled={busy} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white sm:col-span-3">{busy ? "Guardando…" : "Guardar cliente"}</button></form>}</section><nav className="flex gap-2 border-b border-slate-200 pb-2"><button type="button" onClick={()=>setAccountView('receivable')} className={accountView === 'receivable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por cobrar</button><button type="button" onClick={()=>setAccountView('payable')} className={accountView === 'payable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por pagar</button></nav>
      {accountView==='receivable' ? <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar abono de cliente</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedReceivable} onChange={e=>setSelectedReceivable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{reportReceivables.filter(x=>Number(x.balance??x.original_amount??0)>0).map(x=><option key={String(x.id)} value={String(x.id)}>{String(customerRows.find(c=>String(c.id)===String(x.customer_id))?.name??'Cliente')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe recibido<input value={customerPayAmount} onChange={e=>setCustomerPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método de pago<select value={customerPayMethod} onChange={e=>setCustomerPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={customerPayReference} onChange={e=>setCustomerPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerCustomerPayment} disabled={busy||!selectedReceivable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar abono</button></div></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar pago a proveedor</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedPayable} onChange={e=>setSelectedPayable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{payableRows.filter(x=>String(x.status)!=='paid').map(x=><option key={String(x.id)} value={String(x.id)}>{String(purchaseSuppliers.find(v=>String(v.id)===String(x.supplier_id))?.name??'Proveedor')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe pagado<input value={supplierPayAmount} onChange={e=>setSupplierPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método<select value={supplierPayMethod} onChange={e=>setSupplierPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{supplierPaymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={supplierPayReference} onChange={e=>setSupplierPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerSupplierPayment} disabled={busy||!selectedPayable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar pago</button></div></div>}</div>}
    {section === 'Historial' && <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2.5 font-bold text-white">Buscar</button><span className="text-xs text-slate-500">{historySales.length} ventas · {historyPurchases.length} compras</span></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Ventas</h2><p className="text-xs text-slate-500">Registro de operaciones confirmadas</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">N.º</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historySales.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.sale_number??'—')}</td><td className="p-3">{String(x.sale_date??x.created_at??'—')}</td><td className="p-3">USD {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historySales.length&&<p className="p-6 text-center text-sm text-slate-500">Sin ventas en este período</p>}</section>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Compras</h2><p className="text-xs text-slate-500">Entradas y recepciones de mercancía</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Documento</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historyPurchases.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.document_number??'—')}</td><td className="p-3">{String(x.document_date??x.created_at??'—')}</td><td className="p-3">{String(x.currency??'USD')} {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historyPurchases.length&&<p className="p-6 text-center text-sm text-slate-500">Sin compras en este período</p>}</section>
      </div>
    </div>}
    {section === 'Resumen del negocio' && <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 p-4"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Actualizar resumen</button><button type="button" onClick={()=>void downloadFullExcel()} disabled={exporting} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white disabled:opacity-50">{exporting?'Preparando Excel…':'Descargar informe completo Excel'}</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:'Ventas confirmadas',usd:sumCurrency(reportSales,'total','USD'),ves:sumCurrency(reportSales,'total','VES')},{label:'Compras registradas',usd:sumCurrency(reportPurchases,'total','USD'),ves:sumCurrency(reportPurchases,'total','VES')},{label:'Por cobrar',usd:sumCurrency(reportReceivables,'balance','USD'),ves:sumCurrency(reportReceivables,'balance','VES')},{label:'Por pagar',usd:sumCurrency(reportPayables,'balance','USD'),ves:sumCurrency(reportPayables,'balance','VES')}].map(x=><div key={x.label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">{x.label}</p><p className="mt-2 text-lg font-bold">USD {x.usd.toFixed(2)}</p><p className="mt-1 text-sm text-slate-500">VES {x.ves.toFixed(2)}</p></div>)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Productos más vendidos</h2><p className="mt-1 text-xs text-slate-500">Unidades confirmadas en el período.</p>{topSellingProducts.length ? <div className="mt-3 space-y-3">{topSellingProducts.map((p,i)=><div key={p.name} className="flex justify-between border-b border-slate-100 pb-2 text-sm"><span>{i+1}. {p.name}</span><strong>{p.quantity.toLocaleString('es-VE')} uds.</strong></div>)}</div> : <p className="mt-3 text-sm text-slate-500">Sin ventas confirmadas en este período.</p>}</div><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Balance comercial</h2><p className="mt-1 text-xs text-slate-500">Ventas menos compras; no es utilidad neta ni incluye gastos operativos.</p><div className="mt-4 space-y-3"><div className="flex justify-between text-sm"><span>USD</span><strong>{(sumCurrency(reportSales,'total','USD')-sumCurrency(reportPurchases,'total','USD')).toFixed(2)}</strong></div><div className="flex justify-between text-sm"><span>VES</span><strong>{(sumCurrency(reportSales,'total','VES')-sumCurrency(reportPurchases,'total','VES')).toFixed(2)}</strong></div><p className="border-t border-slate-100 pt-3 text-xs text-slate-500">Eventos pendientes de caja: {reportCashPending}</p></div></div></div>
    </div>}    {message && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
    {!(section === 'Inventario' && ['movements', 'categories', 'minimum', 'products', 'alerts'].includes(inventoryView)) && section !== 'Ventas' && section !== 'Historial' && <div className="mt-5 overflow-x-auto">{busy ? <p className="p-8 text-center text-sm text-slate-500">Consultando…</p> : visibleRows.length === 0 ? <div className="p-10 text-center"><p className="font-semibold">{section === 'Inventario' ? 'Aún no hay productos registrados' : 'No hay registros para mostrar'}</p><p className="mt-1 text-sm text-slate-500">{section === 'Inventario' ? 'Agrega tu primer producto para comenzar.' : 'Puede que aún no existan datos o que tu usuario no tenga acceso.'}</p></div> : <>{section === 'Inventario' && <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:hidden">{visibleRows.map((r,i)=><article key={String(r.id ?? i)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-base font-extrabold text-[#172b4d]">{String(r.name ?? 'Producto')}</h3><p className="mt-1 text-xs text-slate-500">{String(categories.find(cat => String(cat.id) === String(r.category_id))?.name ?? r.presentation ?? 'Sin categoría')}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">{Number(r.quantity ?? 0).toLocaleString('es-VE')} uds.</span></div><div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-[11px] text-slate-500">Presentación</p><p className="mt-1 text-sm font-semibold">{pretty(r.presentation)}</p></div><div><p className="text-[11px] text-slate-500">Color</p><p className="mt-1 text-sm font-semibold">{pretty(r.color)}</p></div><div><p className="text-[11px] text-slate-500">Precio BCV</p><p className="mt-1 text-sm font-bold text-[#172b4d]">${pretty(r.bcv_price ?? r.sale_price)} BCV</p><p className="mt-1 text-xs text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div><div><p className="text-[11px] text-slate-500">Estado</p><p className="mt-1 text-xs font-bold">{Number(r.quantity ?? 0) <= 0 ? 'Agotado' : Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0) ? 'Stock bajo' : 'Disponible'}</p></div></div><div className="mt-4 flex gap-5 border-t border-slate-100 pt-3"><button type="button" onClick={() => beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={() => void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></article>)}</div>}<div className={section === 'Inventario' ? 'hidden xl:block' : ''}><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr>{columns.map((c) => <th key={c} className="border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">{({name:'Producto',category_id:'Categoría',presentation:'Presentación',color:'Color',bcv_price:'Precio BCV ($)',sale_price:'Precio USD',quantity:'Existencia',sale_number:'Número',sale_date:'Fecha',minimum_stock:'Stock mínimo',stock_status:'Estado',inventory_value:'Valor USD',customer_id:'Cliente',supplier_id:'Proveedor',original_amount:'Monto original',paidAmount:'Abonado',balance:'Saldo',due_date:'Vencimiento',actions:'Acciones'} as Record<string,string>)[c] ?? c.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{visibleRows.map((r,i) => <tr key={String(r.id ?? i)} onClick={section === 'Compras' ? () => void openPurchase(String(r.id)) : undefined} className={`odd:bg-slate-50 ${section === 'Compras' ? 'cursor-pointer hover:bg-orange-50' : ''}`}>{columns.map((c) => <td key={c} className="max-w-xs border-b border-slate-100 px-3 py-3 text-slate-700">{c === 'actions' && section === 'Inventario' ? <div className="flex min-w-36 flex-wrap gap-2"><button type="button" onClick={(e) => { e.stopPropagation(); beginEditProduct(r) }} className="font-semibold text-blue-700 underline">Editar</button><button type="button" onClick={(e) => { e.stopPropagation(); void deleteProduct(r) }} disabled={busy} className="font-semibold text-red-700 underline">Eliminar</button></div> : c === 'actions' && section === 'Cotizaciones' ? <button type="button" disabled={busy || !['pending','draft'].includes(String(r.status))} onClick={(e) => { e.stopPropagation(); void confirmQuote(r) }} className="rounded-lg bg-[#172b4d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Confirmar operación</button> : c === 'customer_id' ? String(customerRows.find(cu => String(cu.id) === String(r[c]))?.name ?? r[c]) : c === 'supplier_id' ? String(purchaseSuppliers.find(su => String(su.id) === String(r[c]))?.name ?? r[c]) : c === 'category_id' ? String(categories.find(cat => String(cat.id) === String(r[c]))?.name ?? 'Sin categoría') : c === 'bcv_price' ? (r[c] == null ? '—' : '$ ' + Number(r[c]).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' BCV' + (bcvRate ? ' · Bs. '+(Number(r[c])*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : '')) : c === 'sale_price' ? '—' : pretty(r[c])}</td>)}</tr>)}</tbody></table></div></>}</div>}
    </section>}{section !== 'Inicio' && section !== 'Inventario' && <><p className="mt-4 text-xs text-slate-500">El resumen muestra ventas, compras, saldos y productos más vendidos con datos reales. Las cotizaciones sólo mueven inventario y crean cuentas cuando se confirman. Caja y cierres cuentan con su módulo transaccional; la factura fiscal requiere emisor autorizado y validación legal.</p></>}</div></div></div></main>
}+Number(r.bcv_price ?? r.sale_price).toLocaleString('es-VE',{minimumFractionDigits:0,maximumFractionDigits:2})}</p><p className="mt-1 text-sm text-slate-500">Precio BCV</p><p className="mt-1 text-xs font-semibold text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa pendiente'}</p></div></div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3"><p className="text-xs text-slate-500">{String(r.presentation??'')}{r.color? ' · '+String(r.color):''}</p><div className="flex gap-4"><button type="button" onClick={()=>beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={()=>void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></div>
          </article>})}
        </div>}
      </div>}

    </>}
    {section === 'Inventario' && inventoryView === 'movements' && <div className="mt-4 space-y-4">
       <form onSubmit={saveInventoryMovement} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-5">
         <div className="md:col-span-5"><h3 className="font-semibold">Registrar movimiento</h3><p className="text-xs text-slate-500">Cada entrada, salida o ajuste queda guardado en el historial.</p></div>
         <label className="text-sm">Tipo<select value={movementType} onChange={(e) => setMovementType(e.target.value as 'entry' | 'exit' | 'adjustment')} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="entry">Entrada</option><option value="exit">Salida</option><option value="adjustment">Ajuste</option></select></label>
         <label className="text-sm md:col-span-2">Producto<select required value={movementProduct} onChange={(e) => setMovementProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{rows.filter((r) => r.active !== false).map((r) => <option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}</select></label>
         <label className="text-sm md:col-span-2">Depósito<select required value={movementWarehouse} onChange={(e) => setMovementWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{inventoryWarehouses.map((w) => <option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
         <label className="text-sm">Cantidad<input required type="number" min="0.000001" step="0.000001" value={movementQuantity} onChange={(e) => setMovementQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         {movementType === 'adjustment' && <label className="text-sm">Diferencia (+/-)<input required type="number" step="0.000001" value={movementDelta} onChange={(e) => setMovementDelta(e.target.value)} placeholder="Ej. -2 o 5" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>}
         <label className="text-sm md:col-span-2">Motivo / referencia<input required={movementType === 'adjustment'} value={movementReason} onChange={(e) => setMovementReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         <button disabled={busy} className="self-end rounded-lg bg-[#172b4d] px-4 py-2 font-semibold text-white disabled:opacity-50">Guardar movimiento</button>
       </form>
       <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[760px] text-sm"><thead className="bg-slate-50"><tr>{['Fecha','Producto','Depósito','Tipo','Cantidad','Saldo','Motivo'].map((h) => <th key={h} className="p-3 text-left text-xs font-bold uppercase text-slate-500">{h}</th>)}</tr></thead><tbody>{movementRows.map((m) => <tr key={String(m.id)} className="border-t border-slate-100"><td className="p-3">{m.created_at ? new Date(String(m.created_at)).toLocaleString('es-VE') : '—'}</td><td className="p-3">{String(rows.find((r) => String(r.id) === String(m.product_id))?.name ?? m.product_id)}</td><td className="p-3">{String(inventoryWarehouses.find((w) => String(w.id) === String(m.warehouse_id))?.name ?? m.warehouse_id)}</td><td className="p-3">{m.movement_type === 'entry' ? 'Entrada' : m.movement_type === 'exit' ? 'Salida' : m.movement_type === 'adjustment' ? 'Ajuste' : String(m.movement_type)}</td><td className="p-3">{String(m.quantity_delta)}</td><td className="p-3">{String(m.balance_after)}</td><td className="p-3">{String(m.reason ?? '—')}</td></tr>)}</tbody></table>{movementRows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Todavía no hay movimientos registrados.</p>}</div>
     </div>}
    {section === 'Ventas' && <div className="mt-5 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-extrabold text-[#172b4d]">Registrar venta</h2>
        <form onSubmit={addCartLine} className="mt-3 grid gap-3 md:grid-cols-4">
          <label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label>
          <label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <label className="text-sm">Precio USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button>
        </form>
        {cart.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Total</th><th /></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId+'-'+i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          
          <label className="text-sm">Método de pago<select required value={salePaymentMethod} onChange={e=>setSalePaymentMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar método…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label>
          
          <label className="text-sm">Depósito<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
        </div>
        <label className="mt-3 block text-sm">Nota (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100" /></label>
        <button onClick={()=>void saveSale()} disabled={busy || !cart.length || !salePaymentMethod || !saleWarehouse} className="mt-4 rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Registrar venta'}</button>
      </div>
      <button type="button" onClick={()=>{setSection('Historial');setSearch('')}} className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left"><span><strong className="block text-[#172b4d]">Historial de ventas y compras</strong><span className="text-xs text-slate-500">Consulta ambos movimientos en un solo lugar</span></span><span className="text-2xl text-orange-600">›</span></button>
    </div>}
    {section === 'Cotizaciones' && <div className="mt-5 space-y-5">
      <form onSubmit={addCartLine} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-4"><label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label><label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Precio unitario USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button></form>
      {cart.length>0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio USD</th><th className="p-3 text-right">Importe USD</th><th></th></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId + '-' + i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(c=>c.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-3"><div className="self-center rounded-xl bg-[#eaf0ff] px-3 py-3 text-sm text-[#203b68]">Cotización en <strong>USD</strong> · BCV: <strong>{bcvRate ? bcvRate.toFixed(2)+' Bs/USD' : 'pendiente'}</strong> · Equivale: <strong>Bs. {(Number(documentTotal())*(bcvRate||0)).toFixed(2)}</strong></div><div className="self-end rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Moneda: <strong>USD</strong></div><label className="text-sm">Depósito de salida<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Notas (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label></div>
      <div className="flex flex-wrap gap-2"><button onClick={saveQuote} disabled={busy||!cart.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Guardar cotización</button><button type="button" onClick={()=>setCart([])} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold">Vaciar cotización</button></div>
      <p className="text-xs text-slate-500">La cotización no descuenta inventario ni registra cobros. Al confirmarla se descuenta mercancía y se crea la cuenta por cobrar; el cliente debe tener crédito autorizado.</p>
    </div>}
    {section === 'Compras' && <div className="mt-5 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar compra</h2><button type="button" onClick={()=>setSupplierFormOpen(v=>!v)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">{supplierFormOpen?'Cerrar':'＋ Nuevo proveedor'}</button></div>{supplierFormOpen && <form onSubmit={e=>{e.preventDefault();void createSupplier()}} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3"><label className="text-sm">Nombre del proveedor *<input required value={newSupplierName} onChange={e=>setNewSupplierName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">RIF (opcional)<input value={newSupplierTaxId} onChange={e=>setNewSupplierTaxId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Teléfono (opcional)<input value={newSupplierPhone} onChange={e=>setNewSupplierPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white sm:col-span-3">Guardar proveedor</button></form>}<div className="mt-3 grid gap-3 md:grid-cols-3"><label className="text-sm">Proveedor<select required value={purchaseSupplier} onChange={e=>setPurchaseSupplier(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar proveedor…</option>{purchaseSuppliers.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select></label><label className="text-sm">N.º de documento<input value={purchaseDocument} onChange={e=>setPurchaseDocument(e.target.value)} placeholder="Automático si se deja vacío" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Fecha de compra<input type="date" value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Recibir en<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label></div>
      <form onSubmit={addPurchaseLine} className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 md:grid-cols-6"><label className="text-sm md:col-span-2">Producto<select required value={purchaseProduct} onChange={e=>setPurchaseProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseProducts.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)} · {String(x.sku ?? 'Sin código')}</option>)}</select></label><label className="text-sm">Cantidad<input required value={purchaseQuantity} onChange={e=>setPurchaseQuantity(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Costo unitario USD<input required value={purchaseUnitCost} onChange={e=>setPurchaseUnitCost(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold md:col-span-6">Agregar producto</button></form>
      {purchaseLines.length>0 && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Producto</th><th className="p-2">Cantidad</th><th className="p-2">Costo unitario USD</th><th></th></tr></thead><tbody>{purchaseLines.map((line,i)=><tr key={`${line.productId}-${i}`} className="border-b"><td className="p-2">{line.description}</td><td className="p-2">{line.quantity}</td><td className="p-2">USD {line.unitCost}</td><td><button type="button" onClick={()=>setPurchaseLines(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table></div>}
      <label className="block text-sm">Notas<input value={purchaseNotes} onChange={e=>setPurchaseNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={createPurchase} disabled={busy || !purchaseLines.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Registrar compra y actualizar inventario</button></div>
      {purchaseDetail && <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Detalle de compra {String(purchaseDetail.document_number ?? purchaseDetail.documentNumber ?? '')}</h3><p className="text-sm text-slate-600">Estado: {String(purchaseDetail.status)} · Total: {String(purchaseDetail.total)} {String(purchaseDetail.currency)}</p></div><button onClick={()=>setPurchaseDetail(null)} className="text-sm underline">Cerrar detalle</button></div><div className="mt-3 space-y-1 text-sm">{(Array.isArray(purchaseDetail.lines)?purchaseDetail.lines as Row[]:[]).map(line=><p key={String(line.id)}>{String(line.description ?? line.product_id)} — pedido {String(line.quantity)} — recibido {String(line.received_quantity ?? 0)}</p>)}</div><div className="mt-4 flex flex-wrap items-end gap-3">{purchaseDetail.status === 'draft' && <button onClick={approveSelectedPurchase} disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Aprobar compra</button>}{['approved','partially_received'].includes(String(purchaseDetail.status)) && <><label className="text-sm">Recibir en depósito<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><button onClick={receiveSelectedPurchase} disabled={busy || !receiptWarehouse} className="rounded-lg bg-orange-600 px-4 py-2 text-white">Recibir cantidades pendientes y actualizar stock</button></>}</div></div>}
      <p className="text-xs text-slate-500">La compra se aprueba y recibe en el depósito seleccionado. El historial conserva el documento y su recepción.</p>
    </div>}
    {section === 'Cuentas' && <div className="mt-5 space-y-4"><section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-extrabold text-[#172b4d]">Clientes</h2><p className="mt-1 text-xs text-slate-500">Registra aquí los datos básicos de tus clientes.</p></div><button type="button" onClick={() => setCustomerFormOpen(v => !v)} className="rounded-xl bg-[#172b4d] px-4 py-2.5 text-sm font-bold text-white">{customerFormOpen ? "Cerrar" : "+ Crear cliente"}</button></div>{customerFormOpen && <form onSubmit={e => { e.preventDefault(); void createCustomer() }} className="mt-4 grid gap-3 sm:grid-cols-3"><label className="text-sm">Nombre del cliente *<input required value={newCustomerName} onChange={e=>setNewCustomerName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" placeholder="Nombre o empresa" /></label><label className="text-sm">Cédula / RIF (opcional)<input value={newCustomerId} onChange={e=>setNewCustomerId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><label className="text-sm">Teléfono (opcional)<input value={newCustomerPhone} onChange={e=>setNewCustomerPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><button disabled={busy} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white sm:col-span-3">{busy ? "Guardando…" : "Guardar cliente"}</button></form>}</section><nav className="flex gap-2 border-b border-slate-200 pb-2"><button type="button" onClick={()=>setAccountView('receivable')} className={accountView === 'receivable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por cobrar</button><button type="button" onClick={()=>setAccountView('payable')} className={accountView === 'payable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por pagar</button></nav>
      {accountView==='receivable' ? <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar abono de cliente</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedReceivable} onChange={e=>setSelectedReceivable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{reportReceivables.filter(x=>Number(x.balance??x.original_amount??0)>0).map(x=><option key={String(x.id)} value={String(x.id)}>{String(customerRows.find(c=>String(c.id)===String(x.customer_id))?.name??'Cliente')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe recibido<input value={customerPayAmount} onChange={e=>setCustomerPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método de pago<select value={customerPayMethod} onChange={e=>setCustomerPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={customerPayReference} onChange={e=>setCustomerPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerCustomerPayment} disabled={busy||!selectedReceivable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar abono</button></div></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar pago a proveedor</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedPayable} onChange={e=>setSelectedPayable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{payableRows.filter(x=>String(x.status)!=='paid').map(x=><option key={String(x.id)} value={String(x.id)}>{String(purchaseSuppliers.find(v=>String(v.id)===String(x.supplier_id))?.name??'Proveedor')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe pagado<input value={supplierPayAmount} onChange={e=>setSupplierPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método<select value={supplierPayMethod} onChange={e=>setSupplierPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{supplierPaymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={supplierPayReference} onChange={e=>setSupplierPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerSupplierPayment} disabled={busy||!selectedPayable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar pago</button></div></div>}</div>}
    {section === 'Historial' && <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2.5 font-bold text-white">Buscar</button><span className="text-xs text-slate-500">{historySales.length} ventas · {historyPurchases.length} compras</span></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Ventas</h2><p className="text-xs text-slate-500">Registro de operaciones confirmadas</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">N.º</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historySales.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.sale_number??'—')}</td><td className="p-3">{String(x.sale_date??x.created_at??'—')}</td><td className="p-3">USD {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historySales.length&&<p className="p-6 text-center text-sm text-slate-500">Sin ventas en este período</p>}</section>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Compras</h2><p className="text-xs text-slate-500">Entradas y recepciones de mercancía</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Documento</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historyPurchases.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.document_number??'—')}</td><td className="p-3">{String(x.document_date??x.created_at??'—')}</td><td className="p-3">{String(x.currency??'USD')} {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historyPurchases.length&&<p className="p-6 text-center text-sm text-slate-500">Sin compras en este período</p>}</section>
      </div>
    </div>}
    {section === 'Resumen del negocio' && <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 p-4"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Actualizar resumen</button><button type="button" onClick={()=>void downloadFullExcel()} disabled={exporting} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white disabled:opacity-50">{exporting?'Preparando Excel…':'Descargar informe completo Excel'}</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:'Ventas confirmadas',usd:sumCurrency(reportSales,'total','USD'),ves:sumCurrency(reportSales,'total','VES')},{label:'Compras registradas',usd:sumCurrency(reportPurchases,'total','USD'),ves:sumCurrency(reportPurchases,'total','VES')},{label:'Por cobrar',usd:sumCurrency(reportReceivables,'balance','USD'),ves:sumCurrency(reportReceivables,'balance','VES')},{label:'Por pagar',usd:sumCurrency(reportPayables,'balance','USD'),ves:sumCurrency(reportPayables,'balance','VES')}].map(x=><div key={x.label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">{x.label}</p><p className="mt-2 text-lg font-bold">USD {x.usd.toFixed(2)}</p><p className="mt-1 text-sm text-slate-500">VES {x.ves.toFixed(2)}</p></div>)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Productos más vendidos</h2><p className="mt-1 text-xs text-slate-500">Unidades confirmadas en el período.</p>{topSellingProducts.length ? <div className="mt-3 space-y-3">{topSellingProducts.map((p,i)=><div key={p.name} className="flex justify-between border-b border-slate-100 pb-2 text-sm"><span>{i+1}. {p.name}</span><strong>{p.quantity.toLocaleString('es-VE')} uds.</strong></div>)}</div> : <p className="mt-3 text-sm text-slate-500">Sin ventas confirmadas en este período.</p>}</div><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Balance comercial</h2><p className="mt-1 text-xs text-slate-500">Ventas menos compras; no es utilidad neta ni incluye gastos operativos.</p><div className="mt-4 space-y-3"><div className="flex justify-between text-sm"><span>USD</span><strong>{(sumCurrency(reportSales,'total','USD')-sumCurrency(reportPurchases,'total','USD')).toFixed(2)}</strong></div><div className="flex justify-between text-sm"><span>VES</span><strong>{(sumCurrency(reportSales,'total','VES')-sumCurrency(reportPurchases,'total','VES')).toFixed(2)}</strong></div><p className="border-t border-slate-100 pt-3 text-xs text-slate-500">Eventos pendientes de caja: {reportCashPending}</p></div></div></div>
    </div>}    {message && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
    {!(section === 'Inventario' && ['movements', 'categories', 'minimum', 'products', 'alerts'].includes(inventoryView)) && section !== 'Ventas' && section !== 'Historial' && <div className="mt-5 overflow-x-auto">{busy ? <p className="p-8 text-center text-sm text-slate-500">Consultando…</p> : visibleRows.length === 0 ? <div className="p-10 text-center"><p className="font-semibold">{section === 'Inventario' ? 'Aún no hay productos registrados' : 'No hay registros para mostrar'}</p><p className="mt-1 text-sm text-slate-500">{section === 'Inventario' ? 'Agrega tu primer producto para comenzar.' : 'Puede que aún no existan datos o que tu usuario no tenga acceso.'}</p></div> : <>{section === 'Inventario' && <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:hidden">{visibleRows.map((r,i)=><article key={String(r.id ?? i)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-base font-extrabold text-[#172b4d]">{String(r.name ?? 'Producto')}</h3><p className="mt-1 text-xs text-slate-500">{String(categories.find(cat => String(cat.id) === String(r.category_id))?.name ?? r.presentation ?? 'Sin categoría')}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">{Number(r.quantity ?? 0).toLocaleString('es-VE')} uds.</span></div><div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-[11px] text-slate-500">Presentación</p><p className="mt-1 text-sm font-semibold">{pretty(r.presentation)}</p></div><div><p className="text-[11px] text-slate-500">Color</p><p className="mt-1 text-sm font-semibold">{pretty(r.color)}</p></div><div><p className="text-[11px] text-slate-500">Precio BCV</p><p className="mt-1 text-sm font-bold text-[#172b4d]">${pretty(r.bcv_price ?? r.sale_price)} BCV</p><p className="mt-1 text-xs text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div><div><p className="text-[11px] text-slate-500">Estado</p><p className="mt-1 text-xs font-bold">{Number(r.quantity ?? 0) <= 0 ? 'Agotado' : Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0) ? 'Stock bajo' : 'Disponible'}</p></div></div><div className="mt-4 flex gap-5 border-t border-slate-100 pt-3"><button type="button" onClick={() => beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={() => void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></article>)}</div>}<div className={section === 'Inventario' ? 'hidden xl:block' : ''}><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr>{columns.map((c) => <th key={c} className="border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">{({name:'Producto',category_id:'Categoría',presentation:'Presentación',color:'Color',bcv_price:'Precio BCV ($)',sale_price:'Precio USD',quantity:'Existencia',sale_number:'Número',sale_date:'Fecha',minimum_stock:'Stock mínimo',stock_status:'Estado',inventory_value:'Valor USD',customer_id:'Cliente',supplier_id:'Proveedor',original_amount:'Monto original',paidAmount:'Abonado',balance:'Saldo',due_date:'Vencimiento',actions:'Acciones'} as Record<string,string>)[c] ?? c.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{visibleRows.map((r,i) => <tr key={String(r.id ?? i)} onClick={section === 'Compras' ? () => void openPurchase(String(r.id)) : undefined} className={`odd:bg-slate-50 ${section === 'Compras' ? 'cursor-pointer hover:bg-orange-50' : ''}`}>{columns.map((c) => <td key={c} className="max-w-xs border-b border-slate-100 px-3 py-3 text-slate-700">{c === 'actions' && section === 'Inventario' ? <div className="flex min-w-36 flex-wrap gap-2"><button type="button" onClick={(e) => { e.stopPropagation(); beginEditProduct(r) }} className="font-semibold text-blue-700 underline">Editar</button><button type="button" onClick={(e) => { e.stopPropagation(); void deleteProduct(r) }} disabled={busy} className="font-semibold text-red-700 underline">Eliminar</button></div> : c === 'actions' && section === 'Cotizaciones' ? <button type="button" disabled={busy || !['pending','draft'].includes(String(r.status))} onClick={(e) => { e.stopPropagation(); void confirmQuote(r) }} className="rounded-lg bg-[#172b4d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Confirmar operación</button> : c === 'customer_id' ? String(customerRows.find(cu => String(cu.id) === String(r[c]))?.name ?? r[c]) : c === 'supplier_id' ? String(purchaseSuppliers.find(su => String(su.id) === String(r[c]))?.name ?? r[c]) : c === 'category_id' ? String(categories.find(cat => String(cat.id) === String(r[c]))?.name ?? 'Sin categoría') : c === 'bcv_price' || c === 'sale_price' ? (r[c] == null ? '—' : '$ ' + Number(r[c]).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2})) : pretty(r[c])}</td>)}</tr>)}</tbody></table></div></>}</div>}
    </section>}{section !== 'Inicio' && section !== 'Inventario' && <><p className="mt-4 text-xs text-slate-500">El resumen muestra ventas, compras, saldos y productos más vendidos con datos reales. Las cotizaciones sólo mueven inventario y crean cuentas cuando se confirman. Caja y cierres cuentan con su módulo transaccional; la factura fiscal requiere emisor autorizado y validación legal.</p></>}</div></div></div></main>
}+Number(r.bcv_price ?? r.sale_price).toLocaleString('es-VE',{minimumFractionDigits:0,maximumFractionDigits:2})}</p><p className="mt-1 text-sm text-slate-500">Precio BCV</p><p className="mt-1 text-xs font-semibold text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa pendiente'}</p></div></div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3"><p className="text-xs text-slate-500">{String(r.presentation??'')}{r.color? ' · '+String(r.color):''}</p><div className="flex gap-4"><button type="button" onClick={()=>beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={()=>void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></div>
          </article>})}
        </div>}
      </div>}

    </>}
    {section === 'Inventario' && inventoryView === 'movements' && <div className="mt-4 space-y-4">
       <form onSubmit={saveInventoryMovement} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-5">
         <div className="md:col-span-5"><h3 className="font-semibold">Registrar movimiento</h3><p className="text-xs text-slate-500">Cada entrada, salida o ajuste queda guardado en el historial.</p></div>
         <label className="text-sm">Tipo<select value={movementType} onChange={(e) => setMovementType(e.target.value as 'entry' | 'exit' | 'adjustment')} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="entry">Entrada</option><option value="exit">Salida</option><option value="adjustment">Ajuste</option></select></label>
         <label className="text-sm md:col-span-2">Producto<select required value={movementProduct} onChange={(e) => setMovementProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{rows.filter((r) => r.active !== false).map((r) => <option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}</select></label>
         <label className="text-sm md:col-span-2">Depósito<select required value={movementWarehouse} onChange={(e) => setMovementWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{inventoryWarehouses.map((w) => <option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
         <label className="text-sm">Cantidad<input required type="number" min="0.000001" step="0.000001" value={movementQuantity} onChange={(e) => setMovementQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         {movementType === 'adjustment' && <label className="text-sm">Diferencia (+/-)<input required type="number" step="0.000001" value={movementDelta} onChange={(e) => setMovementDelta(e.target.value)} placeholder="Ej. -2 o 5" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>}
         <label className="text-sm md:col-span-2">Motivo / referencia<input required={movementType === 'adjustment'} value={movementReason} onChange={(e) => setMovementReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         <button disabled={busy} className="self-end rounded-lg bg-[#172b4d] px-4 py-2 font-semibold text-white disabled:opacity-50">Guardar movimiento</button>
       </form>
       <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[760px] text-sm"><thead className="bg-slate-50"><tr>{['Fecha','Producto','Depósito','Tipo','Cantidad','Saldo','Motivo'].map((h) => <th key={h} className="p-3 text-left text-xs font-bold uppercase text-slate-500">{h}</th>)}</tr></thead><tbody>{movementRows.map((m) => <tr key={String(m.id)} className="border-t border-slate-100"><td className="p-3">{m.created_at ? new Date(String(m.created_at)).toLocaleString('es-VE') : '—'}</td><td className="p-3">{String(rows.find((r) => String(r.id) === String(m.product_id))?.name ?? m.product_id)}</td><td className="p-3">{String(inventoryWarehouses.find((w) => String(w.id) === String(m.warehouse_id))?.name ?? m.warehouse_id)}</td><td className="p-3">{m.movement_type === 'entry' ? 'Entrada' : m.movement_type === 'exit' ? 'Salida' : m.movement_type === 'adjustment' ? 'Ajuste' : String(m.movement_type)}</td><td className="p-3">{String(m.quantity_delta)}</td><td className="p-3">{String(m.balance_after)}</td><td className="p-3">{String(m.reason ?? '—')}</td></tr>)}</tbody></table>{movementRows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Todavía no hay movimientos registrados.</p>}</div>
     </div>}
    {section === 'Ventas' && <div className="mt-5 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-extrabold text-[#172b4d]">Registrar venta</h2>
        <form onSubmit={addCartLine} className="mt-3 grid gap-3 md:grid-cols-4">
          <label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label>
          <label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <label className="text-sm">Precio USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button>
        </form>
        {cart.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Total</th><th /></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId+'-'+i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <label className="text-sm md:col-span-2">Cliente (opcional)<select value={saleCustomerId} onChange={e=>setSaleCustomerId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Cliente ocasional</option>{customerRows.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label>
          
          <label className="text-sm">Método de pago<select required value={salePaymentMethod} onChange={e=>setSalePaymentMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar método…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label>
          
          <label className="text-sm">Depósito<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
          <label className="text-sm md:col-span-2">Referencia del pago (opcional)<input value={salePaymentReference} onChange={e=>setSalePaymentReference(e.target.value)} placeholder="N.º de transferencia / referencia" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
        </div>
        <label className="mt-3 block text-sm">Nota (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100" /></label>
        <button onClick={()=>void saveSale()} disabled={busy || !cart.length || !salePaymentMethod || !saleWarehouse} className="mt-4 rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Registrar venta'}</button>
      </div>
      <button type="button" onClick={()=>{setSection('Historial');setSearch('')}} className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left"><span><strong className="block text-[#172b4d]">Historial de ventas y compras</strong><span className="text-xs text-slate-500">Consulta ambos movimientos en un solo lugar</span></span><span className="text-2xl text-orange-600">›</span></button>
    </div>}
    {section === 'Cotizaciones' && <div className="mt-5 space-y-5">
      <form onSubmit={addCartLine} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-4"><label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label><label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Precio unitario USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button></form>
      {cart.length>0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio USD</th><th className="p-3 text-right">Importe USD</th><th></th></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId + '-' + i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(c=>c.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-3"><label className="text-sm md:col-span-2">Cliente *<select required value={saleCustomerId} onChange={e=>setSaleCustomerId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Cliente ocasional</option>{customerRows.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label><label className="text-sm">Válida hasta<input type="date" min={localDate()} value={quoteValidUntil} onChange={e=>setQuoteValidUntil(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><div className="self-center rounded-xl bg-[#eaf0ff] px-3 py-3 text-sm text-[#203b68]">Cotización en <strong>USD</strong> · BCV: <strong>{bcvRate ? bcvRate.toFixed(2)+' Bs/USD' : 'pendiente'}</strong> · Equivale: <strong>Bs. {(Number(documentTotal())*(bcvRate||0)).toFixed(2)}</strong></div><div className="self-end rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Moneda: <strong>USD</strong></div><label className="text-sm">Depósito de salida<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Notas (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label></div>
      <div className="flex flex-wrap gap-2"><button onClick={saveQuote} disabled={busy||!cart.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Guardar cotización</button><button type="button" onClick={()=>setCart([])} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold">Vaciar cotización</button></div>
      <p className="text-xs text-slate-500">La cotización no descuenta inventario ni registra cobros. Al confirmarla se descuenta mercancía y se crea la cuenta por cobrar; el cliente debe tener crédito autorizado.</p>
    </div>}
    {section === 'Compras' && <div className="mt-5 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar compra</h2><button type="button" onClick={()=>setSupplierFormOpen(v=>!v)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">{supplierFormOpen?'Cerrar':'＋ Nuevo proveedor'}</button></div>{supplierFormOpen && <form onSubmit={e=>{e.preventDefault();void createSupplier()}} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3"><label className="text-sm">Nombre del proveedor *<input required value={newSupplierName} onChange={e=>setNewSupplierName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">RIF (opcional)<input value={newSupplierTaxId} onChange={e=>setNewSupplierTaxId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Teléfono (opcional)<input value={newSupplierPhone} onChange={e=>setNewSupplierPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white sm:col-span-3">Guardar proveedor</button></form>}<div className="mt-3 grid gap-3 md:grid-cols-3"><label className="text-sm">Proveedor<select required value={purchaseSupplier} onChange={e=>setPurchaseSupplier(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar proveedor…</option>{purchaseSuppliers.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select></label><label className="text-sm">N.º de documento<input value={purchaseDocument} onChange={e=>setPurchaseDocument(e.target.value)} placeholder="Automático si se deja vacío" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Fecha de compra<input type="date" value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Recibir en<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label></div>
      <form onSubmit={addPurchaseLine} className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 md:grid-cols-6"><label className="text-sm md:col-span-2">Producto<select required value={purchaseProduct} onChange={e=>setPurchaseProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseProducts.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)} · {String(x.sku ?? 'Sin código')}</option>)}</select></label><label className="text-sm">Cantidad<input required value={purchaseQuantity} onChange={e=>setPurchaseQuantity(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Costo unitario USD<input required value={purchaseUnitCost} onChange={e=>setPurchaseUnitCost(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold md:col-span-6">Agregar producto</button></form>
      {purchaseLines.length>0 && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Producto</th><th className="p-2">Cantidad</th><th className="p-2">Costo unitario USD</th><th></th></tr></thead><tbody>{purchaseLines.map((line,i)=><tr key={`${line.productId}-${i}`} className="border-b"><td className="p-2">{line.description}</td><td className="p-2">{line.quantity}</td><td className="p-2">USD {line.unitCost}</td><td><button type="button" onClick={()=>setPurchaseLines(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table></div>}
      <label className="block text-sm">Notas<input value={purchaseNotes} onChange={e=>setPurchaseNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={createPurchase} disabled={busy || !purchaseLines.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Registrar compra y actualizar inventario</button></div>
      {purchaseDetail && <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Detalle de compra {String(purchaseDetail.document_number ?? purchaseDetail.documentNumber ?? '')}</h3><p className="text-sm text-slate-600">Estado: {String(purchaseDetail.status)} · Total: {String(purchaseDetail.total)} {String(purchaseDetail.currency)}</p></div><button onClick={()=>setPurchaseDetail(null)} className="text-sm underline">Cerrar detalle</button></div><div className="mt-3 space-y-1 text-sm">{(Array.isArray(purchaseDetail.lines)?purchaseDetail.lines as Row[]:[]).map(line=><p key={String(line.id)}>{String(line.description ?? line.product_id)} — pedido {String(line.quantity)} — recibido {String(line.received_quantity ?? 0)}</p>)}</div><div className="mt-4 flex flex-wrap items-end gap-3">{purchaseDetail.status === 'draft' && <button onClick={approveSelectedPurchase} disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Aprobar compra</button>}{['approved','partially_received'].includes(String(purchaseDetail.status)) && <><label className="text-sm">Recibir en depósito<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><button onClick={receiveSelectedPurchase} disabled={busy || !receiptWarehouse} className="rounded-lg bg-orange-600 px-4 py-2 text-white">Recibir cantidades pendientes y actualizar stock</button></>}</div></div>}
      <p className="text-xs text-slate-500">La compra se aprueba y recibe en el depósito seleccionado. El historial conserva el documento y su recepción.</p>
    </div>}
    {section === 'Cuentas' && <div className="mt-5 space-y-4"><section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-extrabold text-[#172b4d]">Clientes</h2><p className="mt-1 text-xs text-slate-500">Registra aquí los datos básicos de tus clientes.</p></div><button type="button" onClick={() => setCustomerFormOpen(v => !v)} className="rounded-xl bg-[#172b4d] px-4 py-2.5 text-sm font-bold text-white">{customerFormOpen ? "Cerrar" : "+ Crear cliente"}</button></div>{customerFormOpen && <form onSubmit={e => { e.preventDefault(); void createCustomer() }} className="mt-4 grid gap-3 sm:grid-cols-3"><label className="text-sm">Nombre del cliente *<input required value={newCustomerName} onChange={e=>setNewCustomerName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" placeholder="Nombre o empresa" /></label><label className="text-sm">Cédula / RIF (opcional)<input value={newCustomerId} onChange={e=>setNewCustomerId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><label className="text-sm">Teléfono (opcional)<input value={newCustomerPhone} onChange={e=>setNewCustomerPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><button disabled={busy} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white sm:col-span-3">{busy ? "Guardando…" : "Guardar cliente"}</button></form>}</section><nav className="flex gap-2 border-b border-slate-200 pb-2"><button type="button" onClick={()=>setAccountView('receivable')} className={accountView === 'receivable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por cobrar</button><button type="button" onClick={()=>setAccountView('payable')} className={accountView === 'payable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por pagar</button></nav>
      {accountView==='receivable' ? <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar abono de cliente</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedReceivable} onChange={e=>setSelectedReceivable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{reportReceivables.filter(x=>Number(x.balance??x.original_amount??0)>0).map(x=><option key={String(x.id)} value={String(x.id)}>{String(customerRows.find(c=>String(c.id)===String(x.customer_id))?.name??'Cliente')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe recibido<input value={customerPayAmount} onChange={e=>setCustomerPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método de pago<select value={customerPayMethod} onChange={e=>setCustomerPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={customerPayReference} onChange={e=>setCustomerPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerCustomerPayment} disabled={busy||!selectedReceivable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar abono</button></div></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar pago a proveedor</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedPayable} onChange={e=>setSelectedPayable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{payableRows.filter(x=>String(x.status)!=='paid').map(x=><option key={String(x.id)} value={String(x.id)}>{String(purchaseSuppliers.find(v=>String(v.id)===String(x.supplier_id))?.name??'Proveedor')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe pagado<input value={supplierPayAmount} onChange={e=>setSupplierPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método<select value={supplierPayMethod} onChange={e=>setSupplierPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{supplierPaymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={supplierPayReference} onChange={e=>setSupplierPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerSupplierPayment} disabled={busy||!selectedPayable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar pago</button></div></div>}</div>}
    {section === 'Historial' && <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2.5 font-bold text-white">Buscar</button><span className="text-xs text-slate-500">{historySales.length} ventas · {historyPurchases.length} compras</span></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Ventas</h2><p className="text-xs text-slate-500">Registro de operaciones confirmadas</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">N.º</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historySales.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.sale_number??'—')}</td><td className="p-3">{String(x.sale_date??x.created_at??'—')}</td><td className="p-3">USD {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historySales.length&&<p className="p-6 text-center text-sm text-slate-500">Sin ventas en este período</p>}</section>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Compras</h2><p className="text-xs text-slate-500">Entradas y recepciones de mercancía</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Documento</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historyPurchases.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.document_number??'—')}</td><td className="p-3">{String(x.document_date??x.created_at??'—')}</td><td className="p-3">{String(x.currency??'USD')} {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historyPurchases.length&&<p className="p-6 text-center text-sm text-slate-500">Sin compras en este período</p>}</section>
      </div>
    </div>}
    {section === 'Resumen del negocio' && <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 p-4"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Actualizar resumen</button><button type="button" onClick={()=>void downloadFullExcel()} disabled={exporting} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white disabled:opacity-50">{exporting?'Preparando Excel…':'Descargar informe completo Excel'}</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:'Ventas confirmadas',usd:sumCurrency(reportSales,'total','USD'),ves:sumCurrency(reportSales,'total','VES')},{label:'Compras registradas',usd:sumCurrency(reportPurchases,'total','USD'),ves:sumCurrency(reportPurchases,'total','VES')},{label:'Por cobrar',usd:sumCurrency(reportReceivables,'balance','USD'),ves:sumCurrency(reportReceivables,'balance','VES')},{label:'Por pagar',usd:sumCurrency(reportPayables,'balance','USD'),ves:sumCurrency(reportPayables,'balance','VES')}].map(x=><div key={x.label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">{x.label}</p><p className="mt-2 text-lg font-bold">USD {x.usd.toFixed(2)}</p><p className="mt-1 text-sm text-slate-500">VES {x.ves.toFixed(2)}</p></div>)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Productos más vendidos</h2><p className="mt-1 text-xs text-slate-500">Unidades confirmadas en el período.</p>{topSellingProducts.length ? <div className="mt-3 space-y-3">{topSellingProducts.map((p,i)=><div key={p.name} className="flex justify-between border-b border-slate-100 pb-2 text-sm"><span>{i+1}. {p.name}</span><strong>{p.quantity.toLocaleString('es-VE')} uds.</strong></div>)}</div> : <p className="mt-3 text-sm text-slate-500">Sin ventas confirmadas en este período.</p>}</div><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Balance comercial</h2><p className="mt-1 text-xs text-slate-500">Ventas menos compras; no es utilidad neta ni incluye gastos operativos.</p><div className="mt-4 space-y-3"><div className="flex justify-between text-sm"><span>USD</span><strong>{(sumCurrency(reportSales,'total','USD')-sumCurrency(reportPurchases,'total','USD')).toFixed(2)}</strong></div><div className="flex justify-between text-sm"><span>VES</span><strong>{(sumCurrency(reportSales,'total','VES')-sumCurrency(reportPurchases,'total','VES')).toFixed(2)}</strong></div><p className="border-t border-slate-100 pt-3 text-xs text-slate-500">Eventos pendientes de caja: {reportCashPending}</p></div></div></div>
    </div>}    {message && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
    {!(section === 'Inventario' && ['movements', 'categories', 'minimum', 'products', 'alerts'].includes(inventoryView)) && section !== 'Ventas' && section !== 'Historial' && <div className="mt-5 overflow-x-auto">{busy ? <p className="p-8 text-center text-sm text-slate-500">Consultando…</p> : visibleRows.length === 0 ? <div className="p-10 text-center"><p className="font-semibold">{section === 'Inventario' ? 'Aún no hay productos registrados' : 'No hay registros para mostrar'}</p><p className="mt-1 text-sm text-slate-500">{section === 'Inventario' ? 'Agrega tu primer producto para comenzar.' : 'Puede que aún no existan datos o que tu usuario no tenga acceso.'}</p></div> : <>{section === 'Inventario' && <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:hidden">{visibleRows.map((r,i)=><article key={String(r.id ?? i)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-base font-extrabold text-[#172b4d]">{String(r.name ?? 'Producto')}</h3><p className="mt-1 text-xs text-slate-500">{String(categories.find(cat => String(cat.id) === String(r.category_id))?.name ?? r.presentation ?? 'Sin categoría')}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">{Number(r.quantity ?? 0).toLocaleString('es-VE')} uds.</span></div><div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-[11px] text-slate-500">Presentación</p><p className="mt-1 text-sm font-semibold">{pretty(r.presentation)}</p></div><div><p className="text-[11px] text-slate-500">Color</p><p className="mt-1 text-sm font-semibold">{pretty(r.color)}</p></div><div><p className="text-[11px] text-slate-500">Precio BCV</p><p className="mt-1 text-sm font-bold text-[#172b4d]">${pretty(r.bcv_price ?? r.sale_price)} BCV</p><p className="mt-1 text-xs text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div><div><p className="text-[11px] text-slate-500">Estado</p><p className="mt-1 text-xs font-bold">{Number(r.quantity ?? 0) <= 0 ? 'Agotado' : Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0) ? 'Stock bajo' : 'Disponible'}</p></div></div><div className="mt-4 flex gap-5 border-t border-slate-100 pt-3"><button type="button" onClick={() => beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={() => void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></article>)}</div>}<div className={section === 'Inventario' ? 'hidden xl:block' : ''}><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr>{columns.map((c) => <th key={c} className="border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">{({name:'Producto',category_id:'Categoría',presentation:'Presentación',color:'Color',bcv_price:'Precio BCV ($)',sale_price:'Precio USD',quantity:'Existencia',sale_number:'Número',sale_date:'Fecha',minimum_stock:'Stock mínimo',stock_status:'Estado',inventory_value:'Valor USD',customer_id:'Cliente',supplier_id:'Proveedor',original_amount:'Monto original',paidAmount:'Abonado',balance:'Saldo',due_date:'Vencimiento',actions:'Acciones'} as Record<string,string>)[c] ?? c.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{visibleRows.map((r,i) => <tr key={String(r.id ?? i)} onClick={section === 'Compras' ? () => void openPurchase(String(r.id)) : undefined} className={`odd:bg-slate-50 ${section === 'Compras' ? 'cursor-pointer hover:bg-orange-50' : ''}`}>{columns.map((c) => <td key={c} className="max-w-xs border-b border-slate-100 px-3 py-3 text-slate-700">{c === 'actions' && section === 'Inventario' ? <div className="flex min-w-36 flex-wrap gap-2"><button type="button" onClick={(e) => { e.stopPropagation(); beginEditProduct(r) }} className="font-semibold text-blue-700 underline">Editar</button><button type="button" onClick={(e) => { e.stopPropagation(); void deleteProduct(r) }} disabled={busy} className="font-semibold text-red-700 underline">Eliminar</button></div> : c === 'actions' && section === 'Cotizaciones' ? <button type="button" disabled={busy || !['pending','draft'].includes(String(r.status))} onClick={(e) => { e.stopPropagation(); void confirmQuote(r) }} className="rounded-lg bg-[#172b4d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Confirmar operación</button> : c === 'customer_id' ? String(customerRows.find(cu => String(cu.id) === String(r[c]))?.name ?? r[c]) : c === 'supplier_id' ? String(purchaseSuppliers.find(su => String(su.id) === String(r[c]))?.name ?? r[c]) : c === 'category_id' ? String(categories.find(cat => String(cat.id) === String(r[c]))?.name ?? 'Sin categoría') : c === 'bcv_price' ? (r[c] == null ? '—' : '$ ' + Number(r[c]).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' BCV' + (bcvRate ? ' · Bs. '+(Number(r[c])*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : '')) : c === 'sale_price' ? '—' : pretty(r[c])}</td>)}</tr>)}</tbody></table></div></>}</div>}
    </section>}{section !== 'Inicio' && section !== 'Inventario' && <><p className="mt-4 text-xs text-slate-500">El resumen muestra ventas, compras, saldos y productos más vendidos con datos reales. Las cotizaciones sólo mueven inventario y crean cuentas cuando se confirman. Caja y cierres cuentan con su módulo transaccional; la factura fiscal requiere emisor autorizado y validación legal.</p></>}</div></div></div></main>
}+Number(r.bcv_price ?? r.sale_price).toLocaleString('es-VE',{minimumFractionDigits:0,maximumFractionDigits:2})}</p><p className="mt-1 text-sm text-slate-500">Precio BCV</p><p className="mt-1 text-xs font-semibold text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa pendiente'}</p></div></div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3"><p className="text-xs text-slate-500">{String(r.presentation??'')}{r.color? ' · '+String(r.color):''}</p><div className="flex gap-4"><button type="button" onClick={()=>beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={()=>void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></div>
          </article>})}
        </div>}
      </div>}

    </>}
    {section === 'Inventario' && inventoryView === 'movements' && <div className="mt-4 space-y-4">
       <form onSubmit={saveInventoryMovement} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-5">
         <div className="md:col-span-5"><h3 className="font-semibold">Registrar movimiento</h3><p className="text-xs text-slate-500">Cada entrada, salida o ajuste queda guardado en el historial.</p></div>
         <label className="text-sm">Tipo<select value={movementType} onChange={(e) => setMovementType(e.target.value as 'entry' | 'exit' | 'adjustment')} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="entry">Entrada</option><option value="exit">Salida</option><option value="adjustment">Ajuste</option></select></label>
         <label className="text-sm md:col-span-2">Producto<select required value={movementProduct} onChange={(e) => setMovementProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{rows.filter((r) => r.active !== false).map((r) => <option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}</select></label>
         <label className="text-sm md:col-span-2">Depósito<select required value={movementWarehouse} onChange={(e) => setMovementWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{inventoryWarehouses.map((w) => <option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
         <label className="text-sm">Cantidad<input required type="number" min="0.000001" step="0.000001" value={movementQuantity} onChange={(e) => setMovementQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         {movementType === 'adjustment' && <label className="text-sm">Diferencia (+/-)<input required type="number" step="0.000001" value={movementDelta} onChange={(e) => setMovementDelta(e.target.value)} placeholder="Ej. -2 o 5" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>}
         <label className="text-sm md:col-span-2">Motivo / referencia<input required={movementType === 'adjustment'} value={movementReason} onChange={(e) => setMovementReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
         <button disabled={busy} className="self-end rounded-lg bg-[#172b4d] px-4 py-2 font-semibold text-white disabled:opacity-50">Guardar movimiento</button>
       </form>
       <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[760px] text-sm"><thead className="bg-slate-50"><tr>{['Fecha','Producto','Depósito','Tipo','Cantidad','Saldo','Motivo'].map((h) => <th key={h} className="p-3 text-left text-xs font-bold uppercase text-slate-500">{h}</th>)}</tr></thead><tbody>{movementRows.map((m) => <tr key={String(m.id)} className="border-t border-slate-100"><td className="p-3">{m.created_at ? new Date(String(m.created_at)).toLocaleString('es-VE') : '—'}</td><td className="p-3">{String(rows.find((r) => String(r.id) === String(m.product_id))?.name ?? m.product_id)}</td><td className="p-3">{String(inventoryWarehouses.find((w) => String(w.id) === String(m.warehouse_id))?.name ?? m.warehouse_id)}</td><td className="p-3">{m.movement_type === 'entry' ? 'Entrada' : m.movement_type === 'exit' ? 'Salida' : m.movement_type === 'adjustment' ? 'Ajuste' : String(m.movement_type)}</td><td className="p-3">{String(m.quantity_delta)}</td><td className="p-3">{String(m.balance_after)}</td><td className="p-3">{String(m.reason ?? '—')}</td></tr>)}</tbody></table>{movementRows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Todavía no hay movimientos registrados.</p>}</div>
     </div>}
    {section === 'Ventas' && <div className="mt-5 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-extrabold text-[#172b4d]">Registrar venta</h2>
        <form onSubmit={addCartLine} className="mt-3 grid gap-3 md:grid-cols-4">
          <label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label>
          <label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <label className="text-sm">Precio USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
          <button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button>
        </form>
        {cart.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Total</th><th /></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId+'-'+i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          
          <label className="text-sm">Método de pago<select required value={salePaymentMethod} onChange={e=>setSalePaymentMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar método…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label>
          
          <label className="text-sm">Depósito<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label>
        </div>
        <label className="mt-3 block text-sm">Nota (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100" /></label>
        <button onClick={()=>void saveSale()} disabled={busy || !cart.length || !salePaymentMethod || !saleWarehouse} className="mt-4 rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Registrar venta'}</button>
      </div>
      <button type="button" onClick={()=>{setSection('Historial');setSearch('')}} className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left"><span><strong className="block text-[#172b4d]">Historial de ventas y compras</strong><span className="text-xs text-slate-500">Consulta ambos movimientos en un solo lugar</span></span><span className="text-2xl text-orange-600">›</span></button>
    </div>}
    {section === 'Cotizaciones' && <div className="mt-5 space-y-5">
      <form onSubmit={addCartLine} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-4"><label className="text-sm md:col-span-2">Producto<select required value={cartProduct} onChange={e=>{setCartProduct(e.target.value);const p=saleProducts.find(x=>String(x.id)===e.target.value);setCartPrice(p?String(p.bcv_price ?? p.sale_price ?? ''):'')}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar producto…</option>{saleProducts.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}</select></label><label className="text-sm">Cantidad<input required inputMode="decimal" value={cartQuantity} onChange={e=>setCartQuantity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Precio unitario USD<input required inputMode="decimal" value={cartPrice} onChange={e=>setCartPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold md:col-span-4">Agregar producto</button></form>
      {cart.length>0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">Producto</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio USD</th><th className="p-3 text-right">Importe USD</th><th></th></tr></thead><tbody>{cart.map((line,i)=><tr key={line.productId + '-' + i} className="border-t"><td className="p-3">{line.description}</td><td className="p-3 text-right">{line.quantity}</td><td className="p-3 text-right">{line.unitPrice}</td><td className="p-3 text-right">{calculateDocument([{quantity:line.quantity,unitPrice:line.unitPrice}]).total}</td><td><button type="button" onClick={()=>setCart(c=>c.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table><div className="border-t bg-slate-50 p-4 text-right"><p className="text-xl font-extrabold text-[#172b4d]">Total USD {documentTotal()}</p><p className="mt-1 text-sm text-slate-500">{bcvRate ? 'Equivalente BCV: Bs. '+(Number(documentTotal())*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div></div>}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-3"><div className="self-center rounded-xl bg-[#eaf0ff] px-3 py-3 text-sm text-[#203b68]">Cotización en <strong>USD</strong> · BCV: <strong>{bcvRate ? bcvRate.toFixed(2)+' Bs/USD' : 'pendiente'}</strong> · Equivale: <strong>Bs. {(Number(documentTotal())*(bcvRate||0)).toFixed(2)}</strong></div><div className="self-end rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Moneda: <strong>USD</strong></div><label className="text-sm">Depósito de salida<select required value={saleWarehouse} onChange={e=>setSaleWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{warehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Notas (opcional)<input value={saleNotes} onChange={e=>setSaleNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label></div>
      <div className="flex flex-wrap gap-2"><button onClick={saveQuote} disabled={busy||!cart.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Guardar cotización</button><button type="button" onClick={()=>setCart([])} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold">Vaciar cotización</button></div>
      <p className="text-xs text-slate-500">La cotización no descuenta inventario ni registra cobros. Al confirmarla se descuenta mercancía y se crea la cuenta por cobrar; el cliente debe tener crédito autorizado.</p>
    </div>}
    {section === 'Compras' && <div className="mt-5 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar compra</h2><button type="button" onClick={()=>setSupplierFormOpen(v=>!v)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">{supplierFormOpen?'Cerrar':'＋ Nuevo proveedor'}</button></div>{supplierFormOpen && <form onSubmit={e=>{e.preventDefault();void createSupplier()}} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3"><label className="text-sm">Nombre del proveedor *<input required value={newSupplierName} onChange={e=>setNewSupplierName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">RIF (opcional)<input value={newSupplierTaxId} onChange={e=>setNewSupplierTaxId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Teléfono (opcional)<input value={newSupplierPhone} onChange={e=>setNewSupplierPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button disabled={busy} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white sm:col-span-3">Guardar proveedor</button></form>}<div className="mt-3 grid gap-3 md:grid-cols-3"><label className="text-sm">Proveedor<select required value={purchaseSupplier} onChange={e=>setPurchaseSupplier(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar proveedor…</option>{purchaseSuppliers.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select></label><label className="text-sm">N.º de documento<input value={purchaseDocument} onChange={e=>setPurchaseDocument(e.target.value)} placeholder="Automático si se deja vacío" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Fecha de compra<input type="date" value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Recibir en<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar depósito…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label></div>
      <form onSubmit={addPurchaseLine} className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 md:grid-cols-6"><label className="text-sm md:col-span-2">Producto<select required value={purchaseProduct} onChange={e=>setPurchaseProduct(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseProducts.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)} · {String(x.sku ?? 'Sin código')}</option>)}</select></label><label className="text-sm">Cantidad<input required value={purchaseQuantity} onChange={e=>setPurchaseQuantity(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><label className="text-sm">Costo unitario USD<input required value={purchaseUnitCost} onChange={e=>setPurchaseUnitCost(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label><button className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold md:col-span-6">Agregar producto</button></form>
      {purchaseLines.length>0 && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Producto</th><th className="p-2">Cantidad</th><th className="p-2">Costo unitario USD</th><th></th></tr></thead><tbody>{purchaseLines.map((line,i)=><tr key={`${line.productId}-${i}`} className="border-b"><td className="p-2">{line.description}</td><td className="p-2">{line.quantity}</td><td className="p-2">USD {line.unitCost}</td><td><button type="button" onClick={()=>setPurchaseLines(current=>current.filter((_,j)=>j!==i))} className="text-red-700 underline">Quitar</button></td></tr>)}</tbody></table></div>}
      <label className="block text-sm">Notas<input value={purchaseNotes} onChange={e=>setPurchaseNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={createPurchase} disabled={busy || !purchaseLines.length} className="rounded-lg bg-orange-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Registrar compra y actualizar inventario</button></div>
      {purchaseDetail && <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Detalle de compra {String(purchaseDetail.document_number ?? purchaseDetail.documentNumber ?? '')}</h3><p className="text-sm text-slate-600">Estado: {String(purchaseDetail.status)} · Total: {String(purchaseDetail.total)} {String(purchaseDetail.currency)}</p></div><button onClick={()=>setPurchaseDetail(null)} className="text-sm underline">Cerrar detalle</button></div><div className="mt-3 space-y-1 text-sm">{(Array.isArray(purchaseDetail.lines)?purchaseDetail.lines as Row[]:[]).map(line=><p key={String(line.id)}>{String(line.description ?? line.product_id)} — pedido {String(line.quantity)} — recibido {String(line.received_quantity ?? 0)}</p>)}</div><div className="mt-4 flex flex-wrap items-end gap-3">{purchaseDetail.status === 'draft' && <button onClick={approveSelectedPurchase} disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Aprobar compra</button>}{['approved','partially_received'].includes(String(purchaseDetail.status)) && <><label className="text-sm">Recibir en depósito<select value={receiptWarehouse} onChange={e=>setReceiptWarehouse(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{purchaseWarehouses.map(w=><option key={String(w.id)} value={String(w.id)}>{String(w.name)}</option>)}</select></label><button onClick={receiveSelectedPurchase} disabled={busy || !receiptWarehouse} className="rounded-lg bg-orange-600 px-4 py-2 text-white">Recibir cantidades pendientes y actualizar stock</button></>}</div></div>}
      <p className="text-xs text-slate-500">La compra se aprueba y recibe en el depósito seleccionado. El historial conserva el documento y su recepción.</p>
    </div>}
    {section === 'Cuentas' && <div className="mt-5 space-y-4"><section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-extrabold text-[#172b4d]">Clientes</h2><p className="mt-1 text-xs text-slate-500">Registra aquí los datos básicos de tus clientes.</p></div><button type="button" onClick={() => setCustomerFormOpen(v => !v)} className="rounded-xl bg-[#172b4d] px-4 py-2.5 text-sm font-bold text-white">{customerFormOpen ? "Cerrar" : "+ Crear cliente"}</button></div>{customerFormOpen && <form onSubmit={e => { e.preventDefault(); void createCustomer() }} className="mt-4 grid gap-3 sm:grid-cols-3"><label className="text-sm">Nombre del cliente *<input required value={newCustomerName} onChange={e=>setNewCustomerName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" placeholder="Nombre o empresa" /></label><label className="text-sm">Cédula / RIF (opcional)<input value={newCustomerId} onChange={e=>setNewCustomerId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><label className="text-sm">Teléfono (opcional)<input value={newCustomerPhone} onChange={e=>setNewCustomerPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3" /></label><button disabled={busy} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white sm:col-span-3">{busy ? "Guardando…" : "Guardar cliente"}</button></form>}</section><nav className="flex gap-2 border-b border-slate-200 pb-2"><button type="button" onClick={()=>setAccountView('receivable')} className={accountView === 'receivable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por cobrar</button><button type="button" onClick={()=>setAccountView('payable')} className={accountView === 'payable' ? "rounded-lg bg-[#172b4d] px-4 py-2 text-sm font-semibold text-white" : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"}>Por pagar</button></nav>
      {accountView==='receivable' ? <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar abono de cliente</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedReceivable} onChange={e=>setSelectedReceivable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{reportReceivables.filter(x=>Number(x.balance??x.original_amount??0)>0).map(x=><option key={String(x.id)} value={String(x.id)}>{String(customerRows.find(c=>String(c.id)===String(x.customer_id))?.name??'Cliente')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe recibido<input value={customerPayAmount} onChange={e=>setCustomerPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método de pago<select value={customerPayMethod} onChange={e=>setCustomerPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{paymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={customerPayReference} onChange={e=>setCustomerPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerCustomerPayment} disabled={busy||!selectedReceivable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar abono</button></div></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-lg font-extrabold text-[#172b4d]">Registrar pago a proveedor</h2><div className="mt-3 grid gap-3 md:grid-cols-4"><label className="text-sm md:col-span-2">Cuenta pendiente<select value={selectedPayable} onChange={e=>setSelectedPayable(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar cuenta…</option>{payableRows.filter(x=>String(x.status)!=='paid').map(x=><option key={String(x.id)} value={String(x.id)}>{String(purchaseSuppliers.find(v=>String(v.id)===String(x.supplier_id))?.name??'Proveedor')} · {String(x.balance??x.original_amount)} {String(x.currency)}</option>)}</select></label><label className="text-sm">Importe pagado<input value={supplierPayAmount} onChange={e=>setSupplierPayAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Método<select value={supplierPayMethod} onChange={e=>setSupplierPayMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Seleccionar…</option>{supplierPaymentMethods.map(m=><option key={String(m.id)} value={String(m.name)}>{String(m.name)}</option>)}</select></label><label className="text-sm md:col-span-3">Referencia (opcional)<input value={supplierPayReference} onChange={e=>setSupplierPayReference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={registerSupplierPayment} disabled={busy||!selectedPayable} className="self-end rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Registrar pago</button></div></div>}</div>}
    {section === 'Historial' && <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2.5 font-bold text-white">Buscar</button><span className="text-xs text-slate-500">{historySales.length} ventas · {historyPurchases.length} compras</span></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Ventas</h2><p className="text-xs text-slate-500">Registro de operaciones confirmadas</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">N.º</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historySales.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.sale_number??'—')}</td><td className="p-3">{String(x.sale_date??x.created_at??'—')}</td><td className="p-3">USD {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historySales.length&&<p className="p-6 text-center text-sm text-slate-500">Sin ventas en este período</p>}</section>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="font-bold text-[#172b4d]">Compras</h2><p className="text-xs text-slate-500">Entradas y recepciones de mercancía</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Documento</th><th className="p-3">Fecha</th><th className="p-3">Total</th><th className="p-3">Estado</th></tr></thead><tbody>{historyPurchases.map((x,i)=><tr key={String(x.id??i)} className="border-t"><td className="p-3 font-semibold">{String(x.document_number??'—')}</td><td className="p-3">{String(x.document_date??x.created_at??'—')}</td><td className="p-3">{String(x.currency??'USD')} {String(x.total??'0')}</td><td className="p-3">{String(x.status??'—')}</td></tr>)}</tbody></table></div>{!historyPurchases.length&&<p className="p-6 text-center text-sm text-slate-500">Sin compras en este período</p>}</section>
      </div>
    </div>}
    {section === 'Resumen del negocio' && <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 p-4"><label className="text-sm">Desde<input type="date" value={reportFrom} onChange={e=>setReportFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><label className="text-sm">Hasta<input type="date" value={reportTo} onChange={e=>setReportTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label><button onClick={()=>void load()} disabled={busy||reportFrom>reportTo} className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Actualizar resumen</button><button type="button" onClick={()=>void downloadFullExcel()} disabled={exporting} className="rounded-lg bg-[#10264b] px-4 py-2 font-semibold text-white disabled:opacity-50">{exporting?'Preparando Excel…':'Descargar informe completo Excel'}</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:'Ventas confirmadas',usd:sumCurrency(reportSales,'total','USD'),ves:sumCurrency(reportSales,'total','VES')},{label:'Compras registradas',usd:sumCurrency(reportPurchases,'total','USD'),ves:sumCurrency(reportPurchases,'total','VES')},{label:'Por cobrar',usd:sumCurrency(reportReceivables,'balance','USD'),ves:sumCurrency(reportReceivables,'balance','VES')},{label:'Por pagar',usd:sumCurrency(reportPayables,'balance','USD'),ves:sumCurrency(reportPayables,'balance','VES')}].map(x=><div key={x.label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">{x.label}</p><p className="mt-2 text-lg font-bold">USD {x.usd.toFixed(2)}</p><p className="mt-1 text-sm text-slate-500">VES {x.ves.toFixed(2)}</p></div>)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Productos más vendidos</h2><p className="mt-1 text-xs text-slate-500">Unidades confirmadas en el período.</p>{topSellingProducts.length ? <div className="mt-3 space-y-3">{topSellingProducts.map((p,i)=><div key={p.name} className="flex justify-between border-b border-slate-100 pb-2 text-sm"><span>{i+1}. {p.name}</span><strong>{p.quantity.toLocaleString('es-VE')} uds.</strong></div>)}</div> : <p className="mt-3 text-sm text-slate-500">Sin ventas confirmadas en este período.</p>}</div><div className="rounded-xl border border-slate-200 p-4"><h2 className="font-semibold">Balance comercial</h2><p className="mt-1 text-xs text-slate-500">Ventas menos compras; no es utilidad neta ni incluye gastos operativos.</p><div className="mt-4 space-y-3"><div className="flex justify-between text-sm"><span>USD</span><strong>{(sumCurrency(reportSales,'total','USD')-sumCurrency(reportPurchases,'total','USD')).toFixed(2)}</strong></div><div className="flex justify-between text-sm"><span>VES</span><strong>{(sumCurrency(reportSales,'total','VES')-sumCurrency(reportPurchases,'total','VES')).toFixed(2)}</strong></div><p className="border-t border-slate-100 pt-3 text-xs text-slate-500">Eventos pendientes de caja: {reportCashPending}</p></div></div></div>
    </div>}    {message && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
    {!(section === 'Inventario' && ['movements', 'categories', 'minimum', 'products', 'alerts'].includes(inventoryView)) && section !== 'Ventas' && section !== 'Historial' && <div className="mt-5 overflow-x-auto">{busy ? <p className="p-8 text-center text-sm text-slate-500">Consultando…</p> : visibleRows.length === 0 ? <div className="p-10 text-center"><p className="font-semibold">{section === 'Inventario' ? 'Aún no hay productos registrados' : 'No hay registros para mostrar'}</p><p className="mt-1 text-sm text-slate-500">{section === 'Inventario' ? 'Agrega tu primer producto para comenzar.' : 'Puede que aún no existan datos o que tu usuario no tenga acceso.'}</p></div> : <>{section === 'Inventario' && <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:hidden">{visibleRows.map((r,i)=><article key={String(r.id ?? i)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-base font-extrabold text-[#172b4d]">{String(r.name ?? 'Producto')}</h3><p className="mt-1 text-xs text-slate-500">{String(categories.find(cat => String(cat.id) === String(r.category_id))?.name ?? r.presentation ?? 'Sin categoría')}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">{Number(r.quantity ?? 0).toLocaleString('es-VE')} uds.</span></div><div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-[11px] text-slate-500">Presentación</p><p className="mt-1 text-sm font-semibold">{pretty(r.presentation)}</p></div><div><p className="text-[11px] text-slate-500">Color</p><p className="mt-1 text-sm font-semibold">{pretty(r.color)}</p></div><div><p className="text-[11px] text-slate-500">Precio BCV</p><p className="mt-1 text-sm font-bold text-[#172b4d]">${pretty(r.bcv_price ?? r.sale_price)} BCV</p><p className="mt-1 text-xs text-slate-500">{bcvRate ? 'Bs. '+(Number(r.bcv_price ?? r.sale_price ?? 0)*bcvRate).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Tasa BCV pendiente'}</p></div><div><p className="text-[11px] text-slate-500">Estado</p><p className="mt-1 text-xs font-bold">{Number(r.quantity ?? 0) <= 0 ? 'Agotado' : Number(r.minimum_stock ?? 0) > 0 && Number(r.quantity ?? 0) <= Number(r.minimum_stock ?? 0) ? 'Stock bajo' : 'Disponible'}</p></div></div><div className="mt-4 flex gap-5 border-t border-slate-100 pt-3"><button type="button" onClick={() => beginEditProduct(r)} className="text-sm font-bold text-blue-700 underline">Editar</button><button type="button" onClick={() => void deleteProduct(r)} disabled={busy} className="text-sm font-bold text-red-700 underline">Eliminar</button></div></article>)}</div>}<div className={section === 'Inventario' ? 'hidden xl:block' : ''}><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr>{columns.map((c) => <th key={c} className="border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">{({name:'Producto',category_id:'Categoría',presentation:'Presentación',color:'Color',bcv_price:'Precio BCV ($)',sale_price:'Precio USD',quantity:'Existencia',sale_number:'Número',sale_date:'Fecha',minimum_stock:'Stock mínimo',stock_status:'Estado',inventory_value:'Valor USD',customer_id:'Cliente',supplier_id:'Proveedor',original_amount:'Monto original',paidAmount:'Abonado',balance:'Saldo',due_date:'Vencimiento',actions:'Acciones'} as Record<string,string>)[c] ?? c.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{visibleRows.map((r,i) => <tr key={String(r.id ?? i)} onClick={section === 'Compras' ? () => void openPurchase(String(r.id)) : undefined} className={`odd:bg-slate-50 ${section === 'Compras' ? 'cursor-pointer hover:bg-orange-50' : ''}`}>{columns.map((c) => <td key={c} className="max-w-xs border-b border-slate-100 px-3 py-3 text-slate-700">{c === 'actions' && section === 'Inventario' ? <div className="flex min-w-36 flex-wrap gap-2"><button type="button" onClick={(e) => { e.stopPropagation(); beginEditProduct(r) }} className="font-semibold text-blue-700 underline">Editar</button><button type="button" onClick={(e) => { e.stopPropagation(); void deleteProduct(r) }} disabled={busy} className="font-semibold text-red-700 underline">Eliminar</button></div> : c === 'actions' && section === 'Cotizaciones' ? <button type="button" disabled={busy || !['pending','draft'].includes(String(r.status))} onClick={(e) => { e.stopPropagation(); void confirmQuote(r) }} className="rounded-lg bg-[#172b4d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Confirmar operación</button> : c === 'customer_id' ? String(customerRows.find(cu => String(cu.id) === String(r[c]))?.name ?? r[c]) : c === 'supplier_id' ? String(purchaseSuppliers.find(su => String(su.id) === String(r[c]))?.name ?? r[c]) : c === 'category_id' ? String(categories.find(cat => String(cat.id) === String(r[c]))?.name ?? 'Sin categoría') : c === 'bcv_price' || c === 'sale_price' ? (r[c] == null ? '—' : '$ ' + Number(r[c]).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2})) : pretty(r[c])}</td>)}</tr>)}</tbody></table></div></>}</div>}
    </section>}{section !== 'Inicio' && section !== 'Inventario' && <><p className="mt-4 text-xs text-slate-500">El resumen muestra ventas, compras, saldos y productos más vendidos con datos reales. Las cotizaciones sólo mueven inventario y crean cuentas cuando se confirman. Caja y cierres cuentan con su módulo transaccional; la factura fiscal requiere emisor autorizado y validación legal.</p></>}</div></div></div></main>
}