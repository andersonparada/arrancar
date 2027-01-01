import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { VER_PRECIOS } from '../permisos.js';
import type { FacturasControlador } from './facturas.controlador.js';
import * as esquemas from './facturas.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Órdenes de compra'];
const DEL_DOCUMENTO = '/compras/facturas/:documentoId';
const conDocumento = { tags, params: esquemas.esquemaDelDocumento };

/** Ligar y aceptar muestran y deciden sobre montos: piden además ver los precios. */
const conPrecios = (accion: string) =>
  proteger({
    permiso: `compras.facturas.${accion}`,
    ademas: { permiso: VER_PRECIOS, mensaje: 'Para esto también necesita ver los precios.' },
  });

function rutasDeConsulta(app: Aplicacion, controlador: FacturasControlador) {
  app.get('/compras/facturas/por-ligar', {
    schema: { tags, querystring: esquemas.esquemaDeLasPorLigar },
    preHandler: conPrecios('ligar'),
    handler: controlador.porLigar,
  });
  app.get('/compras/ordenes/:ordenId/facturas', {
    schema: { tags, params: esquemas.esquemaDeLaOrden },
    preHandler: proteger({ permiso: 'compras.facturas.ver' }),
    handler: controlador.deLaOrden,
  });
  app.get(`${DEL_DOCUMENTO}/cotejo`, {
    schema: conDocumento,
    preHandler: proteger({ permiso: 'compras.facturas.ver' }),
    handler: controlador.cotejar,
  });
}

export function rutasFacturas(controlador: FacturasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    app.post(`${DEL_DOCUMENTO}/ligas`, {
      schema: { ...conDocumento, body: esquemas.esquemaLigaDeFactura },
      preHandler: conPrecios('ligar'),
      handler: controlador.ligar,
    });
    app.post('/compras/facturas/ligas/:ligaId/anular', {
      schema: { tags, params: esquemas.esquemaDeLaLiga, body: esquemas.esquemaDesligar },
      preHandler: conPrecios('ligar'),
      handler: controlador.desligar,
    });
    app.post('/compras/facturas/ligas/:ligaId/bodega', {
      schema: { tags, params: esquemas.esquemaDeLaLiga, body: esquemas.esquemaEnBodega },
      preHandler: conPrecios('ligar'),
      handler: controlador.enBodega,
    });
    app.post(`${DEL_DOCUMENTO}/aceptar-diferencias`, {
      schema: { ...conDocumento, body: esquemas.esquemaAceptar },
      preHandler: conPrecios('aceptar-diferencias'),
      handler: controlador.aceptar,
    });
  };
}
