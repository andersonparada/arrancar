import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ConteosControlador } from './conteos.controlador.js';
import {
  esquemaAnimalesContados,
  esquemaAnulacionDeConteo,
  esquemaConteo,
  esquemaFaltante,
  esquemaFiltroDeConteos,
  esquemaLineasDeConteo,
  esquemaParamsAnimalContado,
  esquemaParamsConteo,
  esquemaSobrante,
} from './conteos.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/conteos';
const conId = { tags: etiquetas, params: esquemaParamsConteo };

type App = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: App, controlador: ConteosControlador): void {
  const ver = proteger({ permiso: 'ganaderia.conteos.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeConteos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:conteoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.get(`${RUTA}/:conteoId/faltantes`, { schema: conId, preHandler: ver, handler: controlador.faltantes });
}

function rutasDeAnimalesVistos(app: App, controlador: ConteosControlador): void {
  const crear = proteger({ permiso: 'ganaderia.conteos.crear' });
  const unAnimal = { tags: etiquetas, params: esquemaParamsAnimalContado };
  app.get(`${RUTA}/:conteoId/animales`, { schema: conId, preHandler: crear, handler: controlador.animalesVistos });
  app.put(`${RUTA}/:conteoId/animales/:animalId`, {
    schema: unAnimal,
    preHandler: crear,
    handler: controlador.anotarAnimal,
  });
  app.delete(`${RUTA}/:conteoId/animales/:animalId`, {
    schema: unAnimal,
    preHandler: crear,
    handler: controlador.quitarAnimal,
  });
}

/** Lo que se confirma de un conteo cerrado: lo que faltó y, en los lotes, lo que sobró. */
function rutasDeDiferencias(app: App, controlador: ConteosControlador): void {
  const crear = proteger({ permiso: 'ganaderia.conteos.crear' });
  app.post(`${RUTA}/:conteoId/faltantes`, {
    schema: { ...conId, body: esquemaFaltante },
    preHandler: crear,
    handler: controlador.registrarFaltante,
  });
  app.post(`${RUTA}/:conteoId/sobrantes`, {
    schema: { ...conId, body: esquemaSobrante },
    preHandler: crear,
    handler: controlador.registrarSobrante,
  });
}

function rutasDeEscritura(app: App, controlador: ConteosControlador): void {
  const crear = proteger({ permiso: 'ganaderia.conteos.crear' });
  app.post(RUTA, { schema: { tags: etiquetas, body: esquemaConteo }, preHandler: crear, handler: controlador.abrir });
  app.put(`${RUTA}/:conteoId/lineas`, {
    schema: { ...conId, body: esquemaLineasDeConteo },
    preHandler: crear,
    handler: controlador.registrarLineas,
  });
  app.put(`${RUTA}/:conteoId/animales`, {
    schema: { ...conId, body: esquemaAnimalesContados },
    preHandler: crear,
    handler: controlador.registrarAnimales,
  });
  app.post(`${RUTA}/:conteoId/cierre`, { schema: conId, preHandler: crear, handler: controlador.cerrar });
  app.post(`${RUTA}/:conteoId/anulacion`, {
    schema: { ...conId, body: esquemaAnulacionDeConteo },
    preHandler: proteger({ permiso: 'ganaderia.conteos.anular' }),
    handler: controlador.anular,
  });
}

/**
 * Ver es `.ver`; abrir, contar (también anotar o quitar un animal visto, uno por uno, y leer los vistos para retomar la Manga), cerrar y confirmar un faltante es `.crear` (el faltante pide además
 * `ganaderia.bajas.crear`, porque da de baja; el sobrante de un lote, `ganaderia.animales.crear`); anular es `.anular`.
 */
export function rutasConteos(controlador: ConteosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
    rutasDeDiferencias(app, controlador);
    rutasDeAnimalesVistos(app, controlador);
  };
}
