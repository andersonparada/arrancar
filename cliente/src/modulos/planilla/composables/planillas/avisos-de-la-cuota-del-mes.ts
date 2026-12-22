import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDeRecibo } from '../../servicios/planillas.tipos';

const QUE_HACER =
  'Calcule primero la planilla ordinaria y confirme en la orden si el monto del finiquito incluye ese faltante.';

/**
 * El texto del faltante de la cuota del mes para quien ve embargos (el aviso trae su descuento): con la cifra si ve montos.
 * Sin ver embargos, o en el resumen de la planilla, `null` y rige el texto corto.
 */
export function textoDelFaltanteDeLaCuota(
  codigo: string,
  aviso: Pick<AvisoDeRecibo, 'monto'> & { detalle?: string | null },
): string | null {
  if (codigo !== 'cuota_del_mes_con_faltante' || !aviso.detalle) return null;
  const falta = aviso.monto === undefined ? 'Falta una parte' : `Falta ${formatearMonto(aviso.monto)}`;
  return `${falta} de la cuota de este mes. ${QUE_HACER}`;
}
