import { Movimiento } from './movimiento.js';
import { TerceroNoAsignable } from './errores-de-tercero.js';
import type { PropiedadesDeMovimiento } from './propiedades-de-movimiento.js';

/** Solo un original suelto de Bancos: sin origen, sin transferencia, fuera de la carga inicial y sin reversión. */
const esOriginalSuelto = (p: PropiedadesDeMovimiento): boolean =>
  p.moduloDeOrigen === null &&
  p.transferenciaId === null &&
  p.parteDeApertura === null &&
  !p.saldoInicial &&
  p.revierteAId === null;

/**
 * El movimiento diciendo de quién es el dinero, o sin decirlo con `null` (CT-TER-B). No toca dinero ni fechas, así que
 * procede aunque el mes esté conciliado.
 * @throws TerceroNoAsignable si no es un original suelto y vigente (una nota o un cheque).
 */
export function conTercero(movimiento: Movimiento, terceroId: string | null): Movimiento {
  const propiedades = movimiento.instantanea();
  const vigente = propiedades.anuladoEn === null && propiedades.revertidoEn === null;
  if (!vigente || !esOriginalSuelto(propiedades)) throw new TerceroNoAsignable();
  return Movimiento.reconstruir({ ...propiedades, terceroId });
}

/** Marcada para Cuentas por pagar, la nota deja de decir de quién es: ese módulo la compensa sin tercero. */
export const sinTercero = (movimiento: Movimiento): Movimiento =>
  Movimiento.reconstruir({ ...movimiento.instantanea(), terceroId: null });
