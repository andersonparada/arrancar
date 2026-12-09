import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { MediosDePagoControlador } from './medios-de-pago.controlador.js';
import { esquemaMedioDePago, esquemaParamsMedioDePago } from './medios-de-pago.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/medios-de-pago';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'medios-de-pago',
  permisos: {
    importar: 'cuentas-por-cobrar.medios-de-pago.importar',
    exportar: 'cuentas-por-cobrar.medios-de-pago.exportar',
  },
};

const conId = { tags: etiquetas, params: esquemaParamsMedioDePago };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: MediosDePagoControlador) {
  const crear = proteger({ permiso: 'cuentas-por-cobrar.medios-de-pago.crear' });
  const editar = proteger({ permiso: 'cuentas-por-cobrar.medios-de-pago.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaMedioDePago },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:medioDePagoId`, {
    schema: { ...conId, body: esquemaMedioDePago },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:medioDePagoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.medios-de-pago.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasMediosDePago(
  controlador: MediosDePagoControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.medios-de-pago.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:medioDePagoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
