import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaAnulacion, esquemaParamsDocumento } from './movimientos.esquemas-http.js';
import type { SalidasEspecialesControlador } from './salidas-especiales.controlador.js';
import { esquemaFel, esquemaSalidaEspecial } from './salidas-especiales.esquemas-http.js';

const tags = ['Inventarios'];

/** Crear, anotar la FEL (`editar`) y anular, cada una con su permiso. */
export function rutasSalidasEspeciales(controlador: SalidasEspecialesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/inventarios/salidas-especiales', {
      schema: { tags, body: esquemaSalidaEspecial },
      preHandler: proteger({ permiso: 'inventarios.salidas-especiales.crear' }),
      handler: controlador.registrar,
    });
    app.put('/inventarios/salidas-especiales/:documentoId/fel', {
      schema: { tags, params: esquemaParamsDocumento, body: esquemaFel },
      preHandler: proteger({ permiso: 'inventarios.salidas-especiales.editar' }),
      handler: controlador.anotarFel,
    });
    app.post('/inventarios/salidas-especiales/:documentoId/anular', {
      schema: { tags, params: esquemaParamsDocumento, body: esquemaAnulacion },
      preHandler: proteger({ permiso: 'inventarios.salidas-especiales.anular' }),
      handler: controlador.anular,
    });
  };
}
