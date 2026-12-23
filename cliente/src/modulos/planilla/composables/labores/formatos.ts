import { formatearCostoUnitario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Formatos } from './detalles-de-labor';

export const FORMATOS: Formatos = { precio: (valor) => formatearCostoUnitario(valor), fecha: formatearFecha };

/** La fecha de hoy del equipo, como `AAAA-MM-DD`. */
export function hoyEnIso(ahora: Date = new Date()): string {
  const dos = (numero: number) => String(numero).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}
