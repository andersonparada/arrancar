import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_ACTIVOS_FIJOS } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { configuracionDeActivosFijos } from './configuracion.js';
import { rutasDeActivos } from './composicion/activos.js';
import { rutasDeBajas } from './composicion/bajas.js';
import { rutasDeClases } from './composicion/clases.js';
import { rutasDeBandeja, rutasDeCostos } from './composicion/costos.js';
import { rutasDeDepreciacion } from './composicion/depreciacion.js';
import { rutasDeDivisiones } from './composicion/divisiones.js';
import { respuestasAContabilidadComponidas } from './composicion/contabilidad.js';
import { rutasDeInventarios } from './composicion/inventarios.js';
import { ordenesDeActivosFijos } from './composicion/ordenes.js';
import { rutasDeMejoras } from './composicion/mejoras.js';
import { rutasDeOrigen } from './composicion/ordenes-de-origen.js';
import { rutasDeReportes } from './composicion/reportes.js';
import { rutasDeSaldosIniciales } from './composicion/saldos-iniciales.js';
import { rutasDeTraslados } from './composicion/traslados.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
// generador: importaciones

/** Control, capitalización y depreciación contable y fiscal de los bienes de la empresa. Ver `docs/modulos/activos-fijos.md`. */
export const moduloActivosFijos: DefinicionModulo = {
  clave: 'activos-fijos',
  nombre: 'Activos fijos',
  descripcion: 'Control, capitalización y depreciación contable y fiscal de los bienes de la empresa',
  dependeDe: ['libro-de-compras'],
  permisosDeSoporte,
  permisos: [
    { clave: 'activos-fijos.clases.ver', descripcion: 'Ver clases de activos' },
    { clave: 'activos-fijos.clases.crear', descripcion: 'Registrar clases de activos' },
    { clave: 'activos-fijos.clases.editar', descripcion: 'Editar, inactivar y reactivar clases de activos' },
    {
      clave: 'activos-fijos.clases.eliminar',
      descripcion: 'Eliminar clases de activos sin activos ni conceptos ligados',
    },
    { clave: 'activos-fijos.clases.importar', descripcion: 'Importar clases de activos desde Excel' },
    { clave: 'activos-fijos.clases.exportar', descripcion: 'Exportar clases de activos a Excel' },
    { clave: 'activos-fijos.activos.ver', descripcion: 'Ver activos fijos y su ficha' },
    { clave: 'activos-fijos.activos.crear', descripcion: 'Dar de alta activos fijos' },
    { clave: 'activos-fijos.activos.editar', descripcion: 'Editar activos fijos y marcarlos como ociosos' },
    {
      clave: 'activos-fijos.activos.poner-en-uso',
      descripcion: 'Poner activos fijos en uso (disponibles para uso) y deshacerlo',
    },
    { clave: 'activos-fijos.activos.eliminar', descripcion: 'Eliminar activos fijos sin movimientos' },
    {
      clave: 'activos-fijos.bandeja.ver',
      descripcion: 'Ver la bandeja Por capitalizar (líneas del libro marcadas como activo fijo)',
    },
    {
      clave: 'activos-fijos.bandeja.descartar',
      descripcion: 'Descartar líneas de la bandeja (era gasto) y devolverlas a ella',
    },
    { clave: 'activos-fijos.costos.crear', descripcion: 'Capitalizar líneas de la bandeja y registrar costos a mano' },
    { clave: 'activos-fijos.costos.anular', descripcion: 'Anular costos de los activos' },
    {
      clave: 'activos-fijos.costos.reclasificar',
      descripcion: 'Pasar un costo de un activo en construcción a otro (queda en la auditoría)',
    },
    { clave: 'activos-fijos.depreciacion.ver', descripcion: 'Ver los cierres de depreciación y revisar un mes' },
    { clave: 'activos-fijos.depreciacion.cerrar', descripcion: 'Cerrar un mes de depreciación' },
    { clave: 'activos-fijos.depreciacion.reabrir', descripcion: 'Reabrir el último mes de depreciación cerrado' },
    {
      clave: 'activos-fijos.saldos-iniciales.ver',
      descripcion: 'Ver los saldos iniciales de activos fijos y su cuadre',
    },
    {
      clave: 'activos-fijos.saldos-iniciales.crear',
      descripcion: 'Cargar saldos iniciales de activos fijos (con la carga inicial abierta)',
    },
    {
      clave: 'activos-fijos.saldos-iniciales.editar',
      descripcion: 'Corregir saldos iniciales de activos fijos (con la carga abierta y sin meses cerrados)',
    },
    {
      clave: 'activos-fijos.saldos-iniciales.eliminar',
      descripcion: 'Eliminar saldos iniciales de activos fijos (con la carga abierta y sin meses cerrados)',
    },
    {
      clave: 'activos-fijos.saldos-iniciales.importar',
      descripcion: 'Importar saldos iniciales de activos fijos desde Excel (y bajar la plantilla)',
    },
    {
      clave: 'activos-fijos.saldos-iniciales.exportar',
      descripcion: 'Exportar saldos iniciales de activos fijos a Excel',
    },
    {
      clave: 'activos-fijos.activos.revisar-estimacion',
      descripcion:
        'Revisar la estimación contable de un activo en uso y cambiar la matrícula o el catastro de un edificio',
    },
    {
      clave: 'activos-fijos.mejoras.crear',
      descripcion: 'Registrar mejoras y costos posteriores de los activos en uso',
    },
    { clave: 'activos-fijos.mejoras.anular', descripcion: 'Anular mejoras y costos posteriores de los activos en uso' },
    {
      clave: 'activos-fijos.traslados.crear',
      descripcion: 'Trasladar activos de ubicación o responsable con su boleta (entregar y devolver a la bodega)',
    },
    { clave: 'activos-fijos.traslados.anular', descripcion: 'Anular boletas de traslado' },
    {
      clave: 'activos-fijos.bajas.crear',
      descripcion: 'Dar de baja o vender activos con su acta y su denuncia',
    },
    { clave: 'activos-fijos.bajas.anular', descripcion: 'Anular bajas y ventas de activos' },
    {
      clave: 'activos-fijos.bajas.costo-fiscal-manual',
      descripcion: 'Escribir el costo fiscal de la venta de un bien de control, con su motivo (queda en la auditoría)',
    },
    {
      clave: 'activos-fijos.divisiones.crear',
      descripcion: 'Dividir activos con cantidad y separarlos en unidades (a mano)',
    },
    { clave: 'activos-fijos.divisiones.anular', descripcion: 'Anular divisiones de activos' },
    {
      clave: 'activos-fijos.reportes.ver',
      descripcion:
        'Ver e imprimir los reportes de activos fijos: registro, depreciación, cuadro fiscal y contable, movimientos, existencias, bodega y responsiva',
    },
    { clave: 'activos-fijos.reportes.exportar', descripcion: 'Exportar a Excel los reportes de activos fijos' },
    { clave: 'activos-fijos.inventarios.ver', descripcion: 'Ver los inventarios físicos y lo que proponen' },
    { clave: 'activos-fijos.inventarios.crear', descripcion: 'Abrir inventarios físicos de activos' },
    { clave: 'activos-fijos.inventarios.contar', descripcion: 'Contar activos y anotar sobrantes en un inventario' },
    { clave: 'activos-fijos.inventarios.cerrar', descripcion: 'Cerrar inventarios físicos y ver sus propuestas' },
    { clave: 'activos-fijos.inventarios.anular', descripcion: 'Anular inventarios físicos en curso' },
    // generador: permisos
  ],
  configuracion: conEtiquetas(configuracionDeActivosFijos, ETIQUETAS_DE_ACTIVOS_FIJOS),
  rutas: rutasDelModulo([
    rutasDeClases(),
    rutasDeActivos(),
    rutasDeBandeja(),
    rutasDeCostos(),
    rutasDeDepreciacion(),
    rutasDeSaldosIniciales(),
    rutasDeMejoras(),
    rutasDeTraslados(),
    rutasDeBajas(),
    rutasDeDivisiones(),
    rutasDeReportes(),
    respuestasAContabilidadComponidas(),
    rutasDeInventarios(),
    rutasDeOrigen(),
    ordenesDeActivosFijos(),
    // generador: rutas
  ]),
};
