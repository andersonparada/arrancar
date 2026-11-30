import type { FilaDeTipoDeCambio } from '../../servicios/tipos-de-cambio.api';
import { formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';

const TEXTOS = {
  quetzales_por_unidad: 'Quetzales por unidad',
  usd_por_unidad: 'Dólares por unidad',
  unidades_por_usd: 'Unidades por dólar',
} as const;

/**
 * Cómo leer Compra y Venta de una fila: su convención y, si el cruce usó el dólar, la referencia del dólar de ese día
 * («Dólares por unidad · dólar Q 7.64489»). Vacío si el servidor no la manda.
 */
export function convencionDeLaFila(fila: Pick<FilaDeTipoDeCambio, 'convencion' | 'dolarUsado'>): string {
  if (!fila.convencion) return '';
  const dolar = fila.dolarUsado ? ` · dólar Q ${formatearTipoDeCambio(fila.dolarUsado)}` : '';
  return `${TEXTOS[fila.convencion]}${dolar}`;
}
