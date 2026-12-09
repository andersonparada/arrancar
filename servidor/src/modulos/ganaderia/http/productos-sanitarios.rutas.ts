import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ProductosSanitariosControlador } from './productos-sanitarios.controlador.js';
import { esquemaProductoSanitario, esquemaParamsProductoSanitario } from './productos-sanitarios.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/productos-sanitarios';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'productos-sanitarios',
  permisos: {
    importar: 'ganaderia.productos-sanitarios.importar',
    exportar: 'ganaderia.productos-sanitarios.exportar',
  },
};

const conId = { tags: etiquetas, params: esquemaParamsProductoSanitario };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: ProductosSanitariosControlador) {
  const crear = proteger({ permiso: 'ganaderia.productos-sanitarios.crear' });
  const editar = proteger({ permiso: 'ganaderia.productos-sanitarios.editar' });
  const eliminar = proteger({ permiso: 'ganaderia.productos-sanitarios.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaProductoSanitario },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:productoSanitarioId`, {
    schema: { ...conId, body: esquemaProductoSanitario },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:productoSanitarioId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasProductosSanitarios(
  controlador: ProductosSanitariosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.productos-sanitarios.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:productoSanitarioId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
