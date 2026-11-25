import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ContratosControlador } from './contratos.controlador.js';
import {
  esquemaAnulacionDeContrato,
  esquemaCambioDeContrato,
  esquemaContrato,
  esquemaFiltrosDeContratos,
  esquemaParamsContrato,
  esquemaTerminacionDeContrato,
} from './contratos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Parcelas'];
const RUTA = '/parcelas/contratos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'contratos-de-tenencia',
  permisos: { importar: 'parcelas.contratos.importar', exportar: 'parcelas.contratos.exportar' },
};
const conId = { tags: etiquetas, params: esquemaParamsContrato };

/** Registrar y editar. */
function rutasDeRegistro(app: Aplicacion, controlador: ContratosControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaContrato },
    preHandler: proteger({ permiso: 'parcelas.contratos.crear' }),
    handler: controlador.registrar,
  });
  app.put(`${RUTA}/:contratoId`, {
    schema: { ...conId, body: esquemaCambioDeContrato },
    preHandler: proteger({ permiso: 'parcelas.contratos.editar' }),
    handler: controlador.editar,
  });
}

/** Terminar, anular y eliminar: cada acción exige su propio permiso. */
function rutasDeCierre(app: Aplicacion, controlador: ContratosControlador) {
  app.post(`${RUTA}/:contratoId/terminar`, {
    schema: { ...conId, body: esquemaTerminacionDeContrato },
    preHandler: proteger({ permiso: 'parcelas.contratos.terminar' }),
    handler: controlador.terminar,
  });
  app.post(`${RUTA}/:contratoId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDeContrato },
    preHandler: proteger({ permiso: 'parcelas.contratos.anular' }),
    handler: controlador.anular,
  });
  app.delete(`${RUTA}/:contratoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'parcelas.contratos.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasContratos(
  controlador: ContratosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'parcelas.contratos.ver' });

    // Las rutas fijas del Excel se registran antes que `/:contratoId` para que no las tome como un id.
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeContratos },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:contratoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeRegistro(app, controlador);
    rutasDeCierre(app, controlador);
  };
}
