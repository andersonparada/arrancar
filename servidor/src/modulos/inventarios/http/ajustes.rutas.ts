import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AjustesControlador } from './ajustes.controlador.js';
import {
  esquemaAjuste,
  esquemaAprobacionDeAjuste,
  esquemaFiltrosDeAjustes,
  esquemaMotivoDeAjuste,
  esquemaParamsAjuste,
  esquemaParamsLineaDeAjuste,
  esquemaReferenciaDeCosto,
} from './ajustes.esquemas-http.js';

const tags = ['Inventarios'];
const conId = { tags, params: esquemaParamsAjuste };
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Antes de aprobar un ajuste de conteo: bajar la merma a lo que hoy se permite. */
function rutaDeLaMerma(app: Aplicacion, controlador: AjustesControlador) {
  app.post('/inventarios/ajustes/:ajusteId/recalcular-merma', {
    schema: conId,
    preHandler: proteger({ permiso: 'inventarios.ajustes.aprobar' }),
    handler: controlador.recalcularMerma,
  });
}

/** Registrar, aprobar, rechazar y anular: cada acción con su permiso (rechazar es parte de aprobar). */
function rutasDeLasAcciones(app: Aplicacion, controlador: AjustesControlador) {
  app.post('/inventarios/ajustes', {
    schema: { tags, body: esquemaAjuste },
    preHandler: proteger({ permiso: 'inventarios.ajustes.crear' }),
    handler: controlador.registrar,
  });
  rutaDeLaMerma(app, controlador);
  app.post('/inventarios/ajustes/:ajusteId/aprobar', {
    schema: { ...conId, body: esquemaAprobacionDeAjuste },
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

/** El soporte de cada línea (acta o denuncia, PDF o foto): se sube con `ajustes.crear` y se abre con `ajustes.ver`. */
function rutasDeLosSoportes(app: Aplicacion, controlador: AjustesControlador) {
  const ruta = '/inventarios/ajustes/:ajusteId/lineas/:lineaId/soporte';
  app.post(ruta, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, consumes: ['multipart/form-data'] },
    preHandler: [proteger({ permiso: 'inventarios.ajustes.crear' }), limitarSubidas(app)],
    handler: controlador.subirSoporte,
  });
  app.get(ruta, {
    schema: { tags, params: esquemaParamsLineaDeAjuste },
    preHandler: proteger({ permiso: 'inventarios.ajustes.ver' }),
    handler: controlador.abrirSoporte,
  });
}

/** Lo que la pantalla pregunta antes de pedir el costo de un sobrante. */
function rutaDeLaReferencia(app: Aplicacion, controlador: AjustesControlador) {
  app.get('/inventarios/ajustes/costo-de-referencia', {
    schema: { tags, querystring: esquemaReferenciaDeCosto },
    preHandler: proteger({ permiso: 'inventarios.ajustes.crear' }),
    handler: controlador.referenciaDeCosto,
  });
}

export function rutasAjustes(controlador: AjustesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLasAcciones(app, controlador);
    rutasDeLosSoportes(app, controlador);
    rutaDeLaReferencia(app, controlador);
    const ver = proteger({ permiso: 'inventarios.ajustes.ver' });
    app.get('/inventarios/ajustes', {
      schema: { tags, querystring: esquemaFiltrosDeAjustes },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/inventarios/ajustes/:ajusteId', { schema: conId, preHandler: ver, handler: controlador.obtener });
  };
}
