import { InicioInvalido } from '../../../dominio/errores.js';
import type { InicioContable } from '../../../dominio/inicio.js';

/** «Desde la carga» exige la fecha de la carga y «posterior», una después, como al guardar el inicio. */
export function inicioDesfasadoDeLaCarga(inicio: InicioContable, fechaDeLaCarga: string): boolean {
  const { fecha, caso } = inicio.instantanea();
  return caso === 'desde_la_carga' ? fecha !== fechaDeLaCarga : fecha <= fechaDeLaCarga;
}

function mensajeDelDesfase(inicio: InicioContable, fechaDeLaCarga: string): string {
  const { fecha, caso } = inicio.instantanea();
  if (caso === 'desde_la_carga')
    return `La contabilidad empieza el ${fecha} pero la carga inicial, el ${fechaDeLaCarga}: corrija el inicio de la contabilidad.`;
  return (
    `La contabilidad empieza el ${fecha} y la carga inicial es del ${fechaDeLaCarga}: «Desde una fecha posterior» debe ` +
    'ser después de ella. En «Inicio de la contabilidad» elija «Desde el inicio de la empresa en Arrancar»; con la ' +
    'carga cerrada podrá elegir otra fecha posterior.'
  );
}

/** @throws InicioInvalido si la fecha del inicio ya no corresponde a la de la carga. */
export function exigirInicioSegunLaCarga(inicio: InicioContable, fechaDeLaCarga: string): void {
  if (!inicioDesfasadoDeLaCarga(inicio, fechaDeLaCarga)) return;
  throw new InicioInvalido(mensajeDelDesfase(inicio, fechaDeLaCarga));
}
