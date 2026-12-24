import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { InicioControlador } from './inicio.controlador.js';
import { esquemaArmarAperturas, esquemaInicio, esquemaVistaPrevia } from './inicio.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/inicio';
/** La partida de apertura del contador: se importa y se exporta desde el inicio. */
const EN_EXCEL = {
  ruta: `${RUTA}/apertura`,
  archivo: 'partida-de-apertura',
  permisos: { importar: 'contabilidad.inicio.importar', exportar: 'contabilidad.inicio.exportar' },
};

export function rutasInicio(
  controlador: InicioControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'contabilidad.inicio.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.obtener });
    app.get(`${RUTA}/vista-previa-de-aperturas`, {
      schema: { tags: etiquetas, querystring: esquemaVistaPrevia },
      preHandler: ver,
      handler: controlador.vistaPrevia,
    });
    app.put(RUTA, {
      schema: { tags: etiquetas, body: esquemaInicio },
      preHandler: proteger({ permiso: 'contabilidad.inicio.editar' }),
      handler: controlador.guardar,
    });
    app.post(`${RUTA}/aperturas`, {
      schema: { tags: etiquetas, body: esquemaArmarAperturas },
      preHandler: proteger({ permiso: 'contabilidad.inicio.editar' }),
      handler: controlador.armarAperturas,
    });
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
