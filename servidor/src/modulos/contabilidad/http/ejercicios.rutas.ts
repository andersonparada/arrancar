import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { EjerciciosControlador } from './ejercicios.controlador.js';
import { esquemaCierreDeEjercicio, esquemaParamsDeEjercicio } from './ejercicios.esquemas-http.js';

const tags = ['Contabilidad'];
const RUTA = '/contabilidad/ejercicios/:ejercicio';
const params = esquemaParamsDeEjercicio;

/**
 * Revisar (con `post`: reprocesa lo pendiente, así que escribe) y cerrar el año (`ejercicios.cerrar`). Cerrar pide además
 * ver los reportes: nadie cierra un año que no puede ver (§3.6).
 */
export function rutasEjercicios(controlador: EjerciciosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const cerrar = proteger({ permiso: 'contabilidad.ejercicios.cerrar' });
    app.post(`${RUTA}/cierre/revision`, {
      schema: { tags, params },
      preHandler: cerrar,
      handler: controlador.revisar,
    });
    app.post(`${RUTA}/cerrar`, {
      schema: { tags, params, body: esquemaCierreDeEjercicio },
      preHandler: [cerrar, proteger({ permiso: 'contabilidad.reportes.ver' })],
      handler: controlador.cerrar,
    });
  };
}
