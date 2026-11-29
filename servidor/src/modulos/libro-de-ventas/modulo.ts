import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeConceptosDeIngreso } from './composicion/conceptos-de-ingreso.js';
import { rutasDeDocumentosComponidas } from './composicion/documentos.js';
import { rutasDeDteEmitidosComponidas } from './composicion/dte-emitidos.js';
import { rutasDeRetencionesComponidas } from './composicion/retenciones.js';
import { rutasDeDatosFiscalesDeClienteComponidas } from './composicion/datos-fiscales-de-cliente.js';
import { configuracionDeLibroDeVentas } from './configuracion.js';
// generador: importaciones

/** Ventas, retenciones recibidas y libro de ventas de la empresa Ver `docs/modulos/libro-de-ventas.md`. */
export const moduloLibroDeVentas: DefinicionModulo = {
  clave: 'libro-de-ventas',
  nombre: 'Libro de ventas',
  descripcion: 'Ventas, retenciones recibidas y libro de ventas de la empresa',
  dependeDe: ['libro-de-compras'],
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
    // generador: permisos
  ],
  configuracion: configuracionDeLibroDeVentas,
  rutas: rutasDelModulo([
    rutasDeConceptosDeIngreso(),
    rutasDeDatosFiscalesDeClienteComponidas(),
    rutasDeDocumentosComponidas(),
    rutasDeDteEmitidosComponidas(),
    rutasDeRetencionesComponidas(),
    // generador: rutas
  ]),
};
