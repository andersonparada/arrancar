import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DeclaracionesControlador } from './declaraciones.controlador.js';
import {
  esquemaAnulacionDeDeclaracion,
  esquemaConsultaDeDeclaraciones,
  esquemaConsultaDelIsr,
  esquemaPagoDeDeclaracion,
  esquemaPagoDeIsr,
  esquemaParamsDeclaracion,
  esquemaParamsPagoDeIsr,
  esquemaPrepararDeclaracion,
  esquemaPresentacion,
} from './declaraciones.esquemas-http.js';
import type { IsrRetenidoControlador } from './isr-retenido.controlador.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Planilla'];
const DECLARACIONES = '/planilla/declaraciones';
const ISR = '/planilla/isr-retenido';

/** Las cadenas de guardias se arman al registrar las rutas, cuando el registro de módulos ya existe. */
const guardias = () => ({
  ver: proteger({ permiso: 'planilla.declaraciones.ver' }),
  preparar: proteger({ permiso: 'planilla.declaraciones.preparar' }),
  presentar: proteger({ permiso: 'planilla.declaraciones.presentar' }),
  pagar: proteger({ permiso: 'planilla.declaraciones.pagar' }),
  anular: proteger({ permiso: 'planilla.declaraciones.anular' }),
});

/** Ver las declaraciones y los avisos de lo pendiente con el IGSS y la SAT. */
function consultasDeDeclaraciones(app: Aplicacion, controlador: DeclaracionesControlador) {
  const { ver } = guardias();
  app.get(DECLARACIONES, {
    schema: { tags, querystring: esquemaConsultaDeDeclaraciones },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${DECLARACIONES}/avisos`, { schema: { tags }, preHandler: ver, handler: controlador.avisos });
  app.get(`${DECLARACIONES}/:declaracionId`, {
    schema: { tags, params: esquemaParamsDeclaracion },
    preHandler: ver,
    handler: controlador.obtener,
  });
  app.get(`${DECLARACIONES}/:declaracionId/cuota-minima`, {
    schema: { tags, params: esquemaParamsDeclaracion },
    preHandler: ver,
    handler: controlador.cuotaMinima,
  });
}

/** Preparar, presentar, pagar y anular la declaración; cada ruta exige el permiso de su acción. */
function accionesDeDeclaraciones(app: Aplicacion, controlador: DeclaracionesControlador) {
  const { preparar, presentar, pagar, anular } = guardias();
  const conId = { tags, params: esquemaParamsDeclaracion };
  app.post(DECLARACIONES, {
    schema: { tags, body: esquemaPrepararDeclaracion },
    preHandler: preparar,
    handler: controlador.preparar,
  });
  app.post(`${DECLARACIONES}/:declaracionId/presentada`, {
    schema: { ...conId, body: esquemaPresentacion },
    preHandler: presentar,
    handler: controlador.presentar,
  });
  app.post(`${DECLARACIONES}/:declaracionId/pagar`, {
    schema: { ...conId, body: esquemaPagoDeDeclaracion },
    preHandler: pagar,
    handler: controlador.pagar,
  });
  app.post(`${DECLARACIONES}/:declaracionId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDeDeclaracion },
    preHandler: anular,
    handler: controlador.anular,
  });
}

/** El ISR retenido de un mes y su pago a la SAT (mismos permisos que la declaración). */
function rutasDelIsr(app: Aplicacion, controlador: IsrRetenidoControlador) {
  const { ver, pagar, anular } = guardias();
  app.get(ISR, { schema: { tags }, preHandler: ver, handler: controlador.listar });
  app.get(`${ISR}/del-mes`, {
    schema: { tags, querystring: esquemaConsultaDelIsr },
    preHandler: ver,
    handler: controlador.delMes,
  });
  app.post(ISR, { schema: { tags, body: esquemaPagoDeIsr }, preHandler: pagar, handler: controlador.pagar });
  app.post(`${ISR}/:pagoId/anular`, {
    schema: { tags, params: esquemaParamsPagoDeIsr, body: esquemaAnulacionDeDeclaracion },
    preHandler: anular,
    handler: controlador.anular,
  });
}

/** Cada ruta exige el permiso de su acción real (`ver`, `preparar`, `presentar`, `pagar` o `anular`). */
export function rutasDeDeclaraciones(
  declaraciones: DeclaracionesControlador,
  isr: IsrRetenidoControlador,
): FastifyPluginAsyncZod {
  return async (app) => {
    consultasDeDeclaraciones(app, declaraciones);
    accionesDeDeclaraciones(app, declaraciones);
    rutasDelIsr(app, isr);
  };
}
