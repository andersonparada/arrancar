import type { FastifyInstance, FastifyRequest } from 'fastify';
import { contextoDe, empresaActivaDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { respuestaDeLimiteExcedido } from '../../core/compartido/http/limite-de-solicitudes.js';

/** Repetir una prueba puede bloquear la credencial en el certificador o gastar el servicio. */
export const PRUEBAS_POR_MINUTO_Y_USUARIO = 10;
export const PRUEBAS_POR_MINUTO_Y_CUENTA = 30;

interface Tope {
  maximo: number;
  clave: (solicitud: FastifyRequest) => string;
}

const limitar = (app: FastifyInstance, { maximo, clave }: Tope) =>
  app.rateLimit({
    max: maximo,
    timeWindow: '1 minute',
    keyGenerator: clave,
    errorResponseBuilder: () => respuestaDeLimiteExcedido(),
  });

/** Por usuario y por cuenta; van después de `proteger` y se crean una sola vez para que las rutas cuenten juntas. */
export const limitarPruebas = (app: FastifyInstance) => [
  limitar(app, {
    maximo: PRUEBAS_POR_MINUTO_Y_USUARIO,
    clave: (solicitud) => `probar-fel:${contextoDe(solicitud).usuario.id}`,
  }),
  limitar(app, {
    maximo: PRUEBAS_POR_MINUTO_Y_CUENTA,
    clave: (solicitud) => `probar-fel-cuenta:${empresaActivaDe(solicitud).cuentaId}`,
  }),
];
