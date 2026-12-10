import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { limitarSeries } from './limite-de-series.js';
import type { PesajesControlador } from './pesajes.controlador.js';
import {
  esquemaEdicionDePesaje,
  esquemaFiltroDePesajes,
  esquemaParamsPesaje,
  esquemaParamsPesosDelAnimal,
  esquemaPesaje,
  esquemaPesajesEnSerie,
} from './pesajes.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/pesajes';
const conId = { tags: etiquetas, params: esquemaParamsPesaje };

function rutasDeLectura(app: Aplicacion, controlador: PesajesControlador) {
  const ver = proteger({ permiso: 'ganaderia.pesajes.ver' });

  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDePesajes },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:pesajeId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.get('/ganaderia/animales/:animalId/pesos', {
    schema: { tags: etiquetas, params: esquemaParamsPesosDelAnimal },
    preHandler: ver,
    handler: controlador.historial,
  });
}

/** Registrar es `.crear` (la serie, con su límite de solicitudes); corregir es `.editar`; eliminar, `.eliminar`. */
function rutasDeEscritura(app: Aplicacion, controlador: PesajesControlador) {
  const crear = proteger({ permiso: 'ganaderia.pesajes.crear' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaPesaje },
    preHandler: crear,
    handler: controlador.registrar,
  });
  app.post(`${RUTA}/serie`, {
    schema: { tags: etiquetas, body: esquemaPesajesEnSerie },
    preHandler: [crear, limitarSeries(app)],
    handler: controlador.registrarEnSerie,
  });
  app.put(`${RUTA}/:pesajeId`, {
    schema: { ...conId, body: esquemaEdicionDePesaje },
    preHandler: proteger({ permiso: 'ganaderia.pesajes.editar' }),
    handler: controlador.editar,
  });
  app.delete(`${RUTA}/:pesajeId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'ganaderia.pesajes.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasPesajes(controlador: PesajesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
  };
}
