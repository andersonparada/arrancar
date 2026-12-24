/** Un descarte, una devolución o un cambio de marca de una línea, visto desde la apertura. */
export interface CambioDeLaLinea {
  /** Sacó el costo de la puente (descarte o marca que se quitó); si no, lo metió (devolución o marca que se puso). */
  sacaDeLaPuente: boolean;
  /** La apertura ya lo trae, con el mismo criterio con que su módulo arma el saldo. */
  recogido: boolean;
  /** Solo en Inventarios al sacarlo: falso si el costo había ido al gasto. */
  estabaEnElPuente?: boolean;
}

/**
 * Si la apertura trajo en su puente el costo de una línea: lo dice el primer cambio que no recogió; sin ninguno, lo que
 * dejó el último recogido y, si no hubo cambios, la marca del registro. Los cambios van en orden de llegada.
 */
export function estabaEnLaPuente(marcaDelRegistro: boolean, cambios: readonly CambioDeLaLinea[]): boolean {
  const posterior = cambios.find(({ recogido }) => !recogido);
  if (posterior) return posterior.sacaDeLaPuente && (posterior.estabaEnElPuente ?? true);
  const ultimo = cambios.at(-1);
  return ultimo ? !ultimo.sacaDeLaPuente : marcaDelRegistro;
}
