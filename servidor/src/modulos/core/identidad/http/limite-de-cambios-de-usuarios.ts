import type { FastifyInstance } from 'fastify';
import { contextoDe } from '../../compartido/http/contexto-de-la-solicitud.js';
import { respuestaDeLimiteExcedido } from '../../compartido/http/limite-de-solicitudes.js';
import { DemasiadosCambiosDeUsuarios } from '../dominio/errores.js';

/** Constantes de seguridad, muy por encima de lo que se hace a mano. */
export const CAMBIOS_DE_USUARIOS_POR_MINUTO = 60;
export const CAMBIOS_DE_ROLES_POR_MINUTO = 60;
/** Cada intento cuesta comprobar la contraseña actual con la cuenta tomada, y sirve para probar contraseñas. */
export const CAMBIOS_DE_LA_PROPIA_POR_MINUTO = 10;

interface Tope {
  clave: string;
  maximo: number;
  error?: () => Error;
}

/**
 * Guardia que limita por usuario de la sesión; va después de `proteger`. Cada llamada crea su propia cuenta: para que
 * varias rutas cuenten juntas, se crea una sola vez y se comparte.
 */
function limitarPorUsuario(app: FastifyInstance, { clave, maximo, error = respuestaDeLimiteExcedido }: Tope) {
  return app.rateLimit({
    max: maximo,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `${clave}:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => error(),
  });
}

/** Las escrituras de usuarios. */
export const limitarCambiosDeUsuarios = (app: FastifyInstance) =>
  limitarPorUsuario(app, {
    clave: 'cambios-de-usuarios',
    maximo: CAMBIOS_DE_USUARIOS_POR_MINUTO,
    error: () => new DemasiadosCambiosDeUsuarios(),
  });

/** Las escrituras de roles, que también toman la cuenta un momento. */
export const limitarCambiosDeRoles = (app: FastifyInstance) =>
  limitarPorUsuario(app, { clave: 'cambios-de-roles', maximo: CAMBIOS_DE_ROLES_POR_MINUTO });

/** El cambio de la propia contraseña. */
export const limitarCambiosDeLaPropia = (app: FastifyInstance) =>
  limitarPorUsuario(app, { clave: 'cambios-de-la-propia', maximo: CAMBIOS_DE_LA_PROPIA_POR_MINUTO });
