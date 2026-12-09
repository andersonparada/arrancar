import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { VariedadesControlador } from './variedades.controlador.js';
import { esquemaParamsDeCultivo, esquemaParamsVariedad, esquemaVariedad } from './variedades.esquemas-http.js';

const etiquetas = ['Cultivos'];
const EN_EXCEL = {
  ruta: '/cultivos/variedades',
  archivo: 'variedades',
  permisos: { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' },
};
const RUTA = '/cultivos/cultivos/:cultivoId/variedades';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeUnCultivo(app: Aplicacion, controlador: VariedadesControlador) {
  app.get(RUTA, {
    schema: { tags: etiquetas, params: esquemaParamsDeCultivo },
    preHandler: proteger({ permiso: 'cultivos.cultivos.ver' }),
    handler: controlador.listar,
  });
  app.post(RUTA, {
    schema: { tags: etiquetas, params: esquemaParamsDeCultivo, body: esquemaVariedad },
    preHandler: proteger({ permiso: 'cultivos.cultivos.editar' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:variedadId`, {
    schema: { tags: etiquetas, params: esquemaParamsVariedad, body: esquemaVariedad },
    preHandler: proteger({ permiso: 'cultivos.cultivos.editar' }),
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:variedadId`, {
    schema: { tags: etiquetas, params: esquemaParamsVariedad },
    preHandler: proteger({ permiso: 'cultivos.cultivos.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Las variedades son parte del catálogo de cultivos y usan sus permisos. */
export function rutasVariedades(
  controlador: VariedadesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
    rutasDeUnCultivo(app, controlador);
  };
}
