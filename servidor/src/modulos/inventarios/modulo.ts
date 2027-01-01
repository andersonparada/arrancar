import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_INVENTARIOS } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { configuracionDeInventarios } from './configuracion.js';
import { rutasDeUnidades } from './composicion/unidades.js';
import { rutasDeCategorias } from './composicion/categorias.js';
import { rutasDeArticulos } from './composicion/articulos.js';
import { rutasDeBodegas } from './composicion/bodegas.js';
import { rutasDeAccesosABodegas } from './composicion/accesos-a-bodegas.js';
import { rutasDeMovimientos } from './composicion/movimientos.js';
import { rutasDeRecepciones } from './composicion/recepciones.js';
import { rutasDeCostosAdicionales } from './composicion/costos-adicionales.js';
import { rutasDeTraslados } from './composicion/traslados.js';
import { rutasDeSaldosIniciales } from './composicion/saldos-iniciales.js';
import { rutasDeCierres } from './composicion/cierres.js';
import { rutasDeAjustes } from './composicion/ajustes.js';
import { rutasDeSoporteYFactura } from './composicion/soporte-y-factura.js';
import { rutasDeMermas } from './composicion/mermas.js';
import { rutasDeConteos } from './composicion/conteos.js';
import { rutasDeDevolucionesDeObra } from './composicion/devoluciones-de-obra.js';
import { rutasDeSalidasEspeciales } from './composicion/salidas-especiales.js';
import { rutasDeDeterioros } from './composicion/deterioros.js';
import { permisosDeMetodoDeCosteo } from './permisos-de-metodo-de-costeo.js';
import { permisosDeAjustes } from './permisos-de-ajustes.js';
import { permisosDeMermas } from './permisos-de-mermas.js';
import { permisosDeConteos } from './permisos-de-conteos.js';
import { permisosDeDeterioros } from './permisos-de-deterioros.js';
import { permisosDeSalidasEspeciales } from './permisos-de-salidas-especiales.js';
import { permisosDeDevolucionesDeObra } from './permisos-de-devoluciones-de-obra.js';
import { permisosDeAutorizacionesDelLibro } from './permisos-de-autorizaciones-del-libro.js';
import { permisosDeReportes } from './permisos-de-reportes.js';
import { permisosDeRecepciones } from './permisos-de-recepciones.js';
import { rutasDeReportesDeInventarios } from './composicion/reportes.js';
import { ALCANCE_DE_BODEGAS } from './infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import { rutasDeAutorizacionesDelLibro } from './composicion/autorizaciones-del-libro.js';
import { atenderOrdenesDeProduccion } from './composicion/produccion.js';
import { atenderPerdidasDeProduccion } from './composicion/perdidas-de-produccion.js';
import { atenderOrdenesParaOtrosModulos } from './composicion/otros-modulos.js';
import { atenderOrdenesDeVenta } from './composicion/ventas.js';
import { atenderPreguntasDeContabilidad } from './composicion/contabilidad.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { valoresDeSesionDeAjustes } from './composicion/sesion.js';
import { rutasDeEntradasPorFacturar } from './composicion/entradas-por-facturar.js';
import { rutasDeLigas } from './composicion/ligas.js';
import { impedimentoPorFacturar } from './infraestructura/impedimentos-al-desactivar.js';
import { permisosDeEntradasPorFacturar, recursosSensiblesPorFacturar } from './permisos-de-entradas-por-facturar.js';
import { atenderOrdenesPorFacturar } from './composicion/ordenes-por-facturar.js';
import { atenderOrdenesDeLigas } from './composicion/ordenes-de-ligas.js';
// generador: importaciones

/** Existencias, kardex y costeo de la mercadería, materias primas y suministros de la empresa Ver `docs/modulos/inventarios.md`. */
export const moduloInventarios: DefinicionModulo = {
  clave: 'inventarios',
  nombre: 'Inventarios',
  descripcion: 'Existencias, kardex y costeo de la mercadería, materias primas y suministros de la empresa',
  dependeDe: [],
  usaTablasDe: ['libro-de-compras', 'terceros'],
  impedimentosAlDesactivar: { 'libro-de-compras': impedimentoPorFacturar, terceros: impedimentoPorFacturar },
  recursosSensibles: recursosSensiblesPorFacturar,
  permisosDeSoporte,
  permisos: [
    { clave: 'inventarios.unidades.ver', descripcion: 'Ver unidades de medida' },
    { clave: 'inventarios.unidades.crear', descripcion: 'Registrar unidades de medida' },
    { clave: 'inventarios.unidades.editar', descripcion: 'Editar, inactivar y reactivar unidades de medida' },
    { clave: 'inventarios.unidades.importar', descripcion: 'Importar unidades de medida desde Excel' },
    { clave: 'inventarios.unidades.exportar', descripcion: 'Exportar unidades de medida a Excel' },
    {
      clave: 'inventarios.unidades.eliminar',
      descripcion: 'Eliminar unidades de medida que no se usan',
    },
    { clave: 'inventarios.categorias.ver', descripcion: 'Ver categorías' },
    { clave: 'inventarios.categorias.crear', descripcion: 'Registrar categorías' },
    { clave: 'inventarios.categorias.editar', descripcion: 'Editar, inactivar y reactivar categorías' },
    { clave: 'inventarios.categorias.importar', descripcion: 'Importar categorías desde Excel' },
    { clave: 'inventarios.categorias.exportar', descripcion: 'Exportar categorías a Excel' },
    {
      clave: 'inventarios.categorias.eliminar',
      descripcion: 'Eliminar categorías que no se usan',
    },
    { clave: 'inventarios.articulos.ver', descripcion: 'Ver artículos' },
    { clave: 'inventarios.articulos.crear', descripcion: 'Registrar artículos' },
    { clave: 'inventarios.articulos.editar', descripcion: 'Editar, inactivar y reactivar artículos' },
    { clave: 'inventarios.articulos.importar', descripcion: 'Importar artículos desde Excel' },
    { clave: 'inventarios.articulos.exportar', descripcion: 'Exportar artículos a Excel' },
    {
      clave: 'inventarios.articulos.eliminar',
      descripcion: 'Eliminar artículos que no se usan',
    },
    { clave: 'inventarios.bodegas.ver', descripcion: 'Ver las bodegas que se le asignaron' },
    { clave: 'inventarios.bodegas.ver-todas', descripcion: 'Ver y usar todas las bodegas de la empresa' },
    { clave: 'inventarios.bodegas.crear', descripcion: 'Registrar bodegas' },
    { clave: 'inventarios.bodegas.editar', descripcion: 'Editar, inactivar y reactivar bodegas' },
    { clave: 'inventarios.bodegas.eliminar', descripcion: 'Eliminar bodegas que no se usan' },
    {
      clave: 'inventarios.bodegas.asignar',
      descripcion: 'Dar y quitar a los usuarios el acceso a las bodegas (ve todas en esa ventana)',
    },
    { clave: 'inventarios.bodegas.importar', descripcion: 'Importar bodegas desde Excel' },
    { clave: 'inventarios.bodegas.exportar', descripcion: 'Exportar bodegas a Excel' },
    {
      clave: 'inventarios.existencias.ver',
      descripcion: 'Ver las existencias, el kardex y los documentos de las bodegas que tiene',
    },
    {
      clave: 'inventarios.costos.ver',
      descripcion: 'Ver los costos y valores del inventario (sin este permiso solo ve cantidades)',
    },
    ...permisosDeMetodoDeCosteo,
    { clave: 'inventarios.entradas.crear', descripcion: 'Registrar entradas manuales de mercadería' },
    { clave: 'inventarios.entradas.anular', descripcion: 'Anular entradas manuales de mercadería' },
    { clave: 'inventarios.salidas.crear', descripcion: 'Registrar salidas de mercadería por consumo' },
    { clave: 'inventarios.salidas.anular', descripcion: 'Anular salidas de mercadería por consumo' },
    ...permisosDeRecepciones,
    ...permisosDeEntradasPorFacturar,
    { clave: 'inventarios.traslados.crear', descripcion: 'Trasladar mercadería entre bodegas de la empresa' },
    {
      clave: 'inventarios.traslados.recibir',
      descripcion: 'Recibir en la bodega de destino los traslados que van en tránsito',
    },
    { clave: 'inventarios.traslados.anular', descripcion: 'Anular traslados entre bodegas' },
    {
      clave: 'inventarios.saldos-iniciales.ver',
      descripcion: 'Ver los saldos iniciales de inventario (con sus costos)',
    },
    { clave: 'inventarios.saldos-iniciales.crear', descripcion: 'Cargar saldos iniciales de inventario' },
    {
      clave: 'inventarios.saldos-iniciales.editar',
      descripcion: 'Corregir saldos iniciales de inventario con la carga inicial abierta',
    },
    {
      clave: 'inventarios.saldos-iniciales.eliminar',
      descripcion: 'Eliminar saldos iniciales de inventario con la carga inicial abierta',
    },
    {
      clave: 'inventarios.saldos-iniciales.importar',
      descripcion: 'Importar saldos iniciales de inventario desde Excel (también baja la plantilla)',
    },
    { clave: 'inventarios.saldos-iniciales.exportar', descripcion: 'Exportar saldos iniciales de inventario a Excel' },
    {
      clave: 'inventarios.cierres.ver',
      descripcion: 'Ver los cierres mensuales del inventario y sus existencias valuadas',
    },
    {
      clave: 'inventarios.cierres.cerrar',
      descripcion: 'Cerrar un mes del inventario: congela sus existencias valuadas (exige ver todas las bodegas)',
    },
    {
      clave: 'inventarios.cierres.reabrir',
      descripcion: 'Reabrir el último mes cerrado del inventario, con su motivo (exige ver todas las bodegas)',
    },
    ...permisosDeSalidasEspeciales,
    ...permisosDeAjustes,
    ...permisosDeConteos,
    ...permisosDeMermas,
    ...permisosDeDeterioros,
    ...permisosDeDevolucionesDeObra,
    ...permisosDeReportes,
    ...permisosDeAutorizacionesDelLibro,
    // generador: permisos
  ],
  recursosConAlcance: [
    {
      clave: 'inventarios.bodegas',
      descripcion: 'Bodegas',
      permisoVerTodos: 'inventarios.bodegas.ver-todas',
      permisoAsignar: 'inventarios.bodegas.asignar',
      alcance: ALCANCE_DE_BODEGAS,
    },
  ],
  valoresDeSesion: valoresDeSesionDeAjustes,
  configuracion: conEtiquetas(configuracionDeInventarios, ETIQUETAS_DE_INVENTARIOS),
  rutas: rutasDelModulo([
    rutasDeUnidades(),
    rutasDeCategorias(),
    rutasDeArticulos(),
    rutasDeBodegas(),
    rutasDeAccesosABodegas(),
    rutasDeMovimientos(),
    rutasDeRecepciones(),
    rutasDeEntradasPorFacturar(),
    rutasDeLigas(),
    rutasDeCostosAdicionales(),
    rutasDeTraslados(),
    rutasDeSaldosIniciales(),
    rutasDeCierres(),
    rutasDeSalidasEspeciales(),
    rutasDeDevolucionesDeObra(),
    rutasDeAjustes(),
    rutasDeSoporteYFactura(),
    rutasDeConteos(),
    rutasDeMermas(),
    rutasDeDeterioros(),
    rutasDeReportesDeInventarios(),
    rutasDeAutorizacionesDelLibro(),
    atenderPreguntasDeContabilidad(),
    atenderOrdenesDeVenta(),
    atenderOrdenesPorFacturar(),
    atenderOrdenesDeLigas(),
    atenderOrdenesParaOtrosModulos(),
    atenderOrdenesDeProduccion(),
    atenderPerdidasDeProduccion(),
    // generador: rutas
  ]),
};
