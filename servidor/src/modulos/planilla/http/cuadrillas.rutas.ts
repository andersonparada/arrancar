import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { CuadrillasControlador } from './cuadrillas.controlador.js';
import {
  esquemaCierre,
  esquemaConsultaDeCuadrillas,
  esquemaCuadrilla,
  esquemaParamsCuadrilla,
  esquemaReapertura,
} from './cuadrillas.esquemas-http.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/cuadrillas';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'cuadrillas',
  permisos: { importar: 'planilla.cuadrillas.importar', exportar: 'planilla.cuadrillas.exportar' },
};
const conId = { tags: etiquetas, params: esquemaParamsCuadrilla };

function rutasDeEscritura(app: Aplicacion, controlador: CuadrillasControlador) {
  const editar = proteger({ permiso: 'planilla.cuadrillas.editar' });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaCuadrilla },
    preHandler: proteger({ permiso: 'planilla.cuadrillas.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:cuadrillaId`, {
    schema: { ...conId, body: esquemaCuadrilla },
    preHandler: editar,
    handler: controlador.editar,
  });
  app.delete(`${RUTA}/:cuadrillaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.cuadrillas.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Cerrar y reabrir son editar. */
function rutasDeEstado(app: Aplicacion, controlador: CuadrillasControlador) {
  const editar = proteger({ permiso: 'planilla.cuadrillas.editar' });
  app.post(`${RUTA}/:cuadrillaId/cerrar`, {
    schema: { ...conId, body: esquemaCierre },
    preHandler: editar,
    handler: controlador.cerrar,
  });
  app.post(`${RUTA}/:cuadrillaId/reabrir`, {
    schema: { ...conId, body: esquemaReapertura },
    preHandler: editar,
    handler: controlador.reabrir,
  });
}

/** El Excel lleva las tarifas de los contratistas: pide además `planilla.montos.ver`, como el de los puestos. */
function exigirMontosParaElExcel(app: Aplicacion) {
  app.addHook('onRoute', (ruta) => {
    if (!/\/(exportar|plantilla|importar)$/.test(ruta.url)) return;
    ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontos];
  });
}

async function exigirVerMontos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS)) {
    throw new AccesoDenegado(
      'Para llevar las cuadrillas a Excel o traerlas necesita el permiso de ver montos de la planilla.',
    );
  }
}

export function rutasCuadrillas(
  controlador: CuadrillasControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.cuadrillas.ver' });
    exigirMontosParaElExcel(app);
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaConsultaDeCuadrillas },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:cuadrillaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeEstado(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
