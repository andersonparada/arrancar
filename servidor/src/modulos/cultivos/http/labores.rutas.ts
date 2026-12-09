import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsCiclo } from './ciclos.esquemas-http.js';
import { exigirActivosFijosSiHayMaquina } from './exigir-activos-fijos.js';
import type { LaboresControlador } from './labores.controlador.js';
import {
  esquemaAnulacionDeLabor,
  esquemaFiltrosDeLabores,
  esquemaLabor,
  esquemaParamsLabor,
} from './labores.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/labores';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: Aplicacion, controlador: LaboresControlador) {
  const ver = proteger({ permiso: 'cultivos.labores.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeLabores },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:laborId`, {
    schema: { tags: etiquetas, params: esquemaParamsLabor },
    preHandler: ver,
    handler: controlador.obtener,
  });
  app.get('/cultivos/campo/recientes', {
    schema: { tags: etiquetas },
    preHandler: ver,
    handler: controlador.recientes,
  });
}

/** El auxiliar de costos es dinero: la ruta exige además `costos.ver`. */
function rutaDeCostos(app: Aplicacion, controlador: LaboresControlador) {
  app.get('/cultivos/ciclos/:cicloId/costos', {
    schema: { tags: etiquetas, params: esquemaParamsCiclo },
    preHandler: [proteger({ permiso: 'cultivos.ciclos.ver' }), proteger({ permiso: 'cultivos.costos.ver' })],
    handler: controlador.costos,
  });
}

/** Las labores, la pantalla del campo y el auxiliar de costos del ciclo. */
export function rutasLabores(controlador: LaboresControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutaDeCostos(app, controlador);
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaLabor },
      preHandler: [proteger({ permiso: 'cultivos.labores.crear' }), exigirActivosFijosSiHayMaquina],
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:laborId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsLabor, body: esquemaAnulacionDeLabor },
      preHandler: proteger({ permiso: 'cultivos.labores.anular' }),
      handler: controlador.anular,
    });
  };
}
