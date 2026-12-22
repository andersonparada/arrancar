import { participoEnElDescuento, type QuienesTocaronElDescuento } from '../separacion-de-funciones.js';
import type { AbonoRegistrado } from './abono.js';

/** El conflicto de funciones de un abono (decisión 12 de §37.11): quién y con qué otra persona se cruza. */
export interface ConflictoDeAbono {
  codigo: 'abona_quien_registro_o_pago' | 'anula_quien_abono';
  /** Las otras personas del conflicto, tal como están guardadas (nunca vienen de la solicitud). */
  otras: Record<string, string | null>;
}

/**
 * Un abono en efectivo no lo registra quien registró el anticipo o la deuda, ni quien pagó o entregó el anticipo. El
 * depósito con Bancos y el reintegro quedan fuera.
 */
export function conflictoAlAbonar(descuento: QuienesTocaronElDescuento, usuarioId: string): ConflictoDeAbono | null {
  if (!participoEnElDescuento(descuento, usuarioId)) return null;
  const { registradoPor, pagadoPor, entregadoPor = null } = descuento;
  return {
    codigo: 'abona_quien_registro_o_pago',
    otras: { registroElDescuento: registradoPor, pagoElAnticipo: pagadoPor, entregoElEfectivo: entregadoPor },
  };
}

/** Ningún abono en efectivo lo anula quien lo registró. El depósito con Bancos y el reintegro quedan fuera. */
export function conflictoAlAnular(
  abono: Pick<AbonoRegistrado, 'tipo' | 'forma' | 'registradoPor'>,
  usuarioId: string,
): ConflictoDeAbono | null {
  if (abono.tipo !== 'abono' || abono.forma !== 'efectivo' || abono.registradoPor !== usuarioId) return null;
  return { codigo: 'anula_quien_abono', otras: { registroElAbono: abono.registradoPor } };
}
