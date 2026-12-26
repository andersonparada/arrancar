import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';

/** «2026-0001», como se nombra en el resto del sistema. */
export const numeroDelPago = ({ numero, anio }: { numero: number; anio: number }): string =>
  numeroConAnio(numero, anio, '-');
