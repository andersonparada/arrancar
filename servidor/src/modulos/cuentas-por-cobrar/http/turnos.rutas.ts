import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { TurnosControlador } from './turnos.controlador.js';
import { esquemaAbrirTurno, esquemaFiltroDeTurnos, esquemaParamsTurno } from './turnos.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/turnos';

/** Cada acción exige su propio permiso; cerrar y reabrir llegan con VCJ-5. */
export function rutasTurnos(controlador: TurnosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.turnos.ver' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltroDeTurnos },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:turnoId`, {
      schema: { tags: etiquetas, params: esquemaParamsTurno },
      preHandler: ver,
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaAbrirTurno },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.turnos.abrir' }),
      handler: controlador.abrir,
    });
  };
}
