import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CargaInicialControlador } from './carga-inicial.controlador.js';
import { esquemaActivoExistente, esquemaSaldoInicial } from './carga-inicial.esquemas-http.js';
import { esquemaParamsCiclo } from './ciclos.esquemas-http.js';
import { exigirActivosFijosParaPlantaciones } from './exigir-activos-fijos-para-plantaciones.js';
import { esquemaParamsPlantacion } from './plantaciones.esquemas-http.js';

const etiquetas = ['Cultivos'];

/**
 * La carga inicial (`diseno-cultivos.md` §8): el costo acumulado de un ciclo al corte y la plantación que ya producía al
 * empezar. El saldo crea costo contable sin documento: pide su permiso y, además, `costos.ver` (S-3).
 */
export function rutasCargaInicial(controlador: CargaInicialControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/cultivos/ciclos/:cicloId/saldo-inicial', {
      schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaSaldoInicial },
      preHandler: [
        proteger({ permiso: 'cultivos.ciclos.cargar-saldo-inicial' }),
        proteger({ permiso: 'cultivos.costos.ver' }),
      ],
      handler: controlador.cargarSaldo,
    });
    app.post('/cultivos/plantaciones/:plantacionId/ligar-activo', {
      schema: { tags: etiquetas, params: esquemaParamsPlantacion, body: esquemaActivoExistente },
      preHandler: [
        proteger({ permiso: 'cultivos.plantaciones.iniciar-produccion' }),
        exigirActivosFijosParaPlantaciones,
      ],
      handler: controlador.ligarActivo,
    });
  };
}
