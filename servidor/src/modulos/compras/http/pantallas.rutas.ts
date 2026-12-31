import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { VER_PRECIOS } from '../permisos.js';
import { esquemaParamsOrden } from './ordenes.esquemas-http.js';
import type { PantallasControlador } from './pantallas.controlador.js';
import { esquemaCorreo, esquemaProveedor } from './pantallas.esquemas-http.js';

const tags = ['Órdenes de compra'];
const RUTA = '/compras/ordenes';
const UNA = `${RUTA}/:ordenId`;
const conId = { tags, params: esquemaParamsOrden };

/** La orden en PDF y su envío al proveedor. */
function rutasDelPapel(controlador: PantallasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${UNA}/pdf`, {
      schema: conId,
      preHandler: proteger({ permiso: 'compras.ordenes.ver' }),
      handler: controlador.pdf,
    });
    app.get(`${UNA}/envio`, {
      schema: conId,
      preHandler: proteger({ permiso: 'compras.ordenes.enviar' }),
      handler: controlador.envio,
    });
    app.post(`${UNA}/correo`, {
      schema: { ...conId, body: esquemaCorreo },
      preHandler: proteger({
        permiso: 'compras.ordenes.enviar',
        ademas: { permiso: VER_PRECIOS, mensaje: 'La orden lleva precios: también necesita verlos.' },
      }),
      handler: controlador.correo,
    });
  };
}

export function rutasDePantallas(controlador: PantallasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'compras.ordenes.ver' });

    app.get(`${RUTA}/opciones`, { schema: { tags }, preHandler: ver, handler: controlador.opciones });
    app.get(`${RUTA}/anteriores`, {
      schema: { tags, querystring: esquemaProveedor },
      preHandler: ver,
      handler: controlador.anteriores,
    });
    app.register(rutasDelPapel(controlador));
  };
}
