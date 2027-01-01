/**
 * Lo único que la hoja puede citar entre «»: los nombres que están escritos en la pantalla. Cada pantalla se dice con su
 * camino en el menú y cada botón, pestaña o campo, con el archivo del cliente donde está escrito. La prueba
 * `cliente/src/modulos/hoja-de-la-demo.prueba.ts` revisa que sigan así; este archivo no importa nada para que la lea.
 */

/** `[módulo, sección, pantalla]`, como los muestra el menú. */
export const PANTALLAS = {
  usuarios: ['Cuenta', 'Administración', 'Usuarios'],
  cuadrilla: ['Cultivos', 'Operación', 'El día de la cuadrilla'],
  cosechas: ['Cultivos', 'Operación', 'Cosechas'],
  ciclos: ['Cultivos', 'Administración', 'Ciclos'],
  planillas: ['Planilla', 'Operación', 'Planillas'],
  pagosYRetiros: ['Planilla', 'Operación', 'Pagos y retiros'],
  recibosParaFirmar: ['Planilla', 'Operación', 'Recibos para firmar'],
  planillaDelPeriodo: ['Planilla', 'Reportes', 'Planilla del período'],
  mostrador: ['Ventas y cobros', 'Operación', 'Mostrador'],
  turnos: ['Ventas y cobros', 'Operación', 'Turnos de caja'],
  caja: ['Ventas y cobros', 'Operación', 'Caja'],
  porCobrar: ['Ventas y cobros', 'Operación', 'Por cobrar'],
  cobrar: ['Ventas y cobros', 'Operación', 'Cobrar'],
  antiguedad: ['Ventas y cobros', 'Reportes', 'Antigüedad de saldos'],
  saldosPorCliente: ['Ventas y cobros', 'Reportes', 'Saldos por cliente'],
  reportesDeVentas: ['Ventas y cobros', 'Reportes', 'Reportes de ventas y caja'],
  existencias: ['Inventarios', 'Operación', 'Existencias'],
  movimientos: ['Inventarios', 'Operación', 'Movimientos'],
  hiceUnLote: ['Recetas y producción', 'Operación', 'Hice un lote'],
  lotes: ['Recetas y producción', 'Operación', 'Lotes'],
  conteos: ['Inventarios', 'Operación', 'Inventario físico'],
  ajustes: ['Inventarios', 'Operación', 'Ajustes'],
  mermas: ['Inventarios', 'Operación', 'Merma normal'],
  costosDeProduccion: ['Recetas y producción', 'Operación', 'Costos por poner al día'],
  porRecibir: ['Inventarios', 'Operación', 'Por recibir'],
  cuentasBancarias: ['Bancos', 'Administración', 'Cuentas bancarias'],
  saldosPorCuenta: ['Bancos', 'Reportes', 'Saldos por cuenta'],
  nuevoPago: ['Cuentas por pagar', 'Operación', 'Nuevo pago'],
  saldosPorProveedor: ['Cuentas por pagar', 'Reportes', 'Saldos por proveedor'],
  ingresoDeFacturas: ['Libro de compras', 'Operación', 'Ingreso de facturas'],
  dte: ['Libro de compras', 'Operación', 'DTE de la SAT'],
  libroDeCompras: ['Libro de compras', 'Reportes', 'Libro de compras'],
  sat2237: ['Libro de compras', 'Reportes', 'Datos para el SAT-2237'],
  retenciones: ['Libro de compras', 'Reportes', 'Retenciones'],
  libroDeVentas: ['Libro de ventas', 'Operación', 'Libro de ventas'],
  isrMensual: ['Libro de ventas', 'Operación', 'Datos para el ISR mensual'],
  partidas: ['Contabilidad', 'Operación', 'Partidas'],
  cierreDeMes: ['Contabilidad', 'Operación', 'Cierre de mes'],
  impresionDeLibros: ['Contabilidad', 'Operación', 'Impresión de libros'],
  auxiliarPorTercero: ['Contabilidad', 'Reportes', 'Auxiliar por tercero'],
  cuadraturas: ['Contabilidad', 'Reportes', 'Cuadraturas'],
  balanceGeneral: ['Contabilidad', 'Reportes', 'Balance general'],
  estadoDeResultados: ['Contabilidad', 'Reportes', 'Estado de resultados'],
} as const;

export type Pantalla = keyof typeof PANTALLAS;

/** `menú «Inventarios» › «Operación» › «Por recibir»`. */
export const menu = (pantalla: Pantalla): string =>
  `menú ${PANTALLAS[pantalla].map((nombre) => `«${nombre}»`).join(' › ')}`;
