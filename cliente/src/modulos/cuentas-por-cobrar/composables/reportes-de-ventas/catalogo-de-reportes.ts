import type { DefinicionDeReporte, CampoDeReporte, GrupoDeReporte } from './definiciones-de-reportes';

const VER_VENTAS = 'reportes-de-ventas.ver';
const EXPORTAR_VENTAS = 'reportes-de-ventas.exportar';
const VER_CARTERA = 'reportes-de-cartera.ver';
const EXPORTAR_CARTERA = 'reportes-de-cartera.exportar';

type Datos = Pick<DefinicionDeReporte, 'clave' | 'titulo' | 'descripcion'> &
  Partial<Pick<DefinicionDeReporte, 'campos' | 'conPeriodo' | 'alCorte' | 'permisos' | 'requiereModulo'>>;

const delGrupo =
  (grupo: GrupoDeReporte, permisos: string[], permisoDeExportar: string) =>
  (datos: Datos): DefinicionDeReporte => ({
    conPeriodo: true,
    campos: [],
    permisos,
    ...datos,
    grupo,
    permisoDeExportar,
  });

const ventas = delGrupo('ventas', [VER_VENTAS], EXPORTAR_VENTAS);
const caja = delGrupo('caja', [VER_VENTAS], EXPORTAR_VENTAS);
const efectivo = delGrupo('efectivo', [VER_CARTERA], EXPORTAR_CARTERA);
const auditoria = delGrupo('auditoria', ['auditoria.ver'], EXPORTAR_VENTAS);

const DE_LA_VENTA: CampoDeReporte[] = ['cajaId', 'formaId', 'vendedorId'];

const DE_VENTAS: DefinicionDeReporte[] = [
  ventas({
    clave: 'ventas-del-periodo',
    titulo: 'Ventas del período',
    descripcion: 'Lo vendido por día, forma, clase, caja y vendedor, con lo anulado restado.',
    campos: [...DE_LA_VENTA, 'clase'],
  }),
  ventas({
    clave: 'ventas-por-producto',
    titulo: 'Ventas por producto',
    descripcion: 'Cantidad e ingreso de cada producto; costo y margen si puede ver costos.',
    campos: DE_LA_VENTA,
  }),
  ventas({
    clave: 'ventas-de-control',
    titulo: 'Ventas de control',
    descripcion: 'Las ventas hechas sin factura: motivo, días que llevan y si ya la tienen.',
    campos: [...DE_LA_VENTA, 'estado'],
    permisos: [VER_VENTAS, 'reportes-de-ventas.ver-control'],
  }),
  ventas({
    clave: 'ventas-pendientes-de-factura',
    titulo: 'Ventas pendientes de factura',
    descripcion: 'Lo entregado que todavía no tiene factura, y las facturas del día que no suman igual que sus ventas.',
    permisos: [VER_VENTAS, 'reportes-de-ventas.ver-control'],
    conPeriodo: false,
    alCorte: true,
  }),
  ventas({
    clave: 'descuentos-y-anulaciones',
    titulo: 'Descuentos y anulaciones',
    descripcion: 'Quién rebajó o anuló, cuánto y por qué: el control del mostrador.',
    campos: DE_LA_VENTA,
  }),
  ventas({
    clave: 'facturas-electronicas',
    titulo: 'Facturas certificadas y anuladas',
    descripcion: 'Por usuario y caja: qué se certificó, qué se anuló y cuánto después de la venta.',
    requiereModulo: 'facturacion-fel',
    campos: ['cajaId', 'usuarioId'],
  }),
  ventas({
    clave: 'pedidos-sin-entregar',
    titulo: 'Pedidos sin entregar',
    descripcion: 'Lo que está pedido y no se ha entregado hoy, con lo pagado por adelantado.',
    campos: ['cajaId'],
    conPeriodo: false,
  }),
  ventas({
    clave: 'ventas-sin-descarga',
    titulo: 'Ventas de bienes sin descarga',
    descripcion: 'Bienes vendidos que todavía no salieron de la bodega y lo anulado que nunca salió.',
    requiereModulo: 'inventarios',
    campos: DE_LA_VENTA,
  }),
  ventas({
    clave: 'documentos-por-venta-anulada',
    titulo: 'Documentos por venta anulada que se anularon',
    descripcion: 'Ajustes y salidas hechos por una venta anulada que después se anularon.',
  }),
];

const DE_CAJA: DefinicionDeReporte[] = [
  caja({
    clave: 'cierres-de-caja',
    titulo: 'Cierres de caja',
    descripcion: 'Por turno: lo esperado, lo contado, la diferencia y los medios de pago.',
    campos: ['cajaId'],
  }),
  caja({
    clave: 'faltantes-y-sobrantes',
    titulo: 'Faltantes y sobrantes',
    descripcion: 'Las diferencias de los cierres por caja.',
    campos: ['cajaId'],
  }),
  caja({
    clave: 'movimientos-de-caja',
    titulo: 'Movimientos de caja',
    descripcion: 'Gastos, retiros, depósitos y los demás movimientos.',
    campos: ['cajaId', 'tipo'],
  }),
  caja({
    clave: 'efectivo-en-transito',
    titulo: 'Efectivo en tránsito',
    descripcion: 'Depósitos y traslados que nadie ha confirmado, con sus días.',
    campos: ['cajaId'],
    conPeriodo: false,
  }),
  caja({
    clave: 'recibos-anulados',
    titulo: 'Recibos anulados y abonos fuera de antigüedad',
    descripcion: 'Para detectar dinero que se mueve de un cliente a otro.',
  }),
  caja({
    clave: 'continuidad-de-numeracion',
    titulo: 'Continuidad de la numeración',
    descripcion: 'Que no falte ningún número de control del año.',
    campos: ['anio'],
    conPeriodo: false,
  }),
];

const DE_EFECTIVO: DefinicionDeReporte[] = [
  efectivo({
    clave: 'cobrado-sin-caja-ni-banco',
    titulo: 'Cobrado sin caja ni banco',
    descripcion: 'El dinero cobrado directo: cuánto queda por depositar y qué conviene revisar.',
  }),
  efectivo({
    clave: 'efectivo-sin-depositar',
    titulo: 'Efectivo sin depositar',
    descripcion: 'Los recibos en efectivo que todavía no se llevan al banco, con sus días.',
    conPeriodo: false,
  }),
];

const DE_AUDITORIA: DefinicionDeReporte[] = [
  auditoria({
    clave: 'auditoria',
    titulo: 'Auditoría de Ventas',
    descripcion: 'Quién hizo qué, cuándo y por qué.',
    campos: ['usuarioId', 'cajaId', 'accion', 'recurso'],
  }),
  auditoria({
    clave: 'funciones-apagadas',
    titulo: 'Historial de funciones apagadas',
    descripcion: 'Cuándo se apagó cada función y cuánto se vendió mientras tanto.',
  }),
];

export const DEFINICIONES_DE_REPORTES: DefinicionDeReporte[] = [
  ...DE_VENTAS,
  ...DE_CAJA,
  ...DE_EFECTIVO,
  ...DE_AUDITORIA,
];
