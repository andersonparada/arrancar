import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ConteosDeValoresControlador } from './conteos-de-valores.controlador.js';
import {
  esquemaAnularAjuste,
  esquemaContarElDinero,
  esquemaListarConteos,
  esquemaParamsDeConteo,
  esquemaRegistrarAjuste,
} from './conteos-de-valores.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/conteos-de-valores';
const AJUSTES = '/cuentas-por-cobrar/ajustes-de-conteo';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLosConteos(app: Aplicacion, controlador: ConteosDeValoresControlador): void {
  const ver = proteger({ permiso: 'cuentas-por-cobrar.conteos-de-valores.ver' });
  app.get(RUTA, { schema: { tags, querystring: esquemaListarConteos }, preHandler: ver, handler: controlador.listar });
  app.get(`${RUTA}/:id`, {
    schema: { tags, params: esquemaParamsDeConteo },
    preHandler: ver,
    handler: controlador.obtener,
  });
  app.post(RUTA, {
    schema: { tags, body: esquemaContarElDinero },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.conteos-de-valores.crear' }),
    handler: controlador.contar,
  });
}

function rutasDeLosAjustes(app: Aplicacion, controlador: ConteosDeValoresControlador): void {
  app.post(`${RUTA}/:id/ajustes`, {
    schema: { tags, params: esquemaParamsDeConteo, body: esquemaRegistrarAjuste },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.ajustes-de-conteo.crear' }),
    handler: controlador.ajustar,
  });
  app.post(`${AJUSTES}/:id/anular`, {
    schema: { tags, params: esquemaParamsDeConteo, body: esquemaAnularAjuste },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.ajustes-de-conteo.anular' }),
    handler: controlador.anularAjuste,
  });
}

/** Los conteos del dinero guardado y sus ajustes (CXC-DG-C). */
export function rutasDeConteosDeValores(controlador: ConteosDeValoresControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLosConteos(app, controlador);
    rutasDeLosAjustes(app, controlador);
  };
}
