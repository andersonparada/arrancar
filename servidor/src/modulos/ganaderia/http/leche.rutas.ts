import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { LecheControlador } from './leche.controlador.js';
import {
  esquemaControlesEnSerie,
  esquemaControlLechero,
  esquemaCorreccionDeControl,
  esquemaCorreccionDeOrdeno,
  esquemaFiltroDeControles,
  esquemaFiltroDelBalance,
  esquemaFiltroDeOrdenos,
  esquemaOrdeno,
  esquemaParamsControl,
  esquemaParamsOrdeno,
} from './leche.esquemas-http.js';
import { limitarSeries } from './limite-de-series.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA_DE_ORDENOS = '/ganaderia/ordenos';
const RUTA_DE_CONTROLES = '/ganaderia/controles-lecheros';
const conOrdeno = { tags: etiquetas, params: esquemaParamsOrdeno };
const conControl = { tags: etiquetas, params: esquemaParamsControl };

function rutasDeLectura(app: Aplicacion, controlador: LecheControlador) {
  const ver = proteger({ permiso: 'ganaderia.leche.ver' });

  app.get(RUTA_DE_ORDENOS, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeOrdenos },
    preHandler: ver,
    handler: controlador.listarOrdenos,
  });
  app.get(`${RUTA_DE_ORDENOS}/:ordenoId`, { schema: conOrdeno, preHandler: ver, handler: controlador.obtenerOrdeno });
  app.get('/ganaderia/leche/balance', {
    schema: { tags: etiquetas, querystring: esquemaFiltroDelBalance },
    preHandler: ver,
    handler: controlador.balance,
  });
  app.get(RUTA_DE_CONTROLES, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeControles },
    preHandler: ver,
    handler: controlador.listarControles,
  });
  app.get(`${RUTA_DE_CONTROLES}/:controlId`, {
    schema: conControl,
    preHandler: ver,
    handler: controlador.obtenerControl,
  });
}

/** Registrar es `.crear` (la serie, con su límite de solicitudes); corregir es `.editar`; eliminar, `.eliminar`. */
function rutasDeOrdenos(app: Aplicacion, controlador: LecheControlador) {
  app.post(RUTA_DE_ORDENOS, {
    schema: { tags: etiquetas, body: esquemaOrdeno },
    preHandler: proteger({ permiso: 'ganaderia.leche.crear' }),
    handler: controlador.registrarOrdeno,
  });
  app.put(`${RUTA_DE_ORDENOS}/:ordenoId`, {
    schema: { ...conOrdeno, body: esquemaCorreccionDeOrdeno },
    preHandler: proteger({ permiso: 'ganaderia.leche.editar' }),
    handler: controlador.corregirOrdeno,
  });
  app.delete(`${RUTA_DE_ORDENOS}/:ordenoId`, {
    schema: conOrdeno,
    preHandler: proteger({ permiso: 'ganaderia.leche.eliminar' }),
    handler: controlador.eliminarOrdeno,
  });
}

function rutasDeControles(app: Aplicacion, controlador: LecheControlador) {
  const crear = proteger({ permiso: 'ganaderia.leche.crear' });

  app.post(RUTA_DE_CONTROLES, {
    schema: { tags: etiquetas, body: esquemaControlLechero },
    preHandler: crear,
    handler: controlador.registrarControl,
  });
  app.post(`${RUTA_DE_CONTROLES}/serie`, {
    schema: { tags: etiquetas, body: esquemaControlesEnSerie },
    preHandler: [crear, limitarSeries(app)],
    handler: controlador.registrarControlesEnSerie,
  });
  app.put(`${RUTA_DE_CONTROLES}/:controlId`, {
    schema: { ...conControl, body: esquemaCorreccionDeControl },
    preHandler: proteger({ permiso: 'ganaderia.leche.editar' }),
    handler: controlador.corregirControl,
  });
  app.delete(`${RUTA_DE_CONTROLES}/:controlId`, {
    schema: conControl,
    preHandler: proteger({ permiso: 'ganaderia.leche.eliminar' }),
    handler: controlador.eliminarControl,
  });
}

export function rutasLeche(controlador: LecheControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeOrdenos(app, controlador);
    rutasDeControles(app, controlador);
  };
}
