import type { Movimiento } from '../servicios/tipos-de-caja';

/** Quién puede hacer qué con el dinero en tránsito. */
export interface ContextoEnTransito {
  /** La persona tiene `movimientos.confirmar`. */
  puedeConfirmar: boolean;
  /** La cuenta tiene Bancos activo. */
  bancosActivo: boolean;
}

/**
 * El depósito con Bancos activo no se confirma aquí: el servidor responde `deposito_se_confirma_en_bancos`
 * hasta que VCJ-10 lo confirme con la nota de Bancos. El traslado lo acepta siempre quien lo recibe.
 */
export function puedeAceptar(movimiento: Movimiento, contexto: ContextoEnTransito): boolean {
  if (movimiento.tipo === 'traslado') return true;
  return contexto.puedeConfirmar && !contexto.bancosActivo;
}

/** Rechazar lo ve quien puede confirmar, y en un traslado, quien lo recibe. */
export function puedeRechazar(movimiento: Movimiento, contexto: ContextoEnTransito): boolean {
  return movimiento.tipo === 'traslado' || contexto.puedeConfirmar;
}

/** Aviso de un depósito en tránsito cuando Bancos está activo (si no, no hay aviso). */
export function avisoDelDeposito(movimiento: Movimiento, contexto: ContextoEnTransito): string | null {
  if (movimiento.tipo === 'traslado' || !contexto.bancosActivo) return null;
  return 'Este depósito se confirmará en Bancos. Rechácelo solo si el dinero nunca llegó al banco: vuelve a la caja como ingreso.';
}
