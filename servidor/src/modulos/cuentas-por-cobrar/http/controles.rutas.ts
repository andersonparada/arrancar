import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { respuestaDeLimiteExcedido } from '../../core/compartido/http/limite-de-solicitudes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ControlesControlador } from './controles.controlador.js';
import { esquemaControles, type ControlesSolicitados } from './controles.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/controles';

/** Constante de seguridad, no configurable: cada intento verifica la contraseña de otra persona. */
const INTENTOS_DE_AUTORIZAR_POR_MINUTO = 10;

/** Limita, por usuario de la sesión, solo los cambios que traen una contraseña. */
function limitarAutorizaciones(app: FastifyInstance) {
  return app.rateLimit({
    max: INTENTOS_DE_AUTORIZAR_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `controles-de-ventas:${contextoDe(solicitud).usuario.id}`,
    allowList: (solicitud: FastifyRequest) => !(solicitud.body as ControlesSolicitados).segundaPersona,
    errorResponseBuilder: respuestaDeLimiteExcedido,
  });
}

/** Ver y guardar los controles de la empresa, con un solo permiso: `controles.configurar`. */
export function rutasDeControles(controlador: ControlesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const configurar = proteger({ permiso: 'cuentas-por-cobrar.controles.configurar' });
    app.get(RUTA, { schema: { tags }, preHandler: configurar, handler: controlador.obtener });
    app.put(RUTA, {
      schema: { tags, body: esquemaControles },
      preHandler: [configurar, limitarAutorizaciones(app)],
      handler: controlador.guardar,
    });
  };
}
