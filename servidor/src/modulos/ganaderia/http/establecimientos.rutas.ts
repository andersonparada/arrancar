import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { EstablecimientosControlador } from './establecimientos.controlador.js';
import { esquemaEstablecimiento, esquemaParamsEstablecimiento } from './establecimientos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/establecimientos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'establecimientos',
  permisos: { exportar: 'ganaderia.establecimientos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsEstablecimiento };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: EstablecimientosControlador) {
  const crear = proteger({ permiso: 'ganaderia.establecimientos.crear' });
  const editar = proteger({ permiso: 'ganaderia.establecimientos.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaEstablecimiento },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:establecimientoId`, {
    schema: { ...conId, body: esquemaEstablecimiento },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:establecimientoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'ganaderia.establecimientos.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasEstablecimientos(
  controlador: EstablecimientosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.establecimientos.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:establecimientoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
