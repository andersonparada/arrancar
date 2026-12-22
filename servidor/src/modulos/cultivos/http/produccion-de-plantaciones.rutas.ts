import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { exigirActivosFijosParaPlantaciones } from './exigir-activos-fijos-para-plantaciones.js';
import { esquemaParamsPlantacion } from './plantaciones.esquemas-http.js';
import type { ProduccionDePlantacionesControlador } from './produccion-de-plantaciones.controlador.js';
import {
  esquemaAnulacionDeInicio,
  esquemaInicioDeProduccion,
  esquemaRetiro,
} from './produccion-de-plantaciones.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/plantaciones/:plantacionId';

/**
 * El paso de una plantación a producción, su deshecho y su retiro. Cada acción exige su permiso y, después de él, que
 * Activos fijos esté activo: la plantación productiva se deprecia allá (CU-P3 = a).
 */
export function rutasProduccionDePlantaciones(controlador: ProduccionDePlantacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(`${RUTA}/iniciar-produccion`, {
      schema: { tags: etiquetas, params: esquemaParamsPlantacion, body: esquemaInicioDeProduccion },
      preHandler: [
        proteger({ permiso: 'cultivos.plantaciones.iniciar-produccion' }),
        exigirActivosFijosParaPlantaciones,
      ],
      handler: controlador.iniciar,
    });
    app.post(`${RUTA}/anular-inicio`, {
      schema: { tags: etiquetas, params: esquemaParamsPlantacion, body: esquemaAnulacionDeInicio },
      preHandler: [
        proteger({ permiso: 'cultivos.plantaciones.iniciar-produccion' }),
        exigirActivosFijosParaPlantaciones,
      ],
      handler: controlador.anularInicio,
    });
    app.post(`${RUTA}/retirar`, {
      schema: { tags: etiquetas, params: esquemaParamsPlantacion, body: esquemaRetiro },
      preHandler: [proteger({ permiso: 'cultivos.plantaciones.retirar' }), exigirActivosFijosParaPlantaciones],
      handler: controlador.retirar,
    });
  };
}
