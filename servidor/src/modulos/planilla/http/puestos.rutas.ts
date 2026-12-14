import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { PERMISO_VER_MONTOS, type PuestosControlador } from './puestos.controlador.js';
import { esquemaConsultaDePropuesta, esquemaParamsPuesto, esquemaPuesto } from './puestos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/puestos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'puestos',
  permisos: { importar: 'planilla.puestos.importar', exportar: 'planilla.puestos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsPuesto };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: PuestosControlador) {
  const editar = proteger({ permiso: 'planilla.puestos.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaPuesto },
    preHandler: proteger({ permiso: 'planilla.puestos.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:puestoId`, {
    schema: { ...conId, body: esquemaPuesto },
    preHandler: editar,
    handler: controlador.editar,
  });
  app.post(`${RUTA}/:puestoId/inactivar`, { schema: conId, preHandler: editar, handler: controlador.inactivar });
  app.post(`${RUTA}/:puestoId/reactivar`, { schema: conId, preHandler: editar, handler: controlador.reactivar });
  app.delete(`${RUTA}/:puestoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.puestos.eliminar' }),
    handler: controlador.eliminar,
  });
}

/**
 * El Excel lleva el salario y los valores de cada puesto: bajar la plantilla, exportar e importar piden además
 * `planilla.montos.ver`. La guardia va al final de la cadena de la ruta (`onRoute`), así que quien no entró o no tiene
 * el permiso del recurso sigue viendo 401 o 403 como siempre.
 */
function exigirMontosParaElExcel(app: Aplicacion) {
  app.addHook('onRoute', (ruta) => {
    if (!/\/(exportar|plantilla|importar)$/.test(ruta.url)) return;
    ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontos];
  });
}

async function exigirVerMontos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS)) {
    throw new AccesoDenegado(
      'Para llevar los puestos a Excel o traerlos necesita el permiso de ver montos de la planilla.',
    );
  }
}

export function rutasPuestos(
  controlador: PuestosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.puestos.ver' });

    exigirMontosParaElExcel(app);
    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/propuesta`, {
      schema: { tags: etiquetas, querystring: esquemaConsultaDePropuesta },
      preHandler: proteger({ permiso: 'planilla.puestos.crear' }),
      handler: controlador.proponer,
    });
    app.get(`${RUTA}/:puestoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
