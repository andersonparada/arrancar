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

/** Con la cifra, para quien ve montos; sin ella rige el general. */
const textoDeLaCuotaACargo = (codigo: string, { monto }: Pick<AvisoDeRecibo, 'monto'>): string | null =>
  codigo === 'cuota_laboral_a_cargo_de_la_empresa' && monto !== undefined
    ? `La empresa paga la diferencia de la cuota: ${formatearMonto(monto)}`
    : null;

/** Con la cifra, para quien ve montos: el servidor la manda aparte y nunca dentro de un texto (§37.25, 7). */
const textoDeLaCuotaRecortada = (codigo: string, { monto }: Pick<AvisoDeRecibo, 'monto'>): string | null =>
  codigo === 'cuota_del_igss_recortada' && monto !== undefined
    ? `La cuota del IGSS bajó a ${formatearMonto(monto)} porque cambió el salario`
    : null;

/** La cuota que paga la empresa o que bajó por el salario, con su cifra. */
export const textoDeLaCuota = (codigo: string, aviso: Pick<AvisoDeRecibo, 'monto'>): string | null =>
  textoDeLaCuotaACargo(codigo, aviso) ?? textoDeLaCuotaRecortada(codigo, aviso);
