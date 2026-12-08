import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Una fecha de Ganadería es posterior a hoy: nada de lo que se registra ha pasado todavía. */
export class FechaFutura extends DatoInvalido {
  readonly codigo = 'fecha_futura';
}

/**
 * Las fechas de Ganadería no son futuras. `hoy` es el día de la empresa (zona horaria de Guatemala por omisión),
 * no el de UTC; las fechas `AAAA-MM-DD` se comparan como texto.
 * @throws FechaFutura si `fecha` es posterior a `hoy`.
 */
export function exigirFechaNoFutura(fecha: string | null, hoy: string, campo: string): void {
  if (fecha !== null && fecha > hoy) throw new FechaFutura(`"${campo}" no puede ser una fecha futura.`);
}
