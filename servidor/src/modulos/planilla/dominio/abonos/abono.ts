import { motivoValido } from '../motivos-de-planilla.js';
import { esFechaIso } from '../fecha-iso.js';
import type { EstadoDeAbono, FormaDeAbono, TipoDeAbono } from './datos-de-abono.js';
import { AbonoExcedeElSaldo, AbonoInvalido } from './errores-de-abono.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

/** Un abono o un reintegro como lo ve la aplicación; el dinero va en centavos. */
export interface AbonoRegistrado {
  id: string;
  descuentoId: string;
  tipo: TipoDeAbono;
  forma: FormaDeAbono;
  fecha: string;
  montoCentavos: number;
  motivo: string;
  recibidoPor: string | null;
  terminoElDescuento: boolean;
  estado: EstadoDeAbono;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  registradoPor: string | null;
}

/** Lo que se escribe de un abono en efectivo (§37.4). */
export interface DatosDeAbono {
  montoCentavos: number;
  fecha: string;
  recibidoPor: string;
  motivo: string;
}

/**
 * Revisa un abono: el monto es mayor que cero y no pasa del saldo; quien recibió el efectivo se anota (3 a 150 letras) y el
 * motivo va de 10 a 300.
 * @returns lo escrito, con el motivo y quien recibió sin espacios sobrantes.
 * @throws AbonoInvalido o AbonoExcedeElSaldo.
 */
export function validarAbono(datos: DatosDeAbono, saldoCentavos: number): DatosDeAbono {
  if (!esFechaIso(datos.fecha)) throw new AbonoInvalido('La fecha del abono no es válida.');
  if (datos.montoCentavos <= 0) throw new AbonoInvalido('El abono debe ser mayor que cero.');
  const recibidoPor = datos.recibidoPor.trim();
  if (recibidoPor.length < 3 || recibidoPor.length > 150) {
    throw new AbonoInvalido('Escriba quién recibió el efectivo (de 3 a 150 caracteres).');
  }
  const motivo = motivoValido(datos.motivo);
  if (motivo === null) throw new AbonoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
  if (datos.montoCentavos > saldoCentavos) throw new AbonoExcedeElSaldo(deCentavos(saldoCentavos));
  return { ...datos, recibidoPor, motivo };
}

/** ¿El abono deja el saldo en cero? Entonces el descuento termina, sin condonar nada. */
export const terminaElDescuento = (montoCentavos: number, saldoCentavos: number): boolean =>
  montoCentavos === saldoCentavos;
