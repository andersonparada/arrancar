import type { FastifyRequest } from 'fastify';
import {
  CredencialesIncorrectas,
  DemasiadosIntentosDeInicioDeSesion,
} from '../aplicacion/errores-de-inicio-de-sesion.js';

type Solicitud = Pick<FastifyRequest, 'ip' | 'log'>;

/**
 * Deja una línea por cada intento de entrar que falla o se frena, para poder saber si hubo un ataque (CWE-778). Lleva
 * la dirección y el usuario solo si existe; nunca la contraseña.
 */
export function anotarIntentoRechazado({ ip, log }: Solicitud, error: unknown): void {
  if (error instanceof CredencialesIncorrectas) {
    log.warn({ evento: 'inicio_de_sesion_fallido', ip, usuario: error.usuarioConocido }, 'Inicio de sesión fallido');
  }
  if (error instanceof DemasiadosIntentosDeInicioDeSesion) {
    const datos = { evento: 'inicio_de_sesion_frenado', ip, usuario: error.usuarioConocido };
    log.warn({ ...datos, esperaEnSegundos: error.reintentarEnSegundos }, 'Inicio de sesión frenado por usuario');
  }
}

/** El tope por dirección se aplica antes de leer el cuerpo: solo se conoce la dirección. */
export function anotarLimitePorDireccion({ ip, log }: Solicitud): void {
  log.warn({ evento: 'inicio_de_sesion_frenado_por_ip', ip }, 'Inicio de sesión frenado por dirección');
}
