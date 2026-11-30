import type { FastifyInstance } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { respuestaDeLimiteExcedido } from '../../core/compartido/http/limite-de-solicitudes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { FuncionesControlador } from './funciones.controlador.js';
import { esquemaCambioDeFunciones } from './funciones.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/funciones';

/** Constante de seguridad, no configurable: cada cambio puede traer una contraseña de otra persona que se verifica. */
const CAMBIOS_POR_MINUTO = 10;

/** Limita los cambios por usuario de la sesión. Va después de la cadena de guardias, que da a conocer al usuario. */
function limitarCambios(app: FastifyInstance) {
  return app.rateLimit({
    max: CAMBIOS_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `funciones-de-ventas:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: respuestaDeLimiteExcedido,
  });
}

/** Ver y cambiar las funciones de la empresa, con un solo permiso: `funciones.configurar` (§24.3). */
export function rutasDeFunciones(controlador: FuncionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const configurar = proteger({ permiso: 'cuentas-por-cobrar.funciones.configurar' });
    app.get(RUTA, { schema: { tags }, preHandler: configurar, handler: controlador.obtener });
    app.put(RUTA, {
      schema: { tags, body: esquemaCambioDeFunciones },
      preHandler: [configurar, limitarCambios(app)],
      handler: controlador.cambiar,
    });
  };
}
