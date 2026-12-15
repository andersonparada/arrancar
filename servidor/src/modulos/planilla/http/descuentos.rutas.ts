import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DescuentosControlador } from './descuentos.controlador.js';
import {
  esquemaAnticipo,
  esquemaConsultaDeDescuentos,
  esquemaDescuento,
  esquemaMotivoDeDescuento,
  esquemaParamsDescuento,
} from './descuentos.esquemas-http.js';

const etiquetas = ['Planilla'];
const RUTA = '/planilla/descuentos';
const conId = { tags: etiquetas, params: esquemaParamsDescuento };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Cada acción exige su permiso; un anticipo además se paga, y quien lo registra ve montos (lo revisa el caso de uso). */
export function rutasDeDescuentos(controlador: DescuentosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
    rutasDeCierre(app, controlador);
    app.post('/planilla/anticipos', {
      schema: { tags: etiquetas, body: esquemaAnticipo },
      preHandler: proteger({ permiso: 'planilla.anticipos.pagar' }),
      handler: controlador.anticipo,
    });
  };
}

function rutasDeLectura(app: Aplicacion, controlador: DescuentosControlador): void {
  const ver = proteger({ permiso: 'planilla.descuentos.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDeDescuentos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:descuentoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
}

function rutasDeEscritura(app: Aplicacion, controlador: DescuentosControlador): void {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:descuentoId`, {
    schema: { ...conId, body: esquemaDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.editar' }),
    handler: controlador.editar,
  });
}

function rutasDeCierre(app: Aplicacion, controlador: DescuentosControlador): void {
  app.post(`${RUTA}/:descuentoId/terminar`, {
    schema: { ...conId, body: esquemaMotivoDeDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.editar' }),
    handler: controlador.terminar,
  });
  app.post(`${RUTA}/:descuentoId/anular`, {
    schema: { ...conId, body: esquemaMotivoDeDescuento },
    preHandler: proteger({ permiso: 'planilla.descuentos.anular' }),
    handler: controlador.anular,
  });
}
