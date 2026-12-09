import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { JornalerosControlador } from './jornaleros.controlador.js';
import { esquemaJornalero, esquemaParamsJornalero } from './jornaleros.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/jornaleros';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'jornaleros',
  permisos: { importar: 'cultivos.jornaleros.importar', exportar: 'cultivos.jornaleros.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsJornalero };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: JornalerosControlador) {
  const crear = proteger({ permiso: 'cultivos.jornaleros.crear' });
  const editar = proteger({ permiso: 'cultivos.jornaleros.editar' });
  const eliminar = proteger({ permiso: 'cultivos.jornaleros.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaJornalero },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:jornaleroId`, {
    schema: { ...conId, body: esquemaJornalero },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:jornaleroId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasJornaleros(
  controlador: JornalerosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.jornaleros.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:jornaleroId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
