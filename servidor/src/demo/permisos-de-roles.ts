/** Los permisos de cada rol de la demo (punto 3 del diseño). La propietaria de cada cuenta los tiene todos. */

const de = (prefijo: string, ...acciones: string[]): string[] => acciones.map((accion) => `${prefijo}.${accion}`);

const TERCEROS = [
  ...de('terceros', 'ver', 'crear', 'editar'),
  ...de('clientes', 'crear', 'editar'),
  ...de('proveedores', 'crear', 'editar'),
];

const COMPRAS = [
  ...de('libro-de-compras.documentos', 'ver', 'crear'),
  'libro-de-compras.conceptos-de-gasto.ver',
  'libro-de-compras.libro.ver',
  'libro-de-compras.retenciones.ver',
  'libro-de-compras.periodos.ver',
  ...de('cuentas-por-pagar.documentos', 'ver', 'registrar', 'autorizar'),
  ...de('cuentas-por-pagar.pagos', 'ver', 'emitir'),
  // El pago a un proveedor sale de una contraseña de pago.
  ...de('cuentas-por-pagar.contrasenas', 'ver', 'crear'),
  'cuentas-por-pagar.reportes-de-saldos.ver',
];

const BANCOS = [
  'bancos.bancos.ver',
  'bancos.cuentas-bancarias.ver',
  'bancos.movimientos.ver',
  'bancos.saldos-por-cuenta.ver',
  'bancos.conceptos.ver',
  ...de('bancos.notas', 'ver', 'crear'),
  'bancos.transferencias.ver',
  ...de('bancos.cheques', 'ver', 'emitir'),
];

const CALCULAR_PLANILLA = [
  'planilla.trabajadores.ver',
  ...de('planilla.grupos-de-pago', 'ver', 'ver-todos'),
  ...de('planilla.planillas', 'ver', 'crear', 'calcular'),
  ...de('planilla.novedades', 'ver', 'crear'),
  'planilla.montos.ver',
];

/** Lleva la oficina de la finca y carga el historial: por eso vende con fecha pasada y sin turno. */
export const OFICINA_DE_LA_FINCA = [
  ...TERCEROS,
  ...COMPRAS,
  ...BANCOS,
  ...CALCULAR_PLANILLA,
  ...de('planilla.pagos', 'ver', 'pagar'),
  // Cheques, reportes sin exportar, descuentos y anticipos (la finca de la demo no lleva Libro de ventas: sin retenciones).
  'bancos.chequeras.ver',
  'planilla.reportes.ver',
  'planilla.descuentos.ver',
  'planilla.anticipos.pagar',
  // Ella registra las fichas y los precios: quien los registra no puede aprobar la planilla, y aprueba la dueña.
  'planilla.trabajadores.crear',
  'planilla.puestos.ver',
  ...de('planilla.precios-de-labor', 'ver', 'crear'),
  // Crea la labor, dice en qué se trabaja, le agrega la forma de pago y el precio. No la edita ni la elimina.
  ...de('planilla.labores', 'ver', 'crear'),
  // La oficina fija el horario corto (p. ej. el sábado) de la empresa y de cada cuadrilla, desde Cuadrillas.
  ...de('planilla.cuadrillas', 'ver', 'crear', 'editar'),
  ...de('planilla.horarios-cortos', 'ver', 'crear', 'anular'),
  // Oficina corrige el día, anota el olvidado, atiende el recargo de asueto o descanso y calcula; la dueña aprueba.
  ...de('planilla.dias-de-cuadrilla', 'ver', 'crear', 'editar'),
  ...de('cuentas-por-cobrar.ventas', 'ver', 'crear', 'vender-control', 'vender-sin-turno', 'credito', 'retrofechar'),
  ...de('cuentas-por-cobrar.cobros', 'ver', 'crear', 'directo', 'depositar-efectivo'),
  'cuentas-por-cobrar.pagos.recibir',
  'cuentas-por-cobrar.cajas.ver',
  'cuentas-por-cobrar.productos.ver',
  'cuentas-por-cobrar.formas.ver',
  'cuentas-por-cobrar.medios-de-pago.ver',
  'cuentas-por-cobrar.documentos.ver',
  'cuentas-por-cobrar.reportes-de-ventas.ver',
  'cuentas-por-cobrar.reportes-de-cartera.ver',
  'inventarios.articulos.ver',
  ...de('inventarios.bodegas', 'ver', 'ver-todas'),
  'inventarios.existencias.ver',
  'inventarios.costos.ver',
  ...de('inventarios.recepciones', 'ver', 'crear'),
  'parcelas.parcelas.ver',
  'cultivos.ciclos.ver',
  'cultivos.labores.ver',
  // Si la labor de siembra no está, la agrega al catálogo de Cultivos. No la edita ni la elimina.
  'cultivos.rubros.ver',
  ...de('cultivos.tipos-de-labor', 'ver', 'crear'),
  ...de('cultivos.cosechas', 'ver', 'crear'),
  // La finca es pequeño contribuyente y no retiene: no se le ofrecen retenciones ni constancias.
].filter((permiso) => permiso !== 'libro-de-compras.retenciones.ver');

/** Solo «El día de la cuadrilla», sin ver montos. Su finca y sus grupos se le asignan al cargarla. */
export const CAPORAL = de('planilla.dias-de-cuadrilla', 'ver', 'crear', 'editar');

/** El mostrador y su caja: sin fechas pasadas ni ventas sin turno. */
export const CAJERA = [
  'terceros.ver',
  ...de('cuentas-por-cobrar.ventas', 'ver', 'crear', 'vender-control'),
  ...de('cuentas-por-cobrar.turnos', 'ver', 'abrir', 'cerrar'),
  ...de('cuentas-por-cobrar.arqueos', 'ver', 'crear'),
  'cuentas-por-cobrar.cajas.ver',
  'cuentas-por-cobrar.pagos.recibir',
  'cuentas-por-cobrar.productos.ver',
  'cuentas-por-cobrar.formas.ver',
  'cuentas-por-cobrar.medios-de-pago.ver',
];

/** Compras, ventas, Bancos y calcular planilla. */
export const AUXILIAR_DE_LA_OFICINA = [
  ...TERCEROS,
  ...COMPRAS,
  ...BANCOS,
  ...CALCULAR_PLANILLA,
  // Registra las fichas: quien las registra no puede aprobar la planilla, y aprueba la contadora.
  'planilla.trabajadores.crear',
  'planilla.puestos.ver',
  'libro-de-ventas.conceptos-de-ingreso.ver',
  ...de('libro-de-ventas.documentos', 'ver', 'crear'),
  'libro-de-ventas.libro.ver',
  'libro-de-ventas.retenciones.ver',
];

/** Quien corta en la carnicería: anota los despieces y pide corregir un peso mal anotado, sin ver costos. */
export const CORTE = [
  ...de('produccion.ordenes', 'ver', 'crear'),
  ...de('produccion.correcciones-de-peso', 'ver', 'crear'),
];

/**
 * La cajera de la carnicería: el mostrador, los conteos de vitrina y fiar (el límite del cliente lo cuida; no lo
 * excede), sin ver costos.
 */
export const CAJERA_DE_CARNICERIA = [
  ...CAJERA,
  'cuentas-por-cobrar.ventas.credito',
  ...de('inventarios.conteos', 'ver', 'crear', 'contar', 'cerrar'),
  'inventarios.bodegas.ver',
  'inventarios.categorias.ver',
  'inventarios.articulos.ver',
];
