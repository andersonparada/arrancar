import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { MostradorControlador } from './mostrador.controlador.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/mostrador';

/** Quien solo puede vender lee lo que necesita para hacerlo, sin los permisos de cada catálogo. */
export function rutasMostrador(controlador: MostradorControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const vender = proteger({ permiso: 'cuentas-por-cobrar.ventas.crear' });
    const opciones = { schema: { tags: etiquetas }, preHandler: vender };

    app.get(RUTA, { ...opciones, handler: controlador.catalogo });
    app.get(`${RUTA}/menu`, { ...opciones, handler: controlador.menu });
  };
}
