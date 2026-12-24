import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../compartido/http/guardias.js';
import type { AvisosControlador } from './avisos.controlador.js';

const tags = ['Autenticación'];

/** Los avisos propios de la cuenta activa: no piden permiso, solo sesión y empresa. */
export function rutasAvisos(avisos: AvisosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const conSesion = proteger();
    app.get('/sesion/avisos', { schema: { tags }, preHandler: conSesion, handler: avisos.listar });
    app.post('/sesion/avisos/:id/entendido', {
      schema: { tags, params: z.object({ id: z.uuid() }) },
      preHandler: conSesion,
      handler: avisos.entender,
    });
  };
}
