import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PeriodosControlador } from './periodos.controlador.js';
import {
  esquemaCierreDePeriodo,
  esquemaParamsDePeriodo,
  esquemaReaperturaDePeriodo,
} from './periodos.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/periodos';
const CON_PERIODO = `${RUTA}/:ejercicio/:mes`;
const params = esquemaParamsDePeriodo;

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Ver los períodos y revisar un mes antes de cerrarlo (con `post`: revisar reprocesa lo pendiente, así que escribe). */
function rutasDeConsulta(app: Aplicacion, controlador: PeriodosControlador) {
  app.get(RUTA, {
    schema: { tags: etiquetas },
    preHandler: proteger({ permiso: 'contabilidad.periodos.ver' }),
    handler: controlador.listar,
  });
  app.post(`${CON_PERIODO}/revision`, {
    schema: { tags: etiquetas, params },
    preHandler: proteger({ permiso: 'contabilidad.periodos.cerrar' }),
    handler: controlador.revisar,
  });
}

/** Cerrar (`periodos.cerrar`), reabrir (`periodos.reabrir`) y regenerar (`hechos.reprocesar`) un mes. */
function rutasDeLasAcciones(app: Aplicacion, controlador: PeriodosControlador) {
  app.post(`${CON_PERIODO}/cerrar`, {
    schema: { tags: etiquetas, params, body: esquemaCierreDePeriodo },
    preHandler: proteger({ permiso: 'contabilidad.periodos.cerrar' }),
    handler: controlador.cerrar,
  });
  app.post(`${CON_PERIODO}/reabrir`, {
    schema: { tags: etiquetas, params, body: esquemaReaperturaDePeriodo },
    preHandler: proteger({ permiso: 'contabilidad.periodos.reabrir' }),
    handler: controlador.reabrir,
  });
  app.post(`${CON_PERIODO}/regenerar`, {
    schema: { tags: etiquetas, params },
    // Anula las partidas automáticas del mes y las rehace: soporte no, aunque sí reprocese hechos.
    preHandler: proteger({ permiso: 'contabilidad.hechos.reprocesar', soporte: 'nunca' }),
    handler: controlador.regenerar,
  });
}

export function rutasPeriodos(controlador: PeriodosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    rutasDeLasAcciones(app, controlador);
  };
}
