import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CierresControlador } from './cierres.controlador.js';
import { esquemaCierre, esquemaReaperturaDeCiclo } from './cierres.esquemas-http.js';
import { esquemaParamsCiclo } from './ciclos.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/ciclos/:cicloId';

/** El cierre y la reapertura de los ciclos; cada acción exige su permiso (el detalle del cierre, además `costos.ver`). */
export function rutasCierres(controlador: CierresControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/cierre`, {
      schema: { tags: etiquetas, params: esquemaParamsCiclo },
      preHandler: proteger({ permiso: 'cultivos.ciclos.ver' }),
      handler: controlador.obtener,
    });
    app.post(`${RUTA}/cerrar`, {
      schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaCierre },
      preHandler: proteger({ permiso: 'cultivos.ciclos.cerrar' }),
      handler: controlador.cerrar,
    });
    app.post(`${RUTA}/cierre/propuesta`, {
      schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaCierre },
      preHandler: proteger({ permiso: 'cultivos.ciclos.cerrar', soporte: 'consulta' }),
      handler: controlador.proponer,
    });
    app.post(`${RUTA}/reabrir`, {
      schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaReaperturaDeCiclo },
      preHandler: proteger({ permiso: 'cultivos.ciclos.reabrir' }),
      handler: controlador.reabrir,
    });
  };
}
