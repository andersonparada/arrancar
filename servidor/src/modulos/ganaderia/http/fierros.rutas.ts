import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { FierrosControlador } from './fierros.controlador.js';
import { esquemaFierro, esquemaParamsFierro } from './fierros.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/fierros';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'fierros',
  permisos: { importar: 'ganaderia.fierros.importar', exportar: 'ganaderia.fierros.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsFierro };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: FierrosControlador) {
  const crear = proteger({ permiso: 'ganaderia.fierros.crear' });
  const editar = proteger({ permiso: 'ganaderia.fierros.editar' });
  const eliminar = proteger({ permiso: 'ganaderia.fierros.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaFierro },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:fierroId`, {
    schema: { ...conId, body: esquemaFierro },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:fierroId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasFierros(
  controlador: FierrosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.fierros.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:fierroId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
