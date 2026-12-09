import { ESPERA_DE_REPETICION_MS, INTERVALO_DE_REPETICION_MS } from './movimiento-de-campos';

export interface Repetidor {
  /** Hace la acción una vez y, si se sigue apretando, la repite (tras la espera, cada intervalo). */
  iniciar(): void;
  detener(): void;
}

/**
 * «Mantener apretado repite» de la cruz de flechas del celular: tras 400 ms, cada 150 ms. Cada repetición llama a la
 * misma acción, así que cada una se anuncia igual que una pulsación.
 */
export function crearRepetidor(accion: () => void): Repetidor {
  let espera: ReturnType<typeof setTimeout> | undefined;
  let repeticion: ReturnType<typeof setInterval> | undefined;

  function detener(): void {
    clearTimeout(espera);
    clearInterval(repeticion);
    espera = undefined;
    repeticion = undefined;
  }

  function iniciar(): void {
    detener();
    accion();
    espera = setTimeout(() => {
      repeticion = setInterval(accion, INTERVALO_DE_REPETICION_MS);
    }, ESPERA_DE_REPETICION_MS);
  }

  return { iniciar, detener };
}
