import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { CajasControlador } from './cajas.controlador.js';
import { esquemaCaja, esquemaParamsCaja } from './cajas.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/cajas';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'cajas',
  permisos: { importar: 'cuentas-por-cobrar.cajas.importar', exportar: 'cuentas-por-cobrar.cajas.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsCaja };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: CajasControlador) {
  const crear = proteger({ permiso: 'cuentas-por-cobrar.cajas.crear' });
  const editar = proteger({ permiso: 'cuentas-por-cobrar.cajas.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaCaja },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:cajaId`, {
    schema: { ...conId, body: esquemaCaja },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:cajaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.cajas.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasCajas(
  controlador: CajasControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.cajas.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:cajaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
