import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ConceptosControlador } from './conceptos.controlador.js';
import { esquemaAjusteDeAfectaciones, esquemaConcepto, esquemaParamsConcepto } from './conceptos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/conceptos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'conceptos',
  permisos: { importar: 'planilla.conceptos.importar', exportar: 'planilla.conceptos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsConcepto };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: ConceptosControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaConcepto },
    preHandler: proteger({ permiso: 'planilla.conceptos.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:conceptoId`, {
    schema: { ...conId, body: esquemaConcepto },
    preHandler: proteger({ permiso: 'planilla.conceptos.editar' }),
    handler: controlador.editar,
  });
  app.put(`${RUTA}/:conceptoId/afectaciones`, {
    schema: { ...conId, body: esquemaAjusteDeAfectaciones },
    preHandler: proteger({ permiso: 'planilla.conceptos.ajustar-afectaciones' }),
    handler: controlador.ajustarAfectaciones,
  });
  app.delete(`${RUTA}/:conceptoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.conceptos.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasConceptos(
  controlador: ConceptosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.conceptos.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:conceptoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
