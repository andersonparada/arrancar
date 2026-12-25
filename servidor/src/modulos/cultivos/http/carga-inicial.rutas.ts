import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CargaInicialControlador } from './carga-inicial.controlador.js';
import {
  esquemaActivoExistente,
  esquemaCorreccionDeSaldoInicial,
  esquemaMotivoDeCarga,
  esquemaSaldoInicial,
} from './carga-inicial.esquemas-http.js';
import { esquemaParamsCiclo } from './ciclos.esquemas-http.js';
import { exigirActivosFijosParaPlantaciones } from './exigir-activos-fijos-para-plantaciones.js';
import { esquemaParamsPlantacion } from './plantaciones.esquemas-http.js';

const etiquetas = ['Cultivos'];

/** Cargar, corregir y quitar un saldo inicial tocan costo sin documento: su permiso y, además, `costos.ver` (S-3). */
const permisosDeSaldoInicial = () => [
  proteger({ permiso: 'cultivos.ciclos.cargar-saldo-inicial' }),
  proteger({ permiso: 'cultivos.costos.ver' }),
];

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Ver, cargar, corregir y quitar el costo acumulado de un ciclo al corte. */
function rutasDeSaldoInicial(app: Aplicacion, controlador: CargaInicialControlador): void {
  app.get('/cultivos/ciclos/:cicloId/saldo-inicial', {
    schema: { tags: etiquetas, params: esquemaParamsCiclo },
    preHandler: permisosDeSaldoInicial(),
    handler: controlador.obtenerSaldo,
  });
  app.post('/cultivos/ciclos/:cicloId/saldo-inicial', {
    schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaSaldoInicial },
    preHandler: permisosDeSaldoInicial(),
    handler: controlador.cargarSaldo,
  });
  app.post('/cultivos/ciclos/:cicloId/saldo-inicial/corregir', {
    schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaCorreccionDeSaldoInicial },
    preHandler: permisosDeSaldoInicial(),
    handler: controlador.corregirSaldo,
  });
  app.post('/cultivos/ciclos/:cicloId/saldo-inicial/anular', {
    schema: { tags: etiquetas, params: esquemaParamsCiclo, body: esquemaMotivoDeCarga },
    preHandler: permisosDeSaldoInicial(),
    handler: controlador.quitarSaldo,
  });
}

/** Ver qué se puede, ligar una plantación a su activo existente y deshacer la ligadura. */
function rutasDeActivoExistente(app: Aplicacion, controlador: CargaInicialControlador): void {
  const preHandler = [
    proteger({ permiso: 'cultivos.plantaciones.iniciar-produccion' }),
    exigirActivosFijosParaPlantaciones,
  ];
  app.get('/cultivos/plantaciones/:plantacionId/carga-inicial', {
    schema: { tags: etiquetas, params: esquemaParamsPlantacion },
    preHandler,
    handler: controlador.obtenerDePlantacion,
  });
  app.post('/cultivos/plantaciones/:plantacionId/ligar-activo', {
    schema: { tags: etiquetas, params: esquemaParamsPlantacion, body: esquemaActivoExistente },
    preHandler,
    handler: controlador.ligarActivo,
  });
  app.post('/cultivos/plantaciones/:plantacionId/desligar-activo', {
    schema: { tags: etiquetas, params: esquemaParamsPlantacion, body: esquemaMotivoDeCarga },
    preHandler,
    handler: controlador.desligarActivo,
  });
}

/**
 * La carga inicial (`diseno-cultivos.md` §8): el costo acumulado de un ciclo al corte (cargarlo, corregirlo o quitarlo) y la
 * plantación que ya producía al empezar (ligarla a su activo o desligarla). Corregir y quitar solo valen con la carga abierta.
 */
export function rutasCargaInicial(controlador: CargaInicialControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeSaldoInicial(app, controlador);
    rutasDeActivoExistente(app, controlador);
  };
}
