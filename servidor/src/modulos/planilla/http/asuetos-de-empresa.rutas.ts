import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { AsuetosDeEmpresaControlador } from './asuetos-de-empresa.controlador.js';
import { esquemaAsuetoDeEmpresa, esquemaParamsAsuetoDeEmpresa } from './asuetos-de-empresa.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/asuetos-de-empresa';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'asuetos-de-empresa',
  permisos: { importar: 'planilla.asuetos-de-empresa.importar', exportar: 'planilla.asuetos-de-empresa.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsAsuetoDeEmpresa };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: AsuetosDeEmpresaControlador) {
  const crear = proteger({ permiso: 'planilla.asuetos-de-empresa.crear' });
  const editar = proteger({ permiso: 'planilla.asuetos-de-empresa.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaAsuetoDeEmpresa },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:asuetoDeEmpresaId`, {
    schema: { ...conId, body: esquemaAsuetoDeEmpresa },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:asuetoDeEmpresaId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.asuetos-de-empresa.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasAsuetosDeEmpresa(
  controlador: AsuetosDeEmpresaControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.asuetos-de-empresa.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:asuetoDeEmpresaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
