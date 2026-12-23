import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PerdidasControlador } from './perdidas.controlador.js';
import {
  esquemaAnulacionDePerdida,
  esquemaDeclaracionDeActa,
  esquemaFiltrosDePerdidas,
  esquemaParamsPerdida,
  esquemaPerdida,
} from './perdidas.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/perdidas';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/**
 * El acta (PDF o foto): el primer documento se sube con `perdidas.crear` si no cambia la contabilidad; declarar un acta
 * después o reemplazar, con `perdidas.anular`; y se abre con `ver`. Cada subida con su límite por minuto. No hay ruta
 * para quitarla (CU-P25).
 */
function rutasDelActa(app: Aplicacion, controlador: PerdidasControlador) {
  const ruta = `${RUTA}/:perdidaId/acta`;
  const conId = { tags: etiquetas, params: esquemaParamsPerdida };
  const subida = { ...conId, querystring: esquemaDeclaracionDeActa, consumes: ['multipart/form-data'] };
  app.post(ruta, {
    schema: subida,
    preHandler: [proteger({ permiso: 'cultivos.perdidas.crear' }), limitarSubidas(app)],
    handler: controlador.adjuntarPrimeraActa,
  });
  app.post(`${ruta}-posterior`, {
    schema: subida,
    preHandler: [proteger({ permiso: 'cultivos.perdidas.anular' }), limitarSubidas(app)],
    handler: controlador.subirActa,
  });
  app.get(ruta, {
    schema: conId,
    preHandler: proteger({ permiso: 'cultivos.perdidas.ver' }),
    handler: controlador.abrirActa,
  });
}

/** Las pérdidas del cultivo en pie: dan de baja parte del costo del ciclo a gasto. */
export function rutasPerdidas(controlador: PerdidasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDePerdidas },
      preHandler: proteger({ permiso: 'cultivos.perdidas.ver' }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:perdidaId`, {
      schema: { tags: etiquetas, params: esquemaParamsPerdida },
      preHandler: proteger({ permiso: 'cultivos.perdidas.ver' }),
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaPerdida },
      preHandler: proteger({ permiso: 'cultivos.perdidas.crear' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:perdidaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsPerdida, body: esquemaAnulacionDePerdida },
      preHandler: proteger({ permiso: 'cultivos.perdidas.anular' }),
      handler: controlador.anular,
    });
    rutasDelActa(app, controlador);
  };
}
