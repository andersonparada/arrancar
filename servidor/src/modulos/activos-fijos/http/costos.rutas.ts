import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsActivo } from './activos.esquemas-http.js';
import type { CostosControlador } from './costos.controlador.js';
import {
  esquemaAnulacionDeCosto,
  esquemaConceptoDeCosto,
  esquemaCostoManual,
  esquemaPropuestaDeCosto,
  esquemaParamsCosto,
  esquemaReclasificacionDeCosto,
} from './costos.esquemas-http.js';

const etiquetas = ['Activos fijos'];

/** Los costos de un activo: verlos con `activos.ver`, sumar uno a mano con `costos.crear` y anular con `costos.anular`. */
export function rutasCostos(controlador: CostosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/activos-fijos/activos/:activoId/costos', {
      schema: { tags: etiquetas, params: esquemaParamsActivo },
      preHandler: proteger({ permiso: 'activos-fijos.activos.ver' }),
      handler: controlador.listar,
    });
    app.post('/activos-fijos/activos/:activoId/costos', {
      schema: { tags: etiquetas, params: esquemaParamsActivo, body: esquemaCostoManual },
      preHandler: proteger({ permiso: 'activos-fijos.costos.crear' }),
      handler: controlador.registrarManual,
    });
    rutasDeConceptos(app, controlador);
    app.post('/activos-fijos/costos/:costoId/anular', {
      schema: { tags: etiquetas, params: esquemaParamsCosto, body: esquemaAnulacionDeCosto },
      preHandler: proteger({ permiso: 'activos-fijos.costos.anular' }),
      handler: controlador.anular,
    });
    app.post('/activos-fijos/costos/:costoId/reclasificar', {
      schema: { tags: etiquetas, params: esquemaParamsCosto, body: esquemaReclasificacionDeCosto },
      preHandler: proteger({ permiso: 'activos-fijos.costos.reclasificar' }),
      handler: controlador.reclasificar,
    });
  };
}

/** CT-ORI-g: lo que pide un costo manual y el concepto que le falta a un bien de control. */
function rutasDeConceptos(app: Parameters<FastifyPluginAsyncZod>[0], controlador: CostosControlador): void {
  app.get('/activos-fijos/activos/:activoId/costos/propuesta', {
    schema: { tags: etiquetas, params: esquemaParamsActivo, querystring: esquemaPropuestaDeCosto },
    preHandler: proteger({ permiso: 'activos-fijos.costos.crear' }),
    handler: controlador.proponer,
  });
  app.post('/activos-fijos/costos/:costoId/concepto-de-gasto', {
    schema: { tags: etiquetas, params: esquemaParamsCosto, body: esquemaConceptoDeCosto },
    preHandler: proteger({ permiso: 'activos-fijos.costos.crear' }),
    handler: controlador.completarConcepto,
  });
}
