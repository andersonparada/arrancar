import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AutorizacionesControlador } from './autorizaciones.controlador.js';
import { esquemaQuienAutoriza, esquemaSolicitarAutorizacion } from './autorizaciones.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];

/** Se pidieron demasiadas autorizaciones en poco tiempo (HTTP 429). */
class DemasiadasAutorizacionesPedidas extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_autorizaciones';

  constructor() {
    super('Pidió demasiadas autorizaciones en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/** Lo que se lee antes de pedirla: la caja de las autorizaciones y quién puede darla. */
function rutasDeConsulta(app: Parameters<FastifyPluginAsyncZod>[0], controlador: AutorizacionesControlador): void {
  app.get('/cuentas-por-cobrar/autorizaciones/caja', {
    schema: { tags: etiquetas },
    preHandler: proteger({ modulo: 'cuentas-por-cobrar' }),
    handler: controlador.caja,
  });
  app.get('/cuentas-por-cobrar/autorizaciones/quien', {
    schema: { tags: etiquetas, querystring: esquemaQuienAutoriza },
    preHandler: proteger({ modulo: 'cuentas-por-cobrar' }),
    handler: controlador.quien,
  });
}

/**
 * Pedir la autorización de otra persona (§4.8): basta la sesión, la empresa y el módulo; quien debe tener el permiso es
 * quien autoriza, y eso lo comprueba el caso de uso. Además del límite por usuario y caja (que cuenta los fallos de la
 * credencial), cada usuario tiene un tope de solicitudes por minuto.
 */
export function rutasAutorizaciones(controlador: AutorizacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    app.post('/cuentas-por-cobrar/autorizaciones', {
      schema: { tags: etiquetas, body: esquemaSolicitarAutorizacion },
      preHandler: [
        proteger({ modulo: 'cuentas-por-cobrar' }),
        app.rateLimit({
          max: 20,
          timeWindow: '1 minute',
          keyGenerator: (solicitud) => `autorizaciones-de-caja:${contextoDe(solicitud).usuario.id}`,
          errorResponseBuilder: () => new DemasiadasAutorizacionesPedidas(),
        }),
      ],
      handler: controlador.solicitar,
    });
  };
}
