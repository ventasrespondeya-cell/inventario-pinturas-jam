import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const route = readFileSync(new URL('../app/operaciones/page.tsx', import.meta.url), 'utf8')

test('la consola operativa exige sesión Supabase', () => {
  assert.match(route, /auth\.getSession\(\)/)
  assert.match(route, /signInWithPassword/)
  assert.match(route, /auth\.signOut\(\)/)
})

test('la consola consulta servicios reales de catálogo, inventario y área comercial', () => {
  assert.match(route, /catalog\.listProducts/)
  assert.match(route, /inventory\.stock/)
  assert.match(route, /commercial\.listSales/)
  assert.match(route, /purchases\.listPurchases/)
})

test('clientes y proveedores no aparecen como módulos independientes', () => {
  assert.doesNotMatch(route, /type Section = [^\n]*'Clientes'/)
  assert.doesNotMatch(route, /type Section = [^\n]*'Proveedores'/)
  assert.doesNotMatch(route, /section === 'Clientes'|section === 'Proveedores'/)
  assert.match(route, /const sections: Section\[\] = \['Inicio', 'Inventario', 'Compras', 'Cotizaciones', 'Cuentas', 'Historial', 'Resumen del negocio'\]/)
})

test('inventario permite editar y archivar productos y categorías sin borrar historial', () => {
  assert.match(route, /catalog\.saveProduct/)
  assert.match(route, /editingProduct/)
  assert.match(route, /catalog\.setProductActive/)
  assert.match(route, /catalog\.saveCategory/)
  assert.match(route, /catalog\.setCategoryActive/)
})

test('inventario conserva movimientos y controles de stock sin saturar la vista principal', () => {
  assert.match(route, /inventory\.recordMovement/)
  assert.match(route, /inventory\.movements/)
  assert.match(route, /inventory\.setMinimumStock/)
  assert.match(route, /value="movements"/)
})

test('la consola no expone secretos de Supabase', () => {
  assert.doesNotMatch(route, /process\.env\.[A-Z_]*SERVICE_ROLE/i)
})

test('la portada original de Pinturas JAM se conserva como entrada al sistema', () => {
  const home = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8')
  assert.match(home, /Bienvenido a Pinturas JAM/)
  assert.match(home, /href="\/operaciones"/)
  assert.match(home, /ENTRAR A OPERACIONES/)
})

test('la interfaz usa un solo inicio de sesión y una sola navegación', () => {
  assert.match(route, /Iniciar sesión/)
  assert.match(route, /Navegación principal/)
  assert.doesNotMatch(route, /radial-gradient|Acceso autorizado/)
})

test('inventario muestra las cinco categorías simples solicitadas y mantiene movimientos', () => {
  assert.match(route, /\['Galón', 'Cuñete', 'FlexiPack', 'Herramientas', 'Otros'\]/)
  assert.match(route, /Categorías/)
  assert.match(route, /inventoryView === 'products'/)
  assert.match(route, /inventoryView === 'movements'/)
})

test('la consola abre la sección indicada por el enlace del dashboard', () => {
  assert.match(route, /params\.get\('section'\)/)
  assert.match(route, /setSection\(requested as Section\)/)
})

test('compras permite crear, aprobar y recibir mercancía usando PurchasesService', () => {
  assert.match(route, /purchases\.createPurchase/)
  assert.match(route, /purchases\.approvePurchase/)
  assert.match(route, /purchases\.receiveAndPost/)
  assert.match(route, /idempotencyKey: crypto\.randomUUID\(\)/)
  assert.match(route, /Recibir cantidades pendientes y actualizar stock/)
})

test('cuentas por pagar registra pagos mediante el servicio y conserva la moneda de la deuda', () => {
  assert.match(route, /purchases\.listPayables/)
  assert.match(route, /purchases\.registerPayment/)
  assert.match(route, /currency, \.\.\.\(currency === 'USD' \? \{ exchangeRate: String\(bcvRate\) \} : \{\}\)/)
})

test('reportes toman ingresos y productos desde cierres finalizados, no desde ventas', () => {
  assert.match(route, /db\.rpc\('jam_daily_closing_list', \{ p_limit: 100 \}\)/)
  assert.match(route, /row\.status === 'closed'/)
  assert.match(route, /reportClosings/)
  assert.match(route, /Ingresos según cierres de caja/)
  assert.match(route, /purchases\.listPurchases\(\{ from: reportFrom, to: reportTo \}\)/)
  assert.match(route, /commercial\.listReceivables\(\)/)
  assert.match(route, /purchases\.listPayables\(\)/)
  assert.match(route, /Productos más vendidos/)
  assert.match(route, /Balance comercial/)
  assert.doesNotMatch(route, /reportSales/)
})

test('el historial general muestra cierres de caja y compras, sin una lista separada de ventas', () => {
  assert.match(route, /const sections: Section\[\]/)
  assert.match(route, /historyClosings/)
  assert.match(route, /Cierres de caja/)
  assert.match(route, /jam_daily_closing_list/)
  assert.match(route, /Cuentas/)
  assert.match(route, /setAccountView/)
  assert.match(route, /registerCustomerPayment/)
  assert.doesNotMatch(route, /historySales|reportSales/)
  assert.doesNotMatch(route, /\['Ventas','jam_sales'\]/)
})

test('cotizaciones se guardan sin cliente ni depósito y permiten convertirlas opcionalmente en ventas', () => {
  assert.match(route, /saveQuote/)
  assert.match(route, /Guardar cotización/)
  assert.match(route, /Registrar venta/)
  assert.match(route, /Confirmar y registrar venta/)
  assert.match(route, /quoteSaleMode/)
  assert.match(route, /value=\"cash\">Contado/)
  assert.match(route, /value=\"credit\">Crédito/)
  assert.match(route, /quoteId: String\(quote\.id\)/)
  assert.doesNotMatch(route, /Cliente \*<select/)
  assert.doesNotMatch(route, /Depósito de salida/)
  assert.match(route, /customerId: null, currency: 'USD'/)
})

test('compras mantiene un formulario simple sin descuentos ni gastos atribuibles', () => {
  assert.doesNotMatch(route, /Descuento total<input|Gastos atribuibles<input/)
  assert.match(route, /currency: 'USD'/)
  assert.match(route, /COMP-' \+ Date\.now\(\)/)
})

test('inventario muestra los cuatro estados y tarjetas con código, existencias y precio', () => {
  assert.match(route, /Productos registrados/)
  assert.match(route, /Disponibles/)
  assert.match(route, /Stock bajo/)
  assert.match(route, /Agotados/)
  assert.match(route, /Gestión de productos/)
  assert.match(route, /Código:/)
  assert.match(route, /Existencias/)
  assert.match(route, /Precio BCV/)
  assert.match(route, /sku: productSku\.trim\(\) \|\| null/)
})

test('compras y cotizaciones tienen acciones visibles para agregar productos', () => {
  assert.match(route, /\+ Agregar producto/)
  assert.match(route, /Guardar cotización/)
  assert.match(route, /Registrar compra y actualizar inventario/)
  assert.match(route, /Seleccionar cliente…/)
})
