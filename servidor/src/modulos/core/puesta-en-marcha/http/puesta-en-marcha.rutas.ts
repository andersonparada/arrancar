import type { FastifyInstance } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../compartido/http/guardias.js';
import { respuestaDeLimiteExcedido } from '../../compartido/http/limite-de-solicitudes.js';
import type { PuestaEnMarchaControlador } from './puesta-en-marcha.controlador.js';
import { esquemaAvanceDePuestaEnMarcha } from './puesta-en-marcha.esquemas-http.js';

/** Constante de seguridad, no configurable: Inicio pide el avance cada vez que se abre. */
const SOLICITUDES_POR_MINUTO = 30;

/** Limita por usuario de la sesión. Va después de la cadena de guardias, que da a conocer al usuario. */
function limitarSolicitudes(app: FastifyInstance) {
  return app.rateLimit({
    max: SOLICITUDES_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `puesta-en-marcha:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: respuestaDeLimiteExcedido,
  });
}

/**
 * Avance de la guía «Primeros pasos». Sin permiso propio (solo sesión y empresa activa): devuelve únicamente los
 * pasos cuyos permisos tiene el usuario.
 */
export function rutasDePuestaEnMarcha(controlador: PuestaEnMarchaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/puesta-en-marcha', {
      schema: { tags: ['Ayuda'], response: { 200: esquemaAvanceDePuestaEnMarcha } },
      preHandler: [proteger(), limitarSolicitudes(app)],
      handler: controlador.avance,
    });
  };
}
