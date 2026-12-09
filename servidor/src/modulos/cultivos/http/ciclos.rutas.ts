import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { CiclosControlador } from './ciclos.controlador.js';
import {
  esquemaAnulacionDeCiclo,
  esquemaCiclo,
  esquemaEdicionDeCiclo,
  esquemaFiltrosDeCiclos,
  esquemaParamsCiclo,
  esquemaSiembra,
} from './ciclos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/ciclos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'ciclos',
  permisos: { importar: 'cultivos.ciclos.importar', exportar: 'cultivos.ciclos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsCiclo };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: CiclosControlador) {
  const crear = proteger({ permiso: 'cultivos.ciclos.crear' });
  const editar = proteger({ permiso: 'cultivos.ciclos.editar' });
  const anular = proteger({ permiso: 'cultivos.ciclos.anular' });
  const eliminar = proteger({ permiso: 'cultivos.ciclos.eliminar' });

  app.post(RUTA, { schema: { tags: etiquetas, body: esquemaCiclo }, preHandler: crear, handler: controlador.crear });
  app.put(`${RUTA}/:cicloId`, {
    schema: { ...conId, body: esquemaEdicionDeCiclo },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.post(`${RUTA}/:cicloId/siembra`, {
    schema: { ...conId, body: esquemaSiembra },
    preHandler: editar,
    handler: controlador.sembrar,
  });
  app.delete(`${RUTA}/:cicloId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
  app.post(`${RUTA}/:cicloId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDeCiclo },
    preHandler: anular,
    handler: controlador.anular,
  });
}

export function rutasCiclos(
  controlador: CiclosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.ciclos.ver' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeCiclos },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:cicloId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
