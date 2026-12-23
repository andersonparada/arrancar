import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PorDescargarControlador } from './por-descargar.controlador.js';
import { esquemaConsultaPorDescargar, esquemaDescargarPendientes } from './por-descargar.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/por-descargar';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}` });

/** La bandeja «Por descargar». */
export function rutasPorDescargar(controlador: PorDescargarControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaConsultaPorDescargar },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaDescargarPendientes },
      preHandler: permiso('descargar-pendientes'),
      handler: controlador.descargar,
    });
  };
}
