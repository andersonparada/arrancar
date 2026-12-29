import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { CobroResumen } from '../../servicios/tipos-de-cobros';

const FORMAS_QUE_SE_ANULAN = ['deposito', 'nota_ligada', 'solo_retenciones', 'directo', 'cuenta_de_apertura'];

type CobroParaAnular = Pick<CobroResumen, 'estado' | 'forma' | 'depositoDeEfectivoId' | 'devuelto'>;

/**
 * Por qué este cobro no se anula desde aquí, con lo que hay que hacer antes; `null` si se puede intentar. El servidor
 * tiene la última palabra (grupos de pago, permisos del día anterior).
 */
export function motivoDeNoAnular(cobro: CobroParaAnular): string | null {
  if (cobro.estado !== 'vigente') return null;
  if (cobro.forma === 'compensacion') return 'Es parte de una compensación: se anula desde Compensaciones.';
  if (cobro.forma === 'caja') return 'Este cobro entró por la caja: se anula desde su recibo.';
  if (!FORMAS_QUE_SE_ANULAN.includes(cobro.forma)) return 'Es de la carga inicial: se quita en Saldos iniciales.';
  if (cobro.depositoDeEfectivoId !== null) {
    return 'Su efectivo ya se depositó: para anularlo, primero anule el depósito.';
  }
  if ((aCentavos(cobro.devuelto) ?? 0) > 0) {
    return 'De este recibo ya se devolvió dinero: para anularlo, primero anule la devolución.';
  }
  return null;
}

export const sePuedeAnular = (cobro: CobroParaAnular): boolean =>
  cobro.estado === 'vigente' && motivoDeNoAnular(cobro) === null;

export const hayMonto = (monto: string): boolean => (aCentavos(monto) ?? 0) > 0;
