import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Labor } from '../../servicios/labores.api';

/** Cómo se llama cada origen de una fila del auxiliar de costos. */
export const OPCIONES_DE_ORIGEN_DE_COSTO: Record<string, string> = {
  saldo_inicial: 'Saldo inicial',
  jornales: 'Jornales',
  insumos: 'Insumos',
  asignacion: 'Asignación de costos',
  reparto: 'Reparto de costos comunes',
  depreciacion: 'Depreciación',
  renta_en_especie: 'Renta en especie',
  recalculo_de_insumos: 'Recálculo de insumos',
  cosecha: 'Cosecha',
  perdida: 'Pérdida',
  liquidacion: 'Liquidación',
  traslado_a_activo: 'Traslado a activo fijo',
};

/** El número que ve el operador: «2026-15» para la labor 15 del año. */
export const numeroDeLabor = (labor: Pick<Labor, 'anio' | 'numero'>): string => `${labor.anio}-${labor.numero}`;

/** Lo que muestra la tarjeta de una labor; el costo solo aparece si el servidor lo mandó (quien ve costos). */
export function resumenDeLabor(labor: Labor): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Ciclo', valor: labor.cicloCodigo },
    { etiqueta: 'Fecha', valor: formatearFecha(labor.fecha) },
    { etiqueta: 'Jornales', valor: formatearCantidad(labor.jornales) },
    { etiqueta: 'Parcela', valor: labor.parcelaCodigo ?? 'Todo el ciclo' },
  ];
  if (labor.costoDeJornales !== null)
    detalles.push({ etiqueta: 'Costo', valor: formatearMonto(labor.costoDeJornales) });
  if (labor.estado === 'anulada')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: labor.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** El título de la tarjeta: la labor y su número. */
export const tituloDeLabor = (labor: Labor): string => `${labor.tipoDeLaborNombre} · ${numeroDeLabor(labor)}`;

/** Lo que se le dice al operador antes de anular: qué pasa con la labor y con su costo. */
export function resumenDeAnulacionDeLabor(labor: Labor): string {
  const costo =
    labor.costoDeJornales === null ? '' : ` y se revierte su costo de ${formatearMonto(labor.costoDeJornales)}`;
  return `La labor ${numeroDeLabor(labor)} del ${formatearFecha(labor.fecha)} queda anulada${costo}. No se borra: sigue en el historial con su motivo.`;
}
