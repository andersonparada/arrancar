import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { BajasControlador } from './bajas.controlador.js';
import { esquemaBaja, esquemaFiltroDeBajas, esquemaParamsBaja } from './bajas.esquemas-http.js';
import { esquemaAnulacion } from './compras.esquemas-http.js';
import type { DocumentosDeRespaldoControlador } from './documentos-de-respaldo.controlador.js';
import { rutasDeDocumentosDe } from './documentos-de-respaldo.rutas.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/bajas';
const conId = { tags: etiquetas, params: esquemaParamsBaja };

type App = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLecturaYCambios(app: App, controlador: BajasControlador): void {
  const ver = proteger({ permiso: 'ganaderia.bajas.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeBajas },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:bajaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaBaja },
    preHandler: proteger({ permiso: 'ganaderia.bajas.crear' }),
    handler: controlador.registrar,
  });
  app.post(`${RUTA}/:bajaId/anulacion`, {
    schema: { ...conId, body: esquemaAnulacion },
    preHandler: proteger({ permiso: 'ganaderia.bajas.anular' }),
    handler: controlador.anular,
  });
}

/** Dar de baja y agregar sus documentos de respaldo es `.crear`; anular es `.anular`. La venta tiene sus propias rutas. */
export function rutasBajas(
  controlador: BajasControlador,
  documentos: DocumentosDeRespaldoControlador,
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLecturaYCambios(app, controlador);
    rutasDeDocumentosDe(app, documentos, {
      ruta: `${RUTA}/:bajaId`,
      tipo: 'baja',
      ver: 'ganaderia.bajas.ver',
      escribir: 'ganaderia.bajas.crear',
    });
  };
}
