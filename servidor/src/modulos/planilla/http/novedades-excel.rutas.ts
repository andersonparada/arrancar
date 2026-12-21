import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

const EN_EXCEL = {
  ruta: '/planilla/novedades',
  archivo: 'novedades-de-aguinaldo-y-bono-14',
  permisos: { importar: 'planilla.novedades.importar', exportar: 'planilla.novedades.exportar' },
};

async function exigirVerMontos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS)) {
    throw new AccesoDenegado('Para llevar los pagos de aguinaldo y Bono 14 a Excel o traerlos necesita ver montos.');
  }
}

/**
 * Exportar, bajar la plantilla e importar los pagos de aguinaldo y de Bono 14: cada ruta pide su permiso y, además,
 * ver montos (la guardia va al final de la cadena, así que sin sesión o sin el permiso del recurso sigue siendo 401 o 403).
 */
export function rutasDeNovedadesEnExcel(intercambio: OpcionesDeIntercambio['intercambio']): FastifyPluginAsyncZod {
  return async (app) => {
    app.addHook('onRoute', (ruta) => {
      ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontos];
    });
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
