import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaMotivo, esquemaParamsOrden } from './ordenes.esquemas-http.js';
import type { RecepcionesControlador } from './recepciones.controlador.js';
import { esquemaParamsRecepcion, esquemaRecepcion } from './recepciones.esquemas-http.js';

const tags = ['Órdenes de compra'];
const DE_LA_ORDEN = '/compras/ordenes/:ordenId';
const conOrden = { tags, params: esquemaParamsOrden };

/** Recibir pide además ver la orden. */
const anotar = () =>
  proteger({
    permiso: 'compras.recepciones.crear',
    ademas: { permiso: 'compras.ordenes.ver', mensaje: 'Para recibir también necesita ver las órdenes.' },
  });

export function rutasRecepciones(controlador: RecepcionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${DE_LA_ORDEN}/por-recibir`, {
      schema: conOrden,
      preHandler: anotar(),
      handler: controlador.porRecibir,
    });
    app.get(`${DE_LA_ORDEN}/recepciones`, {
      schema: conOrden,
      preHandler: proteger({ permiso: 'compras.recepciones.ver' }),
      handler: controlador.listar,
    });
    app.post(`${DE_LA_ORDEN}/recepciones`, {
      schema: { ...conOrden, body: esquemaRecepcion },
      preHandler: anotar(),
      handler: controlador.registrar,
    });
    app.post('/compras/recepciones/:recepcionId/anular', {
      schema: { tags, params: esquemaParamsRecepcion, body: esquemaMotivo },
      preHandler: proteger({ permiso: 'compras.recepciones.anular' }),
      handler: controlador.anular,
    });
  };
}
