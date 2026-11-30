import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CortesDeTarjetaControlador } from './cortes-de-tarjeta.controlador.js';
import {
  esquemaCorreccionDeCorte,
  esquemaMotivoDeCorte,
  esquemaParamsCorte,
  esquemaParamsCuentaDeCortes,
  esquemaRegistroDeCorte,
} from './cortes-de-tarjeta.esquemas-http.js';

const etiquetas = ['Bancos'];

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: Aplicacion, controlador: CortesDeTarjetaControlador) {
  const ver = proteger({ permiso: 'bancos.conciliaciones.ver' });
  app.get('/bancos/cuentas-bancarias/:cuentaBancariaId/cortes', {
    schema: { tags: etiquetas, params: esquemaParamsCuentaDeCortes },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get('/bancos/cortes-de-tarjeta/:corteId', {
    schema: { tags: etiquetas, params: esquemaParamsCorte },
    preHandler: ver,
    handler: controlador.obtener,
  });
}

function rutasDeEscritura(app: Aplicacion, controlador: CortesDeTarjetaControlador) {
  const conciliar = proteger({ permiso: 'bancos.conciliaciones.conciliar' });
  app.post('/bancos/cortes-de-tarjeta', {
    schema: { tags: etiquetas, body: esquemaRegistroDeCorte },
    preHandler: conciliar,
    handler: controlador.registrar,
  });
  app.put('/bancos/cortes-de-tarjeta/:corteId', {
    schema: { tags: etiquetas, params: esquemaParamsCorte, body: esquemaCorreccionDeCorte },
    preHandler: conciliar,
    handler: controlador.corregir,
  });
  app.post('/bancos/cortes-de-tarjeta/:corteId/eliminar', {
    schema: { tags: etiquetas, params: esquemaParamsCorte, body: esquemaMotivoDeCorte },
    preHandler: conciliar,
    handler: controlador.eliminar,
  });
}

/**
 * Los cortes de las tarjetas de crédito (el estado de cuenta del emisor). Verlos usa `conciliaciones.ver`; registrar,
 * corregir y eliminar, `conciliaciones.conciliar` (quien concilia transcribe el estado de cuenta).
 */
export function rutasDeCortesDeTarjeta(controlador: CortesDeTarjetaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
  };
}
