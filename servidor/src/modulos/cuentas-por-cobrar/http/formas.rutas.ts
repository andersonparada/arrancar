import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { FormasControlador } from './formas.controlador.js';
import { esquemaForma, esquemaFormaNueva, esquemaParamsForma } from './formas.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/formas';
/** Las formas solo se exportan: son pocas y llevan configuración y permisos propios (§15.3). */
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'formas-de-venta',
  permisos: { exportar: 'cuentas-por-cobrar.formas.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsForma };

/** Cada acción de escritura exige su propio permiso; en una empresa inscrita, el caso de uso pide además el de control. */
function rutasDeEscritura(app: Aplicacion, controlador: FormasControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaFormaNueva },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.formas.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:formaId`, {
    schema: { ...conId, body: esquemaForma },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.formas.editar' }),
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:formaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.formas.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasFormas(
  controlador: FormasControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.formas.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:formaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
