import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { PERMISO_POR_TIPO } from '../aplicacion/acciones-de-solicitud.js';
import type { SolicitudesControlador } from './solicitudes.controlador.js';
import { exigirVerTercerosSiSeIndica } from './permiso-de-terceros.js';
import { esquemaSolicitud, type SolicitudSolicitada } from './solicitudes.esquemas-http.js';
import {
  esquemaDeLaBandeja,
  esquemaDeLaSolicitud,
  esquemaDeMotivo,
  esquemaDeReferencia,
  esquemaDelReporteDeSolicitudes,
} from './solicitudes-resolucion.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Bancos'];
const RUTA = '/bancos/solicitudes';
const RUTA_DEL_REPORTE = `${RUTA}/reporte`;
const params = esquemaDeLaSolicitud;
const EN_EXCEL = {
  ruta: RUTA_DEL_REPORTE,
  archivo: 'solicitudes-de-pago',
  permisos: { exportar: 'bancos.solicitudes.exportar' },
};

async function exigirElPermisoDelTipo(solicitud: FastifyRequest<{ Body: SolicitudSolicitada }>): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_POR_TIPO[solicitud.body.tipo])) throw new AccesoDenegado();
}

/** Solicitar usa el permiso de la acción que se pide aprobar: quien puede registrarla directo puede solicitarla. */
function rutaDeSolicitar(app: Aplicacion, controlador: SolicitudesControlador): void {
  app.post(RUTA, {
    schema: { tags, body: esquemaSolicitud },
    preHandler: [proteger({ modulo: 'bancos' }), exigirElPermisoDelTipo, exigirVerTercerosSiSeIndica],
    handler: controlador.solicitar,
  });
}

/** Ver la bandeja, el reporte y la ficha: `solicitudes.ver`; llevarse el reporte a Excel, `solicitudes.exportar`. */
function rutasDeConsulta(
  app: Aplicacion,
  controlador: SolicitudesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): void {
  const preHandler = proteger({ permiso: 'bancos.solicitudes.ver' });
  app.get(RUTA, { schema: { tags, querystring: esquemaDeLaBandeja }, preHandler, handler: controlador.listar });
  app.get(RUTA_DEL_REPORTE, {
    schema: { tags, querystring: esquemaDelReporteDeSolicitudes },
    preHandler,
    handler: controlador.reporte,
  });
  app.get(`${RUTA}/cambios-de-controles`, {
    schema: { tags },
    preHandler: proteger({ permiso: 'bancos.solicitudes.aprobar' }),
    handler: controlador.cambiosDeControles,
  });
  rutasDeIntercambio(app, { ...EN_EXCEL, intercambio, filtro: esquemaDelReporteDeSolicitudes });
  app.get(`${RUTA}/:id`, { schema: { tags, params }, preHandler, handler: controlador.obtener });
}

/**
 * Aprobar y rechazar: `solicitudes.aprobar`; cancelar: el permiso de la acción (lo revisa el caso de uso según el
 * tipo); la referencia del banco: `solicitudes.registrar-referencia`.
 */
function rutasDeResolucion(app: Aplicacion, controlador: SolicitudesControlador): void {
  const aprobar = proteger({ permiso: 'bancos.solicitudes.aprobar' });
  app.post(`${RUTA}/:id/aprobar`, { schema: { tags, params }, preHandler: aprobar, handler: controlador.aprobar });
  app.post(`${RUTA}/:id/rechazar`, {
    schema: { tags, params, body: esquemaDeMotivo },
    preHandler: aprobar,
    handler: controlador.rechazar,
  });
  app.post(`${RUTA}/:id/cancelar`, {
    schema: { tags, params, body: esquemaDeMotivo },
    preHandler: proteger({ modulo: 'bancos' }),
    handler: controlador.cancelar,
  });
  app.post(`${RUTA}/:id/referencia`, {
    schema: { tags, params, body: esquemaDeReferencia },
    preHandler: proteger({ permiso: 'bancos.solicitudes.registrar-referencia' }),
    handler: controlador.referencia,
  });
}

export function rutasSolicitudes(
  controlador: SolicitudesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    rutaDeSolicitar(app, controlador);
    rutasDeConsulta(app, controlador, intercambio);
    rutasDeResolucion(app, controlador);
  };
}
