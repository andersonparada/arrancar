import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ProductosDeCultivoControlador } from './productos-de-cultivo.controlador.js';
import { esquemaProductosDeCultivo } from './productos-de-cultivo.esquemas-http.js';
import { esquemaParamsDeCultivo } from './variedades.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/cultivos/:cultivoId/productos';

/** Los productos son parte del catálogo de cultivos y usan sus permisos. */
export function rutasProductosDeCultivo(controlador: ProductosDeCultivoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, params: esquemaParamsDeCultivo },
      preHandler: proteger({ permiso: 'cultivos.cultivos.ver' }),
      handler: controlador.listar,
    });
    app.put(RUTA, {
      schema: { tags: etiquetas, params: esquemaParamsDeCultivo, body: esquemaProductosDeCultivo },
      preHandler: proteger({ permiso: 'cultivos.cultivos.editar' }),
      handler: controlador.guardar,
    });
  };
}
