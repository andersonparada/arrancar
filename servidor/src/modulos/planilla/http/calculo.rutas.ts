import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CalculoControlador } from './calculo.controlador.js';
import {
  esquemaAjusteDeLinea,
  esquemaAnulacion,
  esquemaAprobacion,
  esquemaComplementaria,
  esquemaParamsLinea,
  esquemaParamsPlanilla,
} from './planillas.esquemas-http.js';

const etiquetas = ['Planilla'];
const RUTA = '/planilla/planillas/:planillaId';
const conId = { tags: etiquetas, params: esquemaParamsPlanilla };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Calcular, devolver a borrador y consultar recibos y cambios. */
function rutasDelCalculo(app: Aplicacion, controlador: CalculoControlador) {
  const calcular = proteger({ permiso: 'planilla.planillas.calcular' });
  const ver = proteger({ permiso: 'planilla.planillas.ver' });
  app.post(`${RUTA}/calcular`, { schema: conId, preHandler: calcular, handler: controlador.calcular });
  app.post(`${RUTA}/volver-a-borrador`, {
    schema: conId,
    preHandler: calcular,
    handler: controlador.volverABorrador,
  });
  app.get(`${RUTA}/recibos`, { schema: conId, preHandler: ver, handler: controlador.recibos });
  app.get(`${RUTA}/computos-de-finiquito`, { schema: conId, preHandler: ver, handler: controlador.computos });
  app.get(`${RUTA}/cambios-desde-la-ultima`, { schema: conId, preHandler: ver, handler: controlador.cambios });
  app.patch(`${RUTA}/recibos/:reciboId/lineas/:lineaId`, {
    schema: { tags: etiquetas, params: esquemaParamsLinea, body: esquemaAjusteDeLinea },
    preHandler: proteger({ permiso: 'planilla.planillas.ajustar-linea' }),
    handler: controlador.ajustarLinea,
  });
}

/** Aprobar, anular y crear la complementaria. */
function rutasDeLosCambiosDeEstado(app: Aplicacion, controlador: CalculoControlador) {
  app.post(`${RUTA}/aprobar`, {
    schema: { ...conId, body: esquemaAprobacion },
    preHandler: proteger({ permiso: 'planilla.planillas.aprobar' }),
    handler: controlador.aprobar,
  });
  app.post(`${RUTA}/anular`, {
    schema: { ...conId, body: esquemaAnulacion },
    preHandler: proteger({ permiso: 'planilla.planillas.anular' }),
    handler: controlador.anular,
  });
  app.post(`${RUTA}/complementaria`, {
    schema: { ...conId, body: esquemaComplementaria },
    preHandler: proteger({ permiso: 'planilla.planillas.crear' }),
    handler: controlador.complementaria,
  });
}

/** Cada ruta exige el permiso de su acción. */
export function rutasDeCalculo(controlador: CalculoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDelCalculo(app, controlador);
    rutasDeLosCambiosDeEstado(app, controlador);
  };
}
