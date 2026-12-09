import type { Movimiento } from '../servicios/tipos-de-caja';

/** Quién puede hacer qué con el dinero en tránsito. */
export interface ContextoEnTransito {
  /** La persona tiene `movimientos.confirmar`. */
  puedeConfirmar: boolean;
  /** La cuenta tiene Bancos activo. */
  bancosActivo: boolean;
}

/**
 * El traslado lo acepta siempre quien lo recibe. El depósito lo confirma quien tiene `movimientos.confirmar`: con Bancos
 * activo, ligándolo a su nota de Bancos (VCJ-10); sin Bancos, con la boleta.
 */
export function puedeAceptar(movimiento: Movimiento, contexto: ContextoEnTransito): boolean {
  return movimiento.tipo === 'traslado' || contexto.puedeConfirmar;
}

/** Rechazar lo ve quien puede confirmar, y en un traslado, quien lo recibe. */
export function puedeRechazar(movimiento: Movimiento, contexto: ContextoEnTransito): boolean {
  return movimiento.tipo === 'traslado' || contexto.puedeConfirmar;
}

/** Aviso de un depósito en tránsito cuando Bancos está activo (si no, no hay aviso). */
export function avisoDelDeposito(movimiento: Movimiento, contexto: ContextoEnTransito): string | null {
  if (movimiento.tipo === 'traslado' || !contexto.bancosActivo) return null;
  return 'Al confirmarlo se liga a su nota de Bancos: la cuenta donde lo depositó o una nota que ya registró. Rechácelo solo si el dinero nunca llegó al banco: vuelve a la caja como ingreso.';
}
