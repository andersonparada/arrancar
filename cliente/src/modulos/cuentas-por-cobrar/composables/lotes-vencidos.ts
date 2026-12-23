/**
 * Qué lotes se pueden vender hoy. Vencido es anterior a la fecha de la venta (el día del vencimiento todavía se vende) y
 * un lote sin fecha no vence. La pantalla solo ayuda: el servidor rechaza el lote vencido.
 */
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { LoteDelMostrador } from '../servicios/mostrador.api';

export const SOLO_QUEDA_VENCIDO =
  'Solo queda producto vencido: en Inventarios devuélvalo al proveedor, delo de baja con un ajuste por perecedero o vencimiento con su acta, o corrija la fecha si se digitó mal.';

export const estaVencido = ({ fechaDeVencimiento }: LoteDelMostrador, hoy: string): boolean =>
  fechaDeVencimiento !== null && fechaDeVencimiento < hoy;

export const VENCIDO_CON_AUTORIZACION =
  'Lote vencido: no es para venta al público. Al cobrar se pedirá el motivo y la autorización de otra persona.';

export const lotesVigentes = (lotes: readonly LoteDelMostrador[], hoy: string): LoteDelMostrador[] =>
  lotes.filter((lote) => !estaVencido(lote, hoy));

const sumarDias = (fecha: string, dias: number): string => {
  const suma = new Date(`${fecha}T00:00:00Z`);
  suma.setUTCDate(suma.getUTCDate() + dias);
  return suma.toISOString().slice(0, 10);
};

/** El aviso de un lote que todavía se vende pero vence dentro de los días de aviso de la empresa. */
export function avisoPorVencer(
  lote: LoteDelMostrador,
  { hoy, diasDeAviso }: { hoy: string; diasDeAviso: number },
): string | null {
  const { fechaDeVencimiento } = lote;
  if (!fechaDeVencimiento || estaVencido(lote, hoy) || fechaDeVencimiento > sumarDias(hoy, diasDeAviso)) return null;
  return `El lote elegido está por vencer: vence el ${formatearFecha(fechaDeVencimiento)}.`;
}
