import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ImpresionControlador } from './impresion.controlador.js';
import {
  esquemaConsultaDeCertificado,
  esquemaConsultaDeRecibosEnPdf,
  esquemaParamsRelacion,
} from './impresion.esquemas-http.js';
import { limitarImpresos } from './limite-de-impresos.js';
import { esquemaParamsNovedad } from './novedades.esquemas-http.js';
import { esquemaParamsPlanilla } from './planillas.esquemas-http.js';

const etiquetas = ['Planilla'];
const conId = { tags: etiquetas, params: esquemaParamsPlanilla };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const PDF = { clave: 'pdf', maximo: 10 } as const;

/** Los recibos y las constancias de liquidación en PDF (`planilla.planillas.ver` y ver montos). */
function rutasDePdf(app: Aplicacion, controlador: ImpresionControlador) {
  const preHandler = [proteger({ permiso: 'planilla.planillas.ver' }), limitarImpresos(app, PDF)];
  const schema = { ...conId, querystring: esquemaConsultaDeRecibosEnPdf };
  app.get('/planilla/planillas/:planillaId/recibos.pdf', { schema, preHandler, handler: controlador.recibosEnPdf });
  app.get('/planilla/planillas/:planillaId/constancias.pdf', {
    schema,
    preHandler,
    handler: controlador.constanciasEnPdf,
  });
}

/** Las constancias de vacaciones: sin dinero, así que no piden ver montos. */
function rutasDeVacaciones(app: Aplicacion, controlador: ImpresionControlador) {
  app.get('/planilla/planillas/:planillaId/constancias-de-vacaciones.pdf', {
    schema: conId,
    preHandler: [proteger({ permiso: 'planilla.planillas.ver' }), limitarImpresos(app, PDF)],
    handler: controlador.vacacionesDeLaPlanilla,
  });
  app.get('/planilla/vacaciones/:novedadId/constancia.pdf', {
    schema: { tags: etiquetas, params: esquemaParamsNovedad },
    preHandler: [proteger({ permiso: 'planilla.novedades.ver' }), limitarImpresos(app, PDF)],
    handler: controlador.vacacionesDelGoce,
  });
}

/** El certificado de trabajo de una relación terminada (CT art. 87): `planilla.trabajadores.ver` y ver montos. */
function rutaDelCertificado(app: Aplicacion, controlador: ImpresionControlador) {
  app.get('/planilla/relaciones/:relacionId/certificado-de-trabajo.pdf', {
    schema: { tags: etiquetas, params: esquemaParamsRelacion, querystring: esquemaConsultaDeCertificado },
    preHandler: [proteger({ permiso: 'planilla.trabajadores.ver' }), limitarImpresos(app, PDF)],
    handler: controlador.certificadoEnPdf,
  });
}

/** El reporte de la planilla del período (`planilla.reportes.ver` y `.exportar`). */
function rutasDelReporte(app: Aplicacion, controlador: ImpresionControlador) {
  const reporte = '/planilla/reportes/planilla-del-periodo/:planillaId';
  app.get(reporte, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.reportes.ver' }),
    handler: controlador.reporte,
  });
  app.get(`${reporte}/exportar`, {
    schema: conId,
    preHandler: [
      proteger({ permiso: 'planilla.reportes.exportar' }),
      limitarImpresos(app, { clave: 'reporte', maximo: 10 }),
    ],
    handler: controlador.exportar,
  });
}

/**
 * Recibos y constancias en PDF y reporte de la planilla del período. Todos exigen además ver montos y tienen límite de
 * solicitudes por usuario (S17).
 */
export const rutasDeImpresion =
  (controlador: ImpresionControlador): FastifyPluginAsyncZod =>
  async (app) => {
    rutasDePdf(app, controlador);
    rutasDeVacaciones(app, controlador);
    rutaDelCertificado(app, controlador);
    rutasDelReporte(app, controlador);
  };
