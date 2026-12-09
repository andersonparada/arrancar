import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DatosPatronalesControlador } from './datos-patronales.controlador.js';
import { esquemaDatosPatronales } from './datos-patronales.esquemas-http.js';

const etiquetas = ['Planilla'];
const RUTA = '/planilla/datos-patronales';

export function rutasDeDatosPatronales(controlador: DatosPatronalesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'planilla.datos-patronales.ver' }),
      handler: controlador.obtener,
    });
    app.put(RUTA, {
      schema: { tags: etiquetas, body: esquemaDatosPatronales },
      preHandler: proteger({ permiso: 'planilla.datos-patronales.editar' }),
      handler: controlador.guardar,
    });
  };
}
