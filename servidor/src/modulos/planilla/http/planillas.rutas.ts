import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { NovedadesControlador } from './novedades.controlador.js';
import {
  esquemaConsultaDeNovedades,
  esquemaJustificacion,
  esquemaLoteDeCampo,
  esquemaLoteDeNovedades,
  esquemaParamsNovedad,
} from './novedades.esquemas-http.js';
import type { PlanillasControlador } from './planillas.controlador.js';
import {
  esquemaConsultaDePlanillas,
  esquemaConsultaDeSugerencia,
  esquemaFechaDePago,
  esquemaParamsPlanilla,
  esquemaPlanilla,
} from './planillas.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/planillas';
const RUTA_DE_NOVEDADES = '/planilla/novedades';
const conId = { tags: etiquetas, params: esquemaParamsPlanilla };

/** Las planillas: lista, sugerencia del siguiente período y ficha. */
function consultasDePlanillas(app: Aplicacion, controlador: PlanillasControlador) {
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDePlanillas },
    preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
    handler: controlador.listar,
  });
  app.get(`${RUTA}/sugerencia`, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDeSugerencia },
    preHandler: proteger({ permiso: 'planilla.planillas.crear' }),
    handler: controlador.sugerir,
  });
  app.get(`${RUTA}/:planillaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
    handler: controlador.obtener,
  });
}

/** Crear una planilla y descartar un borrador. */
function rutasDePlanillas(app: Aplicacion, controlador: PlanillasControlador) {
  consultasDePlanillas(app, controlador);
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaPlanilla },
    preHandler: proteger({ permiso: 'planilla.planillas.crear' }),
    handler: controlador.crear,
  });
  app.post(`${RUTA}/finiquito`, {
    schema: { tags: etiquetas, body: esquemaPlanilla },
    preHandler: proteger({ permiso: 'planilla.planillas.crear' }),
    handler: controlador.crearFiniquito,
  });
  app.put(`${RUTA}/:planillaId/fecha-de-pago`, {
    schema: { ...conId, body: esquemaFechaDePago },
    preHandler: proteger({ permiso: 'planilla.planillas.crear' }),
    handler: controlador.cambiarFechaDePago,
  });
  app.delete(`${RUTA}/:planillaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.planillas.anular' }),
    handler: controlador.descartar,
  });
}

/** Las novedades de una planilla en borrador (grilla) y las del celular del campo (sin planilla). */
function rutasDeNovedades(app: Aplicacion, controlador: NovedadesControlador) {
  const ver = proteger({ permiso: 'planilla.novedades.ver' });
  const crear = proteger({ permiso: 'planilla.novedades.crear' });

  app.get(RUTA_DE_NOVEDADES, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDeNovedades },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:planillaId/novedades`, { schema: conId, preHandler: ver, handler: controlador.listarDeLaPlanilla });
  app.post(`${RUTA}/:planillaId/novedades`, {
    schema: { ...conId, body: esquemaLoteDeNovedades },
    preHandler: proteger({ permiso: 'planilla.planillas.calcular' }),
    handler: controlador.registrarEnLaPlanilla,
  });
  app.post(`${RUTA_DE_NOVEDADES}/campo`, {
    schema: { tags: etiquetas, body: esquemaLoteDeCampo },
    preHandler: crear,
    handler: controlador.registrarDeCampo,
  });
}

/** Lo que se hace sobre una novedad ya anotada. */
function rutasDeUnaNovedad(app: Aplicacion, controlador: NovedadesControlador) {
  const crear = proteger({ permiso: 'planilla.novedades.crear' });

  app.post(`${RUTA_DE_NOVEDADES}/:novedadId/justificar`, {
    schema: { tags: etiquetas, params: esquemaParamsNovedad, body: esquemaJustificacion },
    preHandler: crear,
    handler: controlador.justificar,
  });
  app.post(`${RUTA_DE_NOVEDADES}/:novedadId/anular`, {
    schema: { tags: etiquetas, params: esquemaParamsNovedad },
    preHandler: crear,
    handler: controlador.anular,
  });
}

export function rutasDePlanillasYNovedades(
  planillas: PlanillasControlador,
  novedades: NovedadesControlador,
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDePlanillas(app, planillas);
    rutasDeNovedades(app, novedades);
    rutasDeUnaNovedad(app, novedades);
  };
}
