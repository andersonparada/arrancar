import type { FastifyRequest } from 'fastify';
import { contextoDe, empresaActivaDe } from './contexto-de-la-solicitud.js';
import type { Operador } from '../aplicacion/operador.js';

/** Quién hace la petición y con qué empresa trabaja; exige que haya una empresa activa. */
export function operadorDe(solicitud: FastifyRequest): Operador {
  return { ...empresaActivaDe(solicitud), esSuperacceso: contextoDe(solicitud).usuario.esSuperacceso };
}

/**
 * Soporte en una tarea de la instalación (sin empresa ni cuenta): la transacción solo lleva `app.usuario_id`, que usan
 * el candado de superacceso y la autoría; las demás variables de seguridad quedan vacías, así que no ve filas de
 * ninguna empresa ni cuenta. Va en rutas con `proteger({ soloSuperacceso: true })`.
 */
export function operadorDeSoporteDe(solicitud: FastifyRequest): Operador {
  const { usuario } = contextoDe(solicitud);
  return { empresaId: '', cuentaId: '', usuarioId: usuario.id, esSuperacceso: usuario.esSuperacceso };
}
