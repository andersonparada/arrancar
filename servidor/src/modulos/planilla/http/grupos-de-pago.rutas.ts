import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { GruposDePagoControlador } from './grupos-de-pago.controlador.js';
import { esquemaGrupoDePago, esquemaParamsGrupoDePago } from './grupos-de-pago.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/grupos-de-pago';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'grupos-de-pago',
  permisos: { importar: 'planilla.grupos-de-pago.importar', exportar: 'planilla.grupos-de-pago.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsGrupoDePago };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: GruposDePagoControlador) {
  const crear = proteger({ permiso: 'planilla.grupos-de-pago.crear' });
  const editar = proteger({ permiso: 'planilla.grupos-de-pago.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaGrupoDePago },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:grupoDePagoId`, {
    schema: { ...conId, body: esquemaGrupoDePago },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:grupoDePagoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.grupos-de-pago.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasGruposDePago(
  controlador: GruposDePagoControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.grupos-de-pago.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:grupoDePagoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
