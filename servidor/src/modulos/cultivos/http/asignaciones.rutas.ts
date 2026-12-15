import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AsignacionesControlador } from './asignaciones.controlador.js';
import {
  esquemaAnulacionDeAsignacion,
  esquemaAsignacion,
  esquemaFiltrosDeAsignaciones,
  esquemaFiltrosPorAsignar,
  esquemaParamsAsignacion,
  esquemaRentaEnEspecie,
} from './asignaciones.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/asignaciones';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: Aplicacion, controlador: AsignacionesControlador) {
  const ver = proteger({ permiso: 'cultivos.asignaciones.ver' });
  app.get('/cultivos/por-asignar', {
    schema: { tags: etiquetas, querystring: esquemaFiltrosPorAsignar },
    preHandler: ver,
    handler: controlador.porAsignar,
  });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeAsignaciones },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:asignacionId`, {
    schema: { tags: etiquetas, params: esquemaParamsAsignacion },
    preHandler: ver,
    handler: controlador.obtener,
  });
}

/**
 * La bandeja y las asignaciones son dinero: además del permiso de cada ruta, el caso de uso exige `costos.ver` y, para
 * asignar, el `.ver` del módulo dueño del origen (S-2, porque `proteger` admite un solo permiso).
 */
export function rutasAsignaciones(controlador: AsignacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaAsignacion },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.crear' }),
      handler: controlador.asignar,
    });
    app.post(`${RUTA}/renta-en-especie`, {
      schema: { tags: etiquetas, body: esquemaRentaEnEspecie },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.crear' }),
      handler: controlador.registrarRenta,
    });
    app.post(`${RUTA}/:asignacionId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsAsignacion, body: esquemaAnulacionDeAsignacion },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.anular' }),
      handler: controlador.anular,
    });
  };
}
