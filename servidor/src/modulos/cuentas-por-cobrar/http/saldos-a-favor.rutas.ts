import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { SaldosAFavorControlador } from './saldos-a-favor.controlador.js';
import {
  esquemaAnularCobro,
  esquemaAplicarSaldo,
  esquemaCruzarSaldo,
  esquemaMotivo,
  esquemaParamsDeCliente,
  esquemaParamsDeId,
} from './saldos.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Ver, aplicar, cruzar y quitar el saldo a favor, y anular un cobro. */
export function rutasDeSaldosAFavor(controlador: SaldosAFavorControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/clientes/:clienteId/saldo-a-favor', {
      schema: { tags, params: esquemaParamsDeCliente },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.ver' }),
      handler: controlador.ver,
    });
    await app.register(sobreRecibos(controlador));
    app.post('/cuentas-por-cobrar/aplicaciones-de-cobros/:id/quitar', {
      schema: { tags, params: esquemaParamsDeId, body: esquemaMotivo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.aplicar' }),
      handler: controlador.quitar,
    });
  };
}

function sobreRecibos(controlador: SaldosAFavorControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/cuentas-por-cobrar/cobros/:id/aplicar', {
      schema: { tags, params: esquemaParamsDeId, body: esquemaAplicarSaldo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.aplicar' }),
      handler: controlador.aplicar,
    });
    app.post('/cuentas-por-cobrar/cobros/:id/cruzar', {
      schema: { tags, params: esquemaParamsDeId, body: esquemaCruzarSaldo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.cruzar-clases' }),
      handler: controlador.cruzar,
    });
    app.post('/cuentas-por-cobrar/cobros/:id/anular', {
      schema: { tags, params: esquemaParamsDeId, body: esquemaAnularCobro },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.anular' }),
      handler: controlador.anular,
    });
  };
}
