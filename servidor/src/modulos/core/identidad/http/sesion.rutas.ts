import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../compartido/http/guardias.js';
import { anotarLimitePorDireccion } from './registro-de-intentos.js';
import type { SesionControlador } from './sesion.controlador.js';
import { esquemaCambioEmpresa, esquemaInicioSesion } from './sesion.esquemas-http.js';

const tags = ['Autenticación'];

/** Diez intentos por minuto y por dirección; además, `FrenoDeInicioDeSesion` frena por nombre de usuario. */
const LIMITE_DE_INTENTOS = { rateLimit: { max: 10, timeWindow: '1 minute', onExceeded: anotarLimitePorDireccion } };

export function rutasSesion(sesion: SesionControlador): FastifyPluginAsyncZod {
  return async (app) => {
    // Quien debe cambiar su contraseña todavía ve su sesión y elige empresa: el cambio se hace dentro de una.
    const conSesion = proteger({ requiereEmpresa: false, conContrasenaPendiente: true });
    app.post('/autenticacion/iniciar-sesion', {
      schema: { tags, body: esquemaInicioSesion },
      config: LIMITE_DE_INTENTOS,
      handler: sesion.iniciar,
    });
    app.post('/autenticacion/cerrar-sesion', { schema: { tags }, handler: sesion.cerrar });
    app.get('/sesion', { schema: { tags }, preHandler: conSesion, handler: sesion.obtenerResumen });
    app.put('/sesion/empresa-activa', {
      schema: { tags, body: esquemaCambioEmpresa },
      preHandler: conSesion,
      handler: sesion.cambiarEmpresa,
    });
  };
}
