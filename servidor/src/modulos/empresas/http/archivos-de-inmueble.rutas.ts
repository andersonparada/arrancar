import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ArchivosDeInmuebleControlador } from './archivos-de-inmueble.controlador.js';
import { esquemaParamsInmueble } from './inmuebles.esquemas-http.js';
import { esquemaParamsValorDeInmueble } from './valores-de-inmueble.esquemas-http.js';

const tags = ['Empresas'];
const RUTA_DE_ESCRITURA = '/empresas/inmuebles/:inmuebleId/escritura';
const RUTA_DE_DOCUMENTO = '/empresas/inmuebles/:inmuebleId/valores/:valorId/documento';

/**
 * La escritura del inmueble y el documento de sus valores (PDF o foto): se suben (y reemplazan) con `inmuebles.editar`,
 * con su límite de subidas por minuto, y se abren con `inmuebles.ver`; solo se llega a ellos por estas rutas.
 */
export function rutasDeArchivosDeInmueble(controlador: ArchivosDeInmuebleControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const subir = [proteger({ permiso: 'empresas.inmuebles.editar' }), limitarSubidas(app)];
    const ver = proteger({ permiso: 'empresas.inmuebles.ver' });
    const delInmueble = { tags, params: esquemaParamsInmueble };
    const delValor = { tags, params: esquemaParamsValorDeInmueble };
    const multipart = ['multipart/form-data'];

    app.post(RUTA_DE_ESCRITURA, {
      schema: { ...delInmueble, consumes: multipart },
      preHandler: subir,
      handler: controlador.subirEscritura,
    });
    app.get(RUTA_DE_ESCRITURA, { schema: delInmueble, preHandler: ver, handler: controlador.abrirEscritura });
    app.post(RUTA_DE_DOCUMENTO, {
      schema: { ...delValor, consumes: multipart },
      preHandler: subir,
      handler: controlador.subirDocumentoDeValor,
    });
    app.get(RUTA_DE_DOCUMENTO, { schema: delValor, preHandler: ver, handler: controlador.abrirDocumentoDeValor });
  };
}
