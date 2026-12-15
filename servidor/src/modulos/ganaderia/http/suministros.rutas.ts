import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { SuministrosControlador } from './suministros.controlador.js';
import {
  esquemaAnulacionDeSuministro,
  esquemaFiltroDeSuministros,
  esquemaParamsLoteConSuministros,
  esquemaParamsSuministro,
  esquemaSuministro,
} from './suministros.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/suministros';
const conId = { tags: etiquetas, params: esquemaParamsSuministro };

/** Ver es `.ver`; dar alimento a un lote es `.crear`; anular (con su salida de bodega) es `.anular`. */
export function rutasSuministros(controlador: SuministrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.suministros.ver' });
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltroDeSuministros },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:suministroId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.post('/ganaderia/lotes/:loteId/suministros', {
      schema: { tags: etiquetas, params: esquemaParamsLoteConSuministros, body: esquemaSuministro },
      preHandler: proteger({ permiso: 'ganaderia.suministros.crear' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:suministroId/anulacion`, {
      schema: { ...conId, body: esquemaAnulacionDeSuministro },
      preHandler: proteger({ permiso: 'ganaderia.suministros.anular' }),
      handler: controlador.anular,
    });
  };
}
