import { InicioInvalido } from '../../../dominio/errores.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';

/** La salida cuando la fecha del inicio ya no se puede cambiar (`InicioConPartidas`). */
export const SALIDA_CON_PARTIDAS =
  'Si no se puede porque ya hay partidas contabilizadas, devuelva a la carga inicial la fecha que tenía.';

/** «Desde la carga» exige la fecha de la carga y «posterior», una después, como al guardar el inicio. */
export function inicioDesfasadoDeLaCarga(inicio: InicioContable, fechaDeLaCarga: string): boolean {
  const { fecha, caso } = inicio.instantanea();
  return caso === 'desde_la_carga' ? fecha !== fechaDeLaCarga : fecha <= fechaDeLaCarga;
}

function mensajeDelDesfase(inicio: InicioContable, fechaDeLaCarga: string): string {
  const { fecha, caso } = inicio.instantanea();
  const [empieza, carga] = [fechaCorta(fecha), fechaCorta(fechaDeLaCarga)];
  if (caso === 'desde_la_carga')
    return `La contabilidad empieza el ${empieza} pero la carga inicial, el ${carga}: corrija el inicio de la contabilidad.`;
  return (
    `La contabilidad empieza el ${empieza} y la carga inicial es del ${carga}: «Desde una fecha posterior» debe ` +
    'ser después de ella. En «Inicio de la contabilidad» elija «Desde el inicio de la empresa en Arrancar»; con la ' +
    'carga cerrada podrá elegir otra fecha posterior.'
  );
}

/** @throws InicioInvalido si la fecha del inicio ya no corresponde a la de la carga. */
export function exigirInicioSegunLaCarga(inicio: InicioContable, fechaDeLaCarga: string): void {
  if (!inicioDesfasadoDeLaCarga(inicio, fechaDeLaCarga)) return;
  throw new InicioInvalido(`${mensajeDelDesfase(inicio, fechaDeLaCarga)} ${SALIDA_CON_PARTIDAS}`);
}
