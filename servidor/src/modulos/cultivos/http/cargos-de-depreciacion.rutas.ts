import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CargosDeDepreciacionControlador } from './cargos-de-depreciacion.controlador.js';
import {
  esquemaAnulacionDeCargo,
  esquemaCargosDeDepreciacion,
  esquemaFiltrosDeCargos,
  esquemaParamsCargo,
  esquemaPropuestaDeCargos,
} from './cargos-de-depreciacion.esquemas-http.js';
import { exigirActivosFijosParaCargar } from './exigir-activos-fijos-para-cargar.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/cargos-por-depreciacion';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: Aplicacion, controlador: CargosDeDepreciacionControlador) {
  const ver = proteger({ permiso: 'cultivos.cargos-por-depreciacion.ver' });
  app.get(`${RUTA}/propuesta`, {
    schema: { tags: etiquetas, querystring: esquemaPropuestaDeCargos },
    preHandler: [ver, exigirActivosFijosParaCargar],
    handler: controlador.proponer,
  });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeCargos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:cargoId`, {
    schema: { tags: etiquetas, params: esquemaParamsCargo },
    preHandler: ver,
    handler: controlador.obtener,
  });
}

/**
 * Los cargos por depreciación son dinero: además del permiso de cada ruta, el caso de uso exige `costos.ver` (S-2,
 * porque `proteger` admite un solo permiso). Proponer y cargar piden Activos fijos activo: él calcula la depreciación.
 */
export function rutasCargosDeDepreciacion(controlador: CargosDeDepreciacionControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaCargosDeDepreciacion },
      preHandler: [proteger({ permiso: 'cultivos.cargos-por-depreciacion.crear' }), exigirActivosFijosParaCargar],
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:cargoId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsCargo, body: esquemaAnulacionDeCargo },
      preHandler: proteger({ permiso: 'cultivos.cargos-por-depreciacion.anular' }),
      handler: controlador.anular,
    });
  };
}
