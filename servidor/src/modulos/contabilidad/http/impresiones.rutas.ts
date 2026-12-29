import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ImpresionesControlador } from './impresiones.controlador.js';
import {
  esquemaAnulacionDeImpresion,
  esquemaHabilitacionDeFolios,
  esquemaImpresionEnDefinitivo,
  esquemaParamsDeImpresion,
  esquemaParamsDeLibro,
  esquemaSolicitudDeLibro,
} from './impresiones.esquemas-http.js';
import { limitarPdfs } from './limite-de-pdfs.js';

const tags = ['Contabilidad'];
const RUTA = '/contabilidad/impresiones';
const CON_IMPRESION = `${RUTA}/:impresionId`;
const params = esquemaParamsDeImpresion;

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Ver las impresiones, sacar copias y abrir el PDF, el anexo y la constancia (`impresiones.ver`). */
function rutasDeConsulta(app: Aplicacion, controlador: ImpresionesControlador) {
  const ver = proteger({ permiso: 'contabilidad.impresiones.ver' });
  app.get(RUTA, { schema: { tags }, preHandler: ver, handler: controlador.listar });
  app.get(`${RUTA}/copia`, {
    schema: { tags, querystring: esquemaSolicitudDeLibro },
    preHandler: [ver, limitarPdfs(app, { clave: 'copia', maximo: 10 })],
    handler: controlador.copia,
  });
  app.get(`${CON_IMPRESION}/pdf`, { schema: { tags, params }, preHandler: ver, handler: controlador.pdf });
  app.get(`${CON_IMPRESION}/anexo`, { schema: { tags, params }, preHandler: ver, handler: controlador.anexo });
  app.get(`${CON_IMPRESION}/constancia`, {
    schema: { tags, params },
    preHandler: ver,
    handler: controlador.constancia,
  });
}

/** Imprimir con folios y anular (`impresiones.imprimir` e `impresiones.anular`). */
function rutasDeImpresion(app: Aplicacion, controlador: ImpresionesControlador) {
  app.post(RUTA, {
    schema: { tags, body: esquemaImpresionEnDefinitivo },
    preHandler: [
      proteger({ permiso: 'contabilidad.impresiones.imprimir' }),
      limitarPdfs(app, { clave: 'impresion', maximo: 10 }),
    ],
    handler: controlador.imprimir,
  });
  app.post(`${CON_IMPRESION}/anular`, {
    schema: { tags, params, body: esquemaAnulacionDeImpresion },
    preHandler: [
      proteger({ permiso: 'contabilidad.impresiones.anular' }),
      limitarPdfs(app, { clave: 'anulacion', maximo: 5 }),
    ],
    handler: controlador.anular,
  });
}

/** Los folios de cada libro y su habilitación: verlos (`impresiones.ver`) y registrarla (`impresiones.imprimir`). */
function rutasDeFolios(app: Aplicacion, controlador: ImpresionesControlador) {
  const parametros = esquemaParamsDeLibro;
  app.get('/contabilidad/folios/:libro', {
    schema: { tags, params: parametros },
    preHandler: proteger({ permiso: 'contabilidad.impresiones.ver' }),
    handler: controlador.folios,
  });
  app.put('/contabilidad/folios/:libro', {
    schema: { tags, params: parametros, body: esquemaHabilitacionDeFolios },
    preHandler: proteger({ permiso: 'contabilidad.impresiones.imprimir' }),
    handler: controlador.habilitar,
  });
}

export function rutasImpresiones(controlador: ImpresionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    rutasDeImpresion(app, controlador);
    rutasDeFolios(app, controlador);
  };
}
