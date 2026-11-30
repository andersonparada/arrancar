import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CostosAdicionalesControlador } from './costos-adicionales.controlador.js';
import { esquemaCostoAdicional } from './costos-adicionales.esquemas-http.js';
import { esquemaAnulacion, esquemaParamsDocumento } from './movimientos.esquemas-http.js';

const tags = ['Inventarios'];

/** Costos adicionales (flete, DAI): registrar con `costos-adicionales.crear` y anular con `costos-adicionales.anular`. */
export function rutasCostosAdicionales(controlador: CostosAdicionalesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/inventarios/costos-adicionales', {
      schema: { tags, body: esquemaCostoAdicional },
      preHandler: proteger({ permiso: 'inventarios.costos-adicionales.crear' }),
      handler: controlador.registrar,
    });
    app.post('/inventarios/costos-adicionales/:documentoId/anular', {
      schema: { tags, params: esquemaParamsDocumento, body: esquemaAnulacion },
      preHandler: proteger({ permiso: 'inventarios.costos-adicionales.anular' }),
      handler: controlador.anular,
    });
  };
}
