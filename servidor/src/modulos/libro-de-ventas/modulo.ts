import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_LIBRO_DE_VENTAS } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeConceptosDeIngreso } from './composicion/conceptos-de-ingreso.js';
import { rutasDeCuadreComponidas } from './composicion/cuadre.js';
import { atenderOrdenesDeGanaderia } from './composicion/ganaderia.js';
import { rutasDeDocumentosComponidas } from './composicion/documentos.js';
import { rutasDeDteEmitidosComponidas } from './composicion/dte-emitidos.js';
import { escuchasDeFechaDeInicioComponidas } from './composicion/fecha-de-inicio.js';
import { rutasDeIsrMensualComponidas } from './composicion/isr-mensual.js';
import { rutasDeLibroComponidas } from './composicion/libro.js';
import { rutasDeReportesComponidas } from './composicion/reportes.js';
import { rutasDeRetencionesComponidas } from './composicion/retenciones.js';
import { rutasDeDatosFiscalesDeClienteComponidas } from './composicion/datos-fiscales-de-cliente.js';
import { configuracionDeLibroDeVentas } from './configuracion.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { respuestaDeDineroDelLibroDeVentas } from './composicion/dinero.js';
// generador: importaciones

/** Ventas, retenciones recibidas y libro de ventas de la empresa Ver `docs/modulos/libro-de-ventas.md`. */
export const moduloLibroDeVentas: DefinicionModulo = {
  clave: 'libro-de-ventas',
  nombre: 'Libro de ventas',
  descripcion: 'Ventas, retenciones recibidas y libro de ventas de la empresa',
  dependeDe: ['libro-de-compras'],
  usaTablasDe: ['bancos'],
  permisosDeSoporte,
  permisos: [
    { clave: 'libro-de-ventas.conceptos-de-ingreso.ver', descripcion: 'Ver conceptos de ingreso' },
    { clave: 'libro-de-ventas.conceptos-de-ingreso.crear', descripcion: 'Registrar conceptos de ingreso' },
    {
      clave: 'libro-de-ventas.conceptos-de-ingreso.editar',
      descripcion: 'Editar, inactivar y reactivar conceptos de ingreso',
    },
    {
      clave: 'libro-de-ventas.conceptos-de-ingreso.eliminar',
      descripcion: 'Eliminar conceptos de ingreso sin documentos',
    },
    {
      clave: 'libro-de-ventas.conceptos-de-ingreso.importar',
      descripcion: 'Importar conceptos de ingreso desde Excel',
    },
    { clave: 'libro-de-ventas.conceptos-de-ingreso.exportar', descripcion: 'Exportar conceptos de ingreso a Excel' },
    { clave: 'libro-de-ventas.documentos.ver', descripcion: 'Ver los documentos de venta' },
    { clave: 'libro-de-ventas.documentos.crear', descripcion: 'Registrar documentos de venta' },
    { clave: 'libro-de-ventas.documentos.anular', descripcion: 'Anular documentos de venta' },
    {
      clave: 'libro-de-ventas.documentos.reflejar-anulacion-sat',
      descripcion: 'Reflejar la anulación hecha en la SAT de un documento cuyo destino está desactivado',
    },
    {
      clave: 'libro-de-ventas.documentos.liquidar-sin-dinero',
      descripcion: 'Liquidar un documento sin dinero: compensación, pago en especie o retiro',
    },
    { clave: 'libro-de-ventas.documentos.eliminar', descripcion: 'Eliminar documentos de venta sin cartera ni notas' },
    {
      clave: 'libro-de-ventas.documentos.importar',
      descripcion: 'Subir y completar la bandeja de DTE emitidos de la SAT',
    },
    {
      clave: 'libro-de-ventas.dte-emitidos.descartar',
      descripcion: 'Descartar y restaurar DTE emitidos de la bandeja de la SAT',
    },
    { clave: 'libro-de-ventas.retenciones.ver', descripcion: 'Ver las retenciones recibidas y sus constancias' },
    { clave: 'libro-de-ventas.retenciones.crear', descripcion: 'Informar retenciones recibidas' },
    {
      clave: 'libro-de-ventas.retenciones.ajustar',
      descripcion: 'Ajustar el monto y cambiar el período de aplicación de una retención',
    },
    { clave: 'libro-de-ventas.retenciones.anular', descripcion: 'Anular retenciones recibidas' },
    {
      clave: 'libro-de-ventas.retenciones.constancias',
      descripcion: 'Registrar, anular y adjuntar el archivo de las constancias de retención',
    },
    { clave: 'libro-de-ventas.libro.ver', descripcion: 'Ver el libro de ventas del período y el ISR mensual' },
    { clave: 'libro-de-ventas.libro.exportar', descripcion: 'Exportar el libro de ventas del período a Excel' },
    {
      clave: 'libro-de-ventas.libro.emitir',
      descripcion: 'Emitir el libro de ventas con folios y corregir el último folio usado',
    },
    {
      clave: 'libro-de-ventas.isr-mensual.pagar',
      descripcion: 'Marcar el ISR mensual de un mes como pagado y anular esa marca',
    },
    { clave: 'libro-de-ventas.reportes.ver', descripcion: 'Ver los reportes de ventas y retenciones recibidas' },
    {
      clave: 'libro-de-ventas.reportes.exportar',
      descripcion: 'Exportar a Excel los reportes de ventas y retenciones recibidas',
    },
    // generador: permisos
  ],
  configuracion: conEtiquetas(configuracionDeLibroDeVentas, ETIQUETAS_DE_LIBRO_DE_VENTAS),
  rutas: rutasDelModulo([
    rutasDeConceptosDeIngreso(),
    rutasDeDatosFiscalesDeClienteComponidas(),
    rutasDeDocumentosComponidas(),
    rutasDeDteEmitidosComponidas(),
    rutasDeRetencionesComponidas(),
    rutasDeLibroComponidas(),
    atenderOrdenesDeGanaderia(),
    rutasDeCuadreComponidas(),
    rutasDeIsrMensualComponidas(),
    rutasDeReportesComponidas(),
    escuchasDeFechaDeInicioComponidas(),
    // generador: rutas
    respuestaDeDineroDelLibroDeVentas(),
  ]),
};
