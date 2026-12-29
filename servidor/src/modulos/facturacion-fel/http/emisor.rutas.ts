import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { EmisorControlador } from './emisor.controlador.js';
import {
  esquemaCierreDeResolucion,
  esquemaDatosDelEmisor,
  esquemaMarcaDePractica,
  esquemaParamsResolucion,
  esquemaResolucion,
} from './emisor.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Facturación electrónica'];
const EMISOR = '/facturacion-fel/emisor';
const RESOLUCIONES = '/facturacion-fel/resoluciones';

function rutasDeDatos(app: Aplicacion, emisor: EmisorControlador): void {
  const ver = proteger({ permiso: 'facturacion-fel.datos-del-emisor.ver' });
  const editar = proteger({ permiso: 'facturacion-fel.datos-del-emisor.editar' });
  app.get(EMISOR, { schema: { tags }, preHandler: ver, handler: emisor.obtener });
  app.put(EMISOR, { schema: { tags, body: esquemaDatosDelEmisor }, preHandler: editar, handler: emisor.guardar });
  app.put(`${EMISOR}/practica`, {
    schema: { tags, body: esquemaMarcaDePractica },
    preHandler: proteger({
      permiso: 'facturacion-fel.practica.marcar',
      soloSuperacceso: true,
      requiereEmpresa: true,
    }),
    handler: emisor.marcarPractica,
  });
}

function rutasDeResoluciones(app: Aplicacion, emisor: EmisorControlador): void {
  const ver = proteger({ permiso: 'facturacion-fel.datos-del-emisor.ver' });
  const editar = proteger({ permiso: 'facturacion-fel.datos-del-emisor.editar' });
  app.get(RESOLUCIONES, { schema: { tags }, preHandler: ver, handler: emisor.listarResoluciones });
  app.post(RESOLUCIONES, {
    schema: { tags, body: esquemaResolucion },
    preHandler: editar,
    handler: emisor.registrarResolucion,
  });
  app.post(`${RESOLUCIONES}/:resolucionId/cerrar`, {
    schema: { tags, params: esquemaParamsResolucion, body: esquemaCierreDeResolucion },
    preHandler: editar,
    handler: emisor.cerrarResolucion,
  });
}

export function rutasDelEmisor(emisor: EmisorControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeDatos(app, emisor);
    rutasDeResoluciones(app, emisor);
  };
}
