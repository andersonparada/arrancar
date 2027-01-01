import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';
import { PERMISOS_DE_CARTERA } from './permisos-de-cartera.js';

const P = 'cuentas-por-cobrar';

/** Los seis permisos de un catálogo con importación y exportación (PLAN §3.5). */
const permisosDeCatalogo = (recurso: string, plural: string): DefinicionPermiso[] => [
  { clave: `${P}.${recurso}.ver`, descripcion: `Ver ${plural}` },
  { clave: `${P}.${recurso}.crear`, descripcion: `Registrar ${plural}` },
  { clave: `${P}.${recurso}.editar`, descripcion: `Editar, inactivar y reactivar ${plural}` },
  { clave: `${P}.${recurso}.eliminar`, descripcion: `Eliminar ${plural} sin uso` },
  { clave: `${P}.${recurso}.importar`, descripcion: `Importar ${plural} desde Excel` },
  { clave: `${P}.${recurso}.exportar`, descripcion: `Exportar ${plural} a Excel` },
];

const PERMISOS_DE_VENTA: DefinicionPermiso[] = [
  { clave: `${P}.ventas.ver`, descripcion: 'Ver las ventas de las cajas a las que se tiene acceso' },
  { clave: `${P}.ventas.crear`, descripcion: 'Registrar ventas' },
  { clave: `${P}.ventas.crear-pedido`, descripcion: 'Registrar pedidos y apartados con la entrega pendiente' },
  { clave: `${P}.ventas.vender-control`, descripcion: 'Vender con una forma de control (sin FEL)' },
  { clave: `${P}.ventas.vender-sin-turno`, descripcion: 'Vender y cobrar pedidos en la caja directa, sin turno' },
  { clave: `${P}.ventas.credito`, descripcion: 'Vender a crédito o con pago mixto' },
  { clave: `${P}.ventas.descontar`, descripcion: 'Dar descuentos o rebajas de precio hasta el tope máximo' },
  {
    clave: `${P}.ventas.escribir-precio`,
    descripcion: 'Escribir el precio al vender sin factura (subirlo es libre; bajarlo pide lo mismo que un descuento)',
  },
  { clave: `${P}.ventas.exceder-limite`, descripcion: 'Vender a crédito por encima del límite del cliente' },
  { clave: `${P}.ventas.retrofechar`, descripcion: 'Registrar una venta con una fecha anterior a hoy' },
  { clave: `${P}.ventas.anular`, descripcion: 'Anular ventas del turno abierto' },
  { clave: `${P}.ventas.anular-turno-cerrado`, descripcion: 'Anular ventas de un turno cerrado o de un día anterior' },
  { clave: `${P}.ventas.devolver`, descripcion: 'Registrar la devolución de parte o de toda una venta' },
  { clave: `${P}.ventas.anular-devolucion`, descripcion: 'Anular la devolución de una venta' },
  {
    clave: `${P}.ventas.corregir-factura`,
    requiereModulo: 'facturacion-fel',
    descripcion: 'Corregir una factura rechazada o emitirla con la fecha de hoy',
  },
  {
    clave: `${P}.ventas.cerrar-sin-factura`,
    requiereModulo: 'facturacion-fel',
    descripcion: 'Cerrar sin factura válida una venta cuya factura rechazó la SAT, con motivo y constancia',
  },
  {
    clave: `${P}.ventas.devolver-dinero-fuera-de-plazo`,
    requiereModulo: 'facturacion-fel',
    descripcion: 'Entregar dinero al devolver de una factura a consumidor final que ya no se puede anular',
  },
  {
    clave: `${P}.notas-de-venta.crear`,
    requiereModulo: 'facturacion-fel',
    descripcion: 'Pedir notas de débito y rebajas de una venta con factura certificada',
  },
  {
    clave: `${P}.ventas-sin-factura.confirmar`,
    requiereModulo: 'facturacion-fel',
    descripcion: 'Revisar y confirmar el ajuste de fin de mes de lo entregado sin factura',
  },
  {
    clave: `${P}.ventas.descargar-pendientes`,
    requiereModulo: 'inventarios',
    descripcion: 'Descargar de Inventarios lo que se vendió sin existencia',
  },
  {
    clave: `${P}.ventas.autorizar-vencido`,
    requiereModulo: 'inventarios',
    descripcion:
      'Autorizar la venta de un lote vencido (alimento para animales, reproceso o reciclaje; nunca al público)',
  },
  { clave: `${P}.ventas.importar`, descripcion: 'Importar ventas ya certificadas en otro sistema' },
  {
    clave: `${P}.dte.transcribir`,
    descripcion: 'Transcribir y corregir los datos de un DTE certificado fuera del sistema',
    requiereModulo: 'libro-de-ventas',
  },
  { clave: `${P}.dte.verificar`, descripcion: 'Verificar los DTE contra la bandeja de la SAT' },
  { clave: `${P}.regularizaciones.ver`, descripcion: 'Ver las regularizaciones de ventas de control a formales' },
  {
    clave: `${P}.regularizaciones.crear`,
    descripcion: 'Registrar la factura de una venta ya anotada; la anota en el Libro de ventas',
    requiereModulo: 'libro-de-ventas',
  },
  { clave: `${P}.regularizaciones.anular`, descripcion: 'Anular regularizaciones' },
];

const PERMISOS_DE_CAJA: DefinicionPermiso[] = [
  { clave: `${P}.cajas.ver`, descripcion: 'Ver las cajas asignadas' },
  { clave: `${P}.cajas.ver-todas`, descripcion: 'Ver todas las cajas de la empresa' },
  { clave: `${P}.cajas.crear`, descripcion: 'Registrar cajas' },
  { clave: `${P}.cajas.editar`, descripcion: 'Editar, inactivar y reactivar cajas' },
  { clave: `${P}.cajas.eliminar`, descripcion: 'Eliminar cajas sin turnos' },
  { clave: `${P}.cajas.asignar`, descripcion: 'Asignar cajas a los usuarios de la empresa' },
  { clave: `${P}.cajas.importar`, descripcion: 'Importar cajas desde Excel' },
  { clave: `${P}.cajas.exportar`, descripcion: 'Exportar cajas a Excel' },
  { clave: `${P}.turnos.ver`, descripcion: 'Ver los turnos de caja' },
  { clave: `${P}.turnos.abrir`, descripcion: 'Abrir un turno de caja' },
  { clave: `${P}.turnos.cerrar`, descripcion: 'Cerrar un turno de caja con su arqueo' },
  {
    clave: `${P}.turnos.reabrir`,
    descripcion: 'Reabrir el último turno cerrado, con su motivo',
  },
  { clave: `${P}.arqueos.ver`, descripcion: 'Ver los arqueos de caja' },
  {
    clave: `${P}.arqueos.ver-esperado`,
    descripcion: 'Ver el efectivo esperado antes de contar (sin arqueo ciego)',
  },
  { clave: `${P}.arqueos.crear`, descripcion: 'Hacer arqueos de caja' },
  { clave: `${P}.arqueos.anular`, descripcion: 'Anular arqueos' },
  { clave: `${P}.movimientos.ver`, descripcion: 'Ver los movimientos de caja' },
  {
    clave: `${P}.movimientos.ingresar`,
    descripcion: 'Registrar ingresos de efectivo en la caja',
  },
  { clave: `${P}.movimientos.gastar`, descripcion: 'Registrar gastos pagados desde la caja' },
  {
    clave: `${P}.movimientos.comprar`,
    requiereModulo: 'inventarios',
    descripcion: 'Registrar compras de inventario pagadas desde la caja',
  },
  {
    clave: `${P}.movimientos.retirar`,
    descripcion: 'Registrar retiros de efectivo de la caja',
  },
  {
    clave: `${P}.movimientos.depositar`,
    descripcion: 'Registrar depósitos de la caja al banco',
  },
  { clave: `${P}.movimientos.trasladar`, descripcion: 'Trasladar efectivo entre cajas' },
  {
    clave: `${P}.movimientos.confirmar`,
    descripcion: 'Confirmar o rechazar traslados y depósitos en tránsito',
  },
  { clave: `${P}.movimientos.anular`, descripcion: 'Anular movimientos de caja' },
  {
    clave: `${P}.pagos.recibir`,
    descripcion: 'Recibir pagos en la caja (abonos y pagos de ventas)',
  },
  { clave: `${P}.pagos.anular`, descripcion: 'Anular pagos recibidos en el turno abierto' },
  { clave: `${P}.pagos.anular-turno-cerrado`, descripcion: 'Anular pagos de un turno cerrado o de un día anterior' },
  {
    clave: `${P}.pagos.registrar-retencion`,
    requiereModulo: 'libro-de-ventas',
    descripcion: 'Registrar retenciones de IVA o ISR recibidas al cobrar en caja',
  },
];

const PERMISOS_DE_CONFIGURACION: DefinicionPermiso[] = [
  ...permisosDeCatalogo('productos', 'productos y servicios'),
  {
    // Sin `requiereModulo`: con Inventarios apagado es la única salida de un producto que ya tiene ventas.
    clave: `${P}.productos.vender-sin-control`,
    descripcion: 'Pasar productos a «vender sin control de existencias»',
  },
  { clave: `${P}.menus.ver`, descripcion: 'Ver los menús del día' },
  { clave: `${P}.menus.crear`, descripcion: 'Registrar menús del día' },
  { clave: `${P}.menus.editar`, descripcion: 'Editar menús del día' },
  { clave: `${P}.menus.eliminar`, descripcion: 'Eliminar menús del día sin ventas' },
  { clave: `${P}.formas.ver`, descripcion: 'Ver las formas de venta' },
  { clave: `${P}.formas.crear`, descripcion: 'Registrar formas de venta' },
  { clave: `${P}.formas.editar`, descripcion: 'Editar, inactivar y reactivar formas de venta' },
  { clave: `${P}.formas.eliminar`, descripcion: 'Eliminar formas de venta sin ventas' },
  {
    clave: `${P}.formas.configurar-control`,
    descripcion: 'Crear o editar formas de control (sin FEL) en una empresa inscrita',
  },
  { clave: `${P}.formas.exportar`, descripcion: 'Exportar las formas de venta a Excel' },
  { clave: `${P}.numeraciones.ver`, descripcion: 'Ver las numeraciones de control' },
  { clave: `${P}.numeraciones.crear`, descripcion: 'Registrar y reemplazar numeraciones de control' },
  { clave: `${P}.numeraciones.editar`, descripcion: 'Editar, inactivar y reactivar numeraciones de control' },
  { clave: `${P}.numeraciones.eliminar`, descripcion: 'Eliminar numeraciones de control sin documentos' },
  { clave: `${P}.numeraciones.exportar`, descripcion: 'Exportar numeraciones de control a Excel' },
  { clave: `${P}.numeraciones.fijar-inicio`, descripcion: 'Fijar el número inicial de una numeración de control' },
  {
    clave: `${P}.controles.configurar`,
    descripcion: 'Cambiar los controles de ventas y caja (topes, arqueo, bloqueo)',
  },
  {
    clave: `${P}.funciones.configurar`,
    descripcion: 'Encender o apagar la caja, el crédito, la cartera y el control de existencias',
  },
];

const PERMISOS_DE_CONSULTA: DefinicionPermiso[] = [
  { clave: `${P}.auditoria.ver`, descripcion: 'Ver la auditoría de ventas y caja' },
  { clave: `${P}.costos.ver`, descripcion: 'Ver los costos y márgenes de lo vendido' },
  { clave: `${P}.reportes-de-ventas.ver`, descripcion: 'Ver los reportes de ventas y caja' },
  { clave: `${P}.reportes-de-ventas.ver-control`, descripcion: 'Ver el detalle de las ventas de control' },
  {
    clave: `${P}.reportes-de-ventas.ver-faltantes-por-persona`,
    descripcion: 'Ver los faltantes y sobrantes de caja por persona',
  },
  { clave: `${P}.reportes-de-ventas.exportar`, descripcion: 'Exportar los reportes de ventas y caja' },
];

/** Permisos de Ventas y cobros: ventas y caja (VYC-E1) y cartera (VYC-E2). */
export const PERMISOS_DE_CUENTAS_POR_COBRAR: DefinicionPermiso[] = [
  ...PERMISOS_DE_VENTA,
  ...PERMISOS_DE_CAJA,
  ...permisosDeCatalogo('medios-de-pago', 'medios de pago'),
  ...permisosDeCatalogo('conceptos-de-caja', 'conceptos de caja'),
  ...PERMISOS_DE_CONFIGURACION,
  ...PERMISOS_DE_CONSULTA,
  ...PERMISOS_DE_CARTERA,
];
