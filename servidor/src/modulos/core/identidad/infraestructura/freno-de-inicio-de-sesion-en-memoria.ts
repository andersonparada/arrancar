import { FrenoDeInicioDeSesion } from '../aplicacion/freno-de-inicio-de-sesion.js';
import { LimiteDeIntentosEnMemoria } from './limite-de-intentos-en-memoria.js';

/**
 * Cinco fallos sin espera; después 1, 2, 4, 8, 16 y 30 segundos entre intentos (nunca más: no es un bloqueo). Los
 * fallos se olvidan a la hora o al entrar bien.
 */
export const frenoDeInicioDeSesion = (ahora?: () => number): FrenoDeInicioDeSesion =>
  new FrenoDeInicioDeSesion(
    new LimiteDeIntentosEnMemoria({
      maximo: 5,
      ventanaEnSegundos: 3600,
      esperaCreciente: { inicialEnSegundos: 1, topeEnSegundos: 30 },
      ahora,
    }),
  );
