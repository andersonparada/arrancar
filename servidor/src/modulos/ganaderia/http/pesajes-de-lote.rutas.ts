import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PesajesDeLoteControlador } from './pesajes-de-lote.controlador.js';
import {
  esquemaParamsLoteConPesajes,
  esquemaParamsPesajeDeLote,
  esquemaPesajeDeLote,
} from './pesajes.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA_DEL_LOTE = '/ganaderia/lotes/:loteId/pesajes';
const RUTA = '/ganaderia/pesajes-de-lote/:pesajeId';
const conLote = { tags: etiquetas, params: esquemaParamsLoteConPesajes };
const conId = { tags: etiquetas, params: esquemaParamsPesajeDeLote };

/** Los pesajes de lote usan los permisos de los pesajes (`ganaderia.pesajes.*`). */
export function rutasPesajesDeLote(controlador: PesajesDeLoteControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA_DEL_LOTE, {
      schema: conLote,
      preHandler: proteger({ permiso: 'ganaderia.pesajes.ver' }),
      handler: controlador.historial,
    });
    app.post(RUTA_DEL_LOTE, {
      schema: { ...conLote, body: esquemaPesajeDeLote },
      preHandler: proteger({ permiso: 'ganaderia.pesajes.crear' }),
      handler: controlador.registrar,
    });
    app.put(RUTA, {
      schema: { ...conId, body: esquemaPesajeDeLote },
      preHandler: proteger({ permiso: 'ganaderia.pesajes.editar' }),
      handler: controlador.editar,
    });
    app.delete(RUTA, {
      schema: conId,
      preHandler: proteger({ permiso: 'ganaderia.pesajes.eliminar' }),
      handler: controlador.eliminar,
    });
  };
}
