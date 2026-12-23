import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DiasDeCuadrillaControlador } from './dias-de-cuadrilla.controlador.js';
import { esquemaConsultaDeLaPantalla, esquemaDia } from './dias-de-cuadrilla.esquemas-http.js';

const RUTA = '/planilla/dias-de-cuadrilla';
const etiquetas = ['Planilla'];

export function rutasDiasDeCuadrilla(controlador: DiasDeCuadrillaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'planilla.dias-de-cuadrilla.crear' });
    app.get(`${RUTA}/pantalla`, {
      schema: { tags: etiquetas, querystring: esquemaConsultaDeLaPantalla },
      preHandler,
      handler: controlador.pantalla,
    });
    app.post(RUTA, { schema: { tags: etiquetas, body: esquemaDia }, preHandler, handler: controlador.guardar });
  };
}
