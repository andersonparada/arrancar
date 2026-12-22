import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AjustesControlador } from './ajustes.controlador.js';
import {
  esquemaAjuste,
  esquemaCorreccionDeLinea,
  esquemaFiltrosDeAjustes,
  esquemaMotivoDeAjuste,
  esquemaParamsAjuste,
  esquemaParamsLineaDeAjuste,
  esquemaSoportePosterior,
} from './ajustes.esquemas-http.js';

const tags = ['Inventarios'];
const conId = { tags, params: esquemaParamsAjuste };
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Registrar, aprobar, rechazar y anular: cada acción con su permiso (rechazar es parte de aprobar). */
function rutasDeLasAcciones(app: Aplicacion, controlador: AjustesControlador) {
  app.post('/inventarios/ajustes', {
    schema: { tags, body: esquemaAjuste },
    preHandler: proteger({ permiso: 'inventarios.ajustes.crear' }),
    handler: controlador.registrar,
  });
  app.post('/inventarios/ajustes/:ajusteId/aprobar', {
    schema: conId,
    preHandler: proteger({ permiso: 'inventarios.ajustes.aprobar' }),
    handler: controlador.aprobar,
  });
  app.post('/inventarios/ajustes/:ajusteId/rechazar', {
    schema: { ...conId, body: esquemaMotivoDeAjuste },
    preHandler: proteger({ permiso: 'inventarios.ajustes.aprobar' }),
    handler: controlador.rechazar,
  });
  app.post('/inventarios/ajustes/:ajusteId/anular', {
    schema: { ...conId, body: esquemaMotivoDeAjuste },
    preHandler: proteger({ permiso: 'inventarios.ajustes.anular' }),
    handler: controlador.anular,
  });
}

/** Quien aprueba reclasifica las líneas del ajuste que nació de un inventario físico. */
function rutaDeLaCorreccion(app: Aplicacion, controlador: AjustesControlador) {
  app.put('/inventarios/ajustes/:ajusteId/lineas/:lineaId', {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaCorreccionDeLinea },
    preHandler: proteger({ permiso: 'inventarios.ajustes.aprobar' }),
    handler: controlador.corregirLinea,
  });
}

/** El soporte de cada línea (acta o denuncia, PDF o foto): se sube con `ajustes.crear` y se abre con `ajustes.ver`. */
function rutasDeLosSoportes(app: Aplicacion, controlador: AjustesControlador) {
  const ruta = '/inventarios/ajustes/:ajusteId/lineas/:lineaId/soporte';
  app.post(ruta, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, consumes: ['multipart/form-data'] },
    preHandler: [proteger({ permiso: 'inventarios.ajustes.crear' }), limitarSubidas(app)],
    handler: controlador.subirSoporte,
  });
  // Lo que llega después de aprobar lo pone quien aprueba: cambia la contabilidad del faltante.
  app.post(`${ruta}-posterior`, {
    schema: {
      tags,
      params: esquemaParamsLineaDeAjuste,
      querystring: esquemaSoportePosterior,
      consumes: ['multipart/form-data'],
    },
    preHandler: [proteger({ permiso: 'inventarios.ajustes.aprobar' }), limitarSubidas(app)],
    handler: controlador.completarSoporte,
  });
  app.get(ruta, {
    schema: { tags, params: esquemaParamsLineaDeAjuste },
    preHandler: proteger({ permiso: 'inventarios.ajustes.ver' }),
    handler: controlador.abrirSoporte,
  });
}

export function rutasAjustes(controlador: AjustesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLasAcciones(app, controlador);
    rutaDeLaCorreccion(app, controlador);
    rutasDeLosSoportes(app, controlador);
    const ver = proteger({ permiso: 'inventarios.ajustes.ver' });
    app.get('/inventarios/ajustes', {
      schema: { tags, querystring: esquemaFiltrosDeAjustes },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/inventarios/ajustes/:ajusteId', { schema: conId, preHandler: ver, handler: controlador.obtener });
  };
}
