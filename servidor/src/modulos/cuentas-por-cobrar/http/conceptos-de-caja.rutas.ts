import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ConceptosDeCajaControlador } from './conceptos-de-caja.controlador.js';
import { esquemaConceptoDeCaja, esquemaParamsConceptoDeCaja } from './conceptos-de-caja.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/conceptos-de-caja';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'conceptos-de-caja',
  permisos: {
    importar: 'cuentas-por-cobrar.conceptos-de-caja.importar',
    exportar: 'cuentas-por-cobrar.conceptos-de-caja.exportar',
  },
};

const conId = { tags: etiquetas, params: esquemaParamsConceptoDeCaja };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: ConceptosDeCajaControlador) {
  const crear = proteger({ permiso: 'cuentas-por-cobrar.conceptos-de-caja.crear' });
  const editar = proteger({ permiso: 'cuentas-por-cobrar.conceptos-de-caja.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaConceptoDeCaja },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:conceptoDeCajaId`, {
    schema: { ...conId, body: esquemaConceptoDeCaja },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:conceptoDeCajaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.conceptos-de-caja.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasConceptosDeCaja(
  controlador: ConceptosDeCajaControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.conceptos-de-caja.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:conceptoDeCajaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
