import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { respuestaDeLlavesDeEnlace } from './composicion/llaves-de-enlace.js';
import { rutasDeCorrecciones } from './composicion/correcciones.js';
import { rutasDeCostos } from './composicion/costos.js';
import { rutasDeOrdenes } from './composicion/ordenes.js';
import { rutasDePreguntaDeCostos } from './composicion/pregunta-de-costos.js';
import { rutasDeRecetas } from './composicion/recetas.js';
import { rutasDeLosReportesDeProduccion } from './composicion/reportes.js';
import { atenderLosConsumosEnProceso } from './composicion/consumos-en-proceso.js';
import { atenderVentas } from './composicion/ventas.js';
import { configuracionDeProduccion } from './configuracion.js';
import { impedimentoDeCostos } from './infraestructura/impedimentos-al-desactivar.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { RECURSOS_SENSIBLES_DE_PRODUCCION } from './recursos-sensibles.js';
// generador: importaciones

/** Recetas y lotes: lo que se hace aquí con sus ingredientes y su costo Ver `docs/modulos/produccion.md`. */
export const moduloProduccion: DefinicionModulo = {
  clave: 'produccion',
  nombre: 'Recetas y producción',
  descripcion: 'Recetas y lotes: lo que se hace aquí con sus ingredientes y su costo',
  dependeDe: ['inventarios'],
  impedimentosAlDesactivar: { produccion: impedimentoDeCostos },
  permisosDeSoporte,
  recursosSensibles: RECURSOS_SENSIBLES_DE_PRODUCCION,
  permisos: [
    { clave: 'produccion.recetas.ver', descripcion: 'Ver las recetas' },
    { clave: 'produccion.recetas.crear', descripcion: 'Registrar recetas' },
    { clave: 'produccion.recetas.editar', descripcion: 'Cambiar, inactivar y reactivar recetas' },
    { clave: 'produccion.recetas.publicar', descripcion: 'Poner en uso una receta desde una fecha' },
    { clave: 'produccion.recetas.eliminar', descripcion: 'Eliminar recetas que nunca se usaron' },
    { clave: 'produccion.recetas.exportar', descripcion: 'Exportar recetas a Excel' },
    { clave: 'produccion.ordenes.ver', descripcion: 'Ver los lotes hechos' },
    { clave: 'produccion.ordenes.crear', descripcion: 'Anotar lotes hechos' },
    { clave: 'produccion.ordenes.anular', descripcion: 'Anular lotes' },
    { clave: 'produccion.costos.ver', descripcion: 'Ver los sueldos, el gas y los costos de lo que se hace aquí' },
    {
      clave: 'produccion.costos.actualizar',
      descripcion:
        'Decidir si los sueldos y el gas entran al costo, y poner al día (o deshacer) los costos de lo que se hace aquí',
    },
    { clave: 'produccion.reportes.ver', descripcion: 'Ver los reportes (los de dinero también piden ver costos)' },
    {
      clave: 'produccion.reportes.exportar',
      descripcion: 'Exportar los reportes a Excel (los de dinero también piden ver costos)',
    },
    { clave: 'produccion.correcciones-de-peso.ver', descripcion: 'Ver las correcciones de peso de los lotes' },
    { clave: 'produccion.correcciones-de-peso.crear', descripcion: 'Pedir que se corrija el peso de un lote' },
    { clave: 'produccion.correcciones-de-peso.aprobar', descripcion: 'Aprobar o rechazar correcciones de peso' },
    {
      clave: 'produccion.correcciones-de-peso.exportar',
      descripcion: 'Llevarse a Excel las correcciones de peso del reporte de ajustes y faltantes',
    },
    // generador: permisos
  ],
  configuracion: conEtiquetas(configuracionDeProduccion, {
    'produccion.correcciones.foto_de_boleta': { avisar: 'Avisar', obligatoria: 'Obligatoria' },
  }),
  rutas: rutasDelModulo([
    rutasDeRecetas(),
    rutasDeOrdenes(),
    rutasDePreguntaDeCostos(),
    rutasDeCostos(),
    respuestaDeLlavesDeEnlace(),
    atenderVentas(),
    rutasDeLosReportesDeProduccion(),
    atenderLosConsumosEnProceso(),
    rutasDeCorrecciones(),
    // generador: rutas
  ]),
};
