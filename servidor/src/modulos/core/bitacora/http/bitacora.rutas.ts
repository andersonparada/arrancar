import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../compartido/http/guardias.js';
import { TIPOS_DE_ENTRADA, type TipoDeEntrada } from '../aplicacion/casos-uso/listar-bitacora-reciente.js';
import type { BitacoraControlador } from './bitacora.controlador.js';

const consulta = z.object({ tipo: z.enum(Object.keys(TIPOS_DE_ENTRADA) as [TipoDeEntrada]).optional() });

/** Solo soporte ve la bitácora, desde su panel de plataforma. */
export function rutasBitacora(bitacora: BitacoraControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/plataforma/bitacora', {
      schema: { tags: ['Plataforma'], querystring: consulta },
      preHandler: proteger({ soloSuperacceso: true }),
      handler: bitacora.listarReciente,
    });
  };
}
