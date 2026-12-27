import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { limitarSeries } from './limite-de-series.js';
import { esquemaParamsLote } from './lotes.esquemas-http.js';
import type { SanidadControlador } from './sanidad.controlador.js';
import {
  esquemaAnulacionDeAplicacion,
  esquemaAplicacion,
  esquemaAplicacionDeLote,
  esquemaAplicacionesEnSerie,
  esquemaFiltroDeAplicaciones,
  esquemaFiltroDeEnRetiro,
  esquemaParamsAplicacion,
  esquemaParamsSanidadDelAnimal,
} from './sanidad.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/aplicaciones';
const conId = { tags: etiquetas, params: esquemaParamsAplicacion };

function rutasDeLectura(app: Aplicacion, controlador: SanidadControlador) {
  const ver = proteger({ permiso: 'ganaderia.sanidad.ver' });

  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeAplicaciones },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/en-retiro`, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeEnRetiro },
    preHandler: ver,
    handler: controlador.enRetiro,
  });
  app.get(`${RUTA}/:aplicacionId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.get('/ganaderia/animales/:animalId/sanidad', {
    schema: { tags: etiquetas, params: esquemaParamsSanidadDelAnimal },
    preHandler: ver,
    handler: controlador.sanidadDelAnimal,
  });
}

function rutaDeLote(app: Aplicacion, controlador: SanidadControlador) {
  app.post('/ganaderia/lotes/:loteId/aplicaciones', {
    schema: { tags: etiquetas, params: esquemaParamsLote, body: esquemaAplicacionDeLote },
    preHandler: proteger({ permiso: 'ganaderia.sanidad.crear' }),
    handler: controlador.registrarEnLote,
  });
}

/** Registrar es `.crear` (la serie, con su límite de solicitudes); anular es `.anular`; eliminar, `.eliminar`. */
function rutasDeEscritura(app: Aplicacion, controlador: SanidadControlador) {
  const crear = proteger({ permiso: 'ganaderia.sanidad.crear' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaAplicacion },
    preHandler: crear,
    handler: controlador.registrar,
  });
  app.post(`${RUTA}/serie`, {
    schema: { tags: etiquetas, body: esquemaAplicacionesEnSerie },
    preHandler: [crear, limitarSeries(app)],
    handler: controlador.registrarEnSerie,
  });
  app.post(`${RUTA}/:aplicacionId/anulacion`, {
    schema: { ...conId, body: esquemaAnulacionDeAplicacion },
    preHandler: proteger({ permiso: 'ganaderia.sanidad.anular' }),
    handler: controlador.anular,
  });
  app.delete(`${RUTA}/:aplicacionId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'ganaderia.sanidad.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasSanidad(controlador: SanidadControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
    rutaDeLote(app, controlador);
  };
}
