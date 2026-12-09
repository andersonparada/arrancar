import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ProductosDeCultivoControlador } from './productos-de-cultivo.controlador.js';
import { esquemaProductosDeCultivo } from './productos-de-cultivo.esquemas-http.js';
import { esquemaParamsDeCultivo } from './variedades.esquemas-http.js';

const etiquetas = ['Cultivos'];
const EN_EXCEL = {
  ruta: '/cultivos/productos-de-cultivo',
  archivo: 'productos-de-cultivo',
  permisos: { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' },
};
const RUTA = '/cultivos/cultivos/:cultivoId/productos';

/** Los productos son parte del catálogo de cultivos y usan sus permisos. */
export function rutasProductosDeCultivo(
  controlador: ProductosDeCultivoControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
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
