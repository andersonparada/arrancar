import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { RetencionesControlador } from './retenciones.controlador.js';
import {
  esquemaAnulacionDePagoDeRetencion,
  esquemaComprobante,
  esquemaConsultaDeDestino,
  esquemaFiltroDePagos,
  esquemaPagoDeRetencion,
  esquemaParamsDePagoDeRetencion,
} from './retenciones.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Planilla'];
const RETENCIONES = '/planilla/retenciones';
const PAGOS = `${RETENCIONES}/pagos`;

/** Las cadenas de guardias se arman al registrar las rutas, cuando el registro de módulos ya existe. */
const guardias = () => ({
  ver: proteger({ permiso: 'planilla.retenciones.ver' }),
  pagar: proteger({ permiso: 'planilla.retenciones.pagar' }),
  anular: proteger({ permiso: 'planilla.retenciones.anular' }),
});

function rutasDeLosPagos(app: Aplicacion, controlador: RetencionesControlador) {
  const { ver, pagar, anular } = guardias();
  const conId = { tags, params: esquemaParamsDePagoDeRetencion };
  app.get(PAGOS, { schema: { tags, querystring: esquemaFiltroDePagos }, preHandler: ver, handler: controlador.pagos });
  app.post(PAGOS, { schema: { tags, body: esquemaPagoDeRetencion }, preHandler: pagar, handler: controlador.pagar });
  app.get(`${PAGOS}/:pagoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.put(`${PAGOS}/:pagoId/comprobante`, {
    schema: { ...conId, body: esquemaComprobante },
    preHandler: pagar,
    handler: controlador.comprobante,
  });
  app.post(`${PAGOS}/:pagoId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDePagoDeRetencion },
    preHandler: anular,
    handler: controlador.anular,
  });
}

/** Lo retenido para terceros y su entrega (§43). */
export function rutasDeRetenciones(controlador: RetencionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RETENCIONES, { schema: { tags }, preHandler: guardias().ver, handler: controlador.listar });
    app.get(`${RETENCIONES}/destino`, {
      schema: { tags, querystring: esquemaConsultaDeDestino },
      preHandler: guardias().pagar,
      handler: controlador.destino,
    });
    rutasDeLosPagos(app, controlador);
  };
}
