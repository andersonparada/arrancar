import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { limitesDeReportes } from './limite-de-reportes-de-cartera.js';
import type { ReporteDeCartera } from './reportes-de-cartera.rutas.js';
import type { CompensacionesControlador } from './compensaciones.controlador.js';
import {
  esquemaAnularCompensacion,
  esquemaListarCompensaciones,
  esquemaParamsDeCompensacion,
  esquemaPropuestaDeCompensacion,
  esquemaRegistrarCompensacion,
} from './compensaciones.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/compensaciones';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.compensaciones.${accion}` });

/** Además del propio, los de cada mitad: si no, el permiso de compensar sería un atajo para pagar y cobrar. */
const tambien =
  (...permisos: string[]) =>
  async (solicitud: FastifyRequest): Promise<void> => {
    if (!permisos.every((clave) => solicitud.contexto?.permisos.has(clave))) throw new AccesoDenegado();
  };

const PARA_REGISTRAR = tambien('cuentas-por-pagar.pagos.emitir', 'cuentas-por-cobrar.cobros.crear');
const PARA_ANULAR = tambien('cuentas-por-pagar.pagos.anular', 'cuentas-por-cobrar.cobros.anular');
const PARA_PROPONER = tambien('cuentas-por-pagar.pagos.ver', 'cuentas-por-cobrar.documentos.ver');

/** Compensar lo que se le debe a una persona o empresa con lo que ella debe. */
export function rutasDeCompensaciones(
  controlador: CompensacionesControlador,
  reporte: ReporteDeCartera,
): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(escrituras(controlador));
    await app.register(acuerdoFirmado(controlador));
    await app.register(reporteDelPeriodo(reporte));
  };
}

function lecturas(controlador: CompensacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaListarCompensaciones },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/propuesta`, {
      schema: { tags, querystring: esquemaPropuestaDeCompensacion },
      preHandler: [permiso('crear'), PARA_PROPONER],
      handler: controlador.proponer,
    });
    app.get(`${RUTA}/:id`, {
      schema: { tags, params: esquemaParamsDeCompensacion },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
  };
}

function escrituras(controlador: CompensacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(RUTA, {
      schema: { tags, body: esquemaRegistrarCompensacion },
      preHandler: [permiso('crear'), PARA_REGISTRAR],
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:id/anular`, {
      schema: { tags, params: esquemaParamsDeCompensacion, body: esquemaAnularCompensacion },
      preHandler: [permiso('anular'), PARA_ANULAR],
      handler: controlador.anular,
    });
  };
}

/** El papel firmado: se sube una vez con el permiso de compensar y lo abre quien ve las compensaciones. */
function acuerdoFirmado(controlador: CompensacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/:id/archivo`, {
      schema: { tags, params: esquemaParamsDeCompensacion },
      preHandler: permiso('ver'),
      handler: controlador.abrirArchivo,
    });
    app.post(`${RUTA}/:id/archivo`, {
      schema: { tags, params: esquemaParamsDeCompensacion, consumes: ['multipart/form-data'] },
      preHandler: [permiso('crear'), limitarSubidas(app)],
      handler: controlador.adjuntar,
    });
  };
}

/** «Compensaciones por período»: la pantalla (que se imprime) y su Excel, con límite de solicitudes por usuario. */
function reporteDelPeriodo({ filtro, consultar, excel }: ReporteDeCartera): FastifyPluginAsyncZod {
  return async (app) => {
    const limites = limitesDeReportes(app, 'de-compensaciones');
    const ruta = `${RUTA}/reporte`;
    app.get(ruta, {
      schema: { tags, querystring: filtro },
      preHandler: [permiso('ver'), limites.consultas],
      handler: consultar as never,
    });
    rutasDeIntercambio(app, {
      ...{ ruta, archivo: 'compensaciones-por-periodo', intercambio: excel, filtro },
      permisos: { exportar: 'cuentas-por-cobrar.compensaciones.exportar' },
      guardiasDeExportar: [limites.exportaciones],
      fechaDelNombre: ({ hasta }) => (typeof hasta === 'string' ? hasta : undefined),
    });
  };
}
