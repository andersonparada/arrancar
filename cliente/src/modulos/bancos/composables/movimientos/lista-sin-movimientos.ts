import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { FiltrosDeMovimientos } from './filtros-de-movimientos';

export interface ListaSinMovimientos {
  titulo: string;
  descripcion?: string;
  /** Hay fechas que quitar para ver lo de cualquier día. */
  porFechas: boolean;
}

function entre({ desde, hasta }: FiltrosDeMovimientos): string {
  if (desde && hasta) return `entre el ${formatearFecha(desde)} y el ${formatearFecha(hasta)}`;
  if (desde) return `desde el ${formatearFecha(desde)}`;
  return `hasta el ${formatearFecha(hasta)}`;
}

/**
 * Qué decir cuando la lista sale vacía. Abre con el mes en curso: con un filtro puesto no se puede decir que todavía no
 * haya ninguna.
 */
export function listaSinMovimientos(
  filtros: FiltrosDeMovimientos,
  que: 'notas' | 'transferencias',
): ListaSinMovimientos {
  if (filtros.desde || filtros.hasta) {
    const otraCuenta = filtros.cuentaBancariaId ? ' o de otra cuenta' : '';
    return {
      titulo: `No hay ${que} ${entre(filtros)}`,
      descripcion: `Puede haberlas de otras fechas${otraCuenta}. Cambie los filtros o vea todas las fechas.`,
      porFechas: true,
    };
  }
  if (filtros.cuentaBancariaId) {
    return { titulo: `No hay ${que} de esa cuenta`, descripcion: 'Escoja otra cuenta.', porFechas: false };
  }
  return { titulo: `Todavía no hay ${que}`, porFechas: false };
}
