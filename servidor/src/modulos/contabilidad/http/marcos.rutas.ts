import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { MarcosControlador } from './marcos.controlador.js';
import { esquemaMarco, esquemaParamsDeMarco } from './marcos.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/marcos';

export function rutasMarcos(controlador: MarcosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'contabilidad.inicio.ver' }),
      handler: controlador.listar,
    });
    app.put(`${RUTA}/:ejercicio`, {
      schema: { tags: etiquetas, params: esquemaParamsDeMarco, body: esquemaMarco },
      preHandler: proteger({ permiso: 'contabilidad.inicio.editar' }),
      handler: controlador.cambiar,
    });
  };
}
