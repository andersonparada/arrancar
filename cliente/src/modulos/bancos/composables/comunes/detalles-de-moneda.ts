import { formatearFecha, formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';

/** Lo que guarda un movimiento al registrarse en una cuenta extranjera. */
export interface DatosDeMonedaDelMovimiento {
  moneda: string;
  tipoDeCambio: string;
  montoEnQuetzales: string;
  fechaDelTipoDeCambio: string | null;
}

/**
 * La moneda, el tipo de cambio usado y el equivalente en quetzales de un movimiento; nada si es en quetzales (así las
 * tarjetas de siempre no cambian).
 */
export function detallesDeMoneda(movimiento: DatosDeMonedaDelMovimiento): DetalleDeRegistro[] {
  if (movimiento.moneda === MONEDA_BASE) return [];
  const dia = movimiento.fechaDelTipoDeCambio ? `, del ${formatearFecha(movimiento.fechaDelTipoDeCambio)}` : '';
  return [
    { etiqueta: 'Moneda', valor: movimiento.moneda },
    { etiqueta: 'Tipo de cambio', valor: `Q ${formatearTipoDeCambio(movimiento.tipoDeCambio)}${dia}` },
    { etiqueta: 'Equivale a', valor: formatearMonto(movimiento.montoEnQuetzales) },
  ];
}
